import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { mkdir, open, rename, unlink, type FileHandle } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { Effect, Redacted, Schema } from "effect";
import { JournalFailed } from "./errors";
import { JournalFile, type JournalState, type JournalWriter } from "./state";

const journalName = "recovery.json";
const backupName = "recovery.json.bak";
const missing = (error: unknown) =>
  error instanceof Error && "code" in error && error.code === "ENOENT";

function storage<T>(tryOperation: () => Promise<T>) {
  return Effect.tryPromise({
    try: tryOperation,
    catch: (error) =>
      error instanceof JournalFailed ? error : new JournalFailed({ reason: "storage" }),
  });
}

async function openDirectory(path: string) {
  return open(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW);
}

async function syncDirectory(path: string) {
  const directory = await openDirectory(path);
  try {
    await directory.sync();
  } finally {
    await directory.close();
  }
}

async function createDirectory(path: string) {
  const firstCreated = await mkdir(path, { recursive: true, mode: 0o700 });
  if (firstCreated === undefined) return;
  for (let parent = dirname(path); ; parent = dirname(parent)) {
    await syncDirectory(parent);
    if (parent === dirname(firstCreated)) break;
  }
}

async function assertPrivateDirectory(directory: FileHandle) {
  if (((await directory.stat()).mode & 0o077) !== 0) throw new JournalFailed({ reason: "storage" });
}

async function readFile(path: string) {
  let file: FileHandle;
  try {
    file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  } catch (error) {
    if (missing(error)) return undefined;
    throw error;
  }
  try {
    const stat = await file.stat();
    if (!stat.isFile() || (stat.mode & 0o077) !== 0 || stat.size > 16_384)
      throw new JournalFailed({ reason: "invalid-journal" });
    const data = await file.readFile("utf8");
    return {
      data,
      decoded: Schema.decodeSync(JournalFile, { onExcessProperty: "error" })(data),
    };
  } catch {
    throw new JournalFailed({ reason: "invalid-journal" });
  } finally {
    await file.close();
  }
}

async function durableReplace(directory: FileHandle, path: string, data: string) {
  const temporary = `${path}.${randomUUID()}.tmp`;
  const file = await open(temporary, "wx", 0o600);
  try {
    try {
      await file.chmod(0o600);
      await file.writeFile(data, "utf8");
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(temporary, path);
    await directory.sync();
  } finally {
    await unlink(temporary).catch((error: unknown) => {
      if (!missing(error)) throw error;
    });
  }
}

const empty: JournalState = { review: null, homePromotion: null };

export function make(directoryPath: string) {
  const path = resolve(directoryPath);
  const journal = join(path, journalName);
  const backup = join(path, backupName);

  async function load(device: Redacted.Redacted<string>) {
    const identity = Redacted.value(device);
    const previous = await readFile(backup);
    const current = await readFile(journal);
    if (previous && !current) throw new JournalFailed({ reason: "invalid-journal" });
    if ([previous, current].some((file) => file && file.decoded.identity !== identity))
      throw new JournalFailed({ reason: "wrong-device" });
    const original = previous?.decoded.homePromotion?.original;
    if (original !== undefined && current?.decoded.homePromotion?.original !== original)
      throw new JournalFailed({ reason: "invalid-journal" });
    return current;
  }

  const acquire = storage(async () => {
    await createDirectory(path);
    const directory = await openDirectory(path);
    try {
      await assertPrivateDirectory(directory);
      const lock = Bun.spawn(["flock", "-n", "-E", "73", "0"], {
        stdin: directory.fd,
        stdout: "ignore",
        stderr: "ignore",
      });
      const exit = await lock.exited;
      if (exit !== 0) throw new JournalFailed({ reason: exit === 73 ? "locked" : "storage" });
      return directory;
    } catch (error) {
      await directory.close();
      throw error;
    }
  });

  return {
    read: (device: Redacted.Redacted<string>) =>
      storage(async () => {
        const directory = await openDirectory(path).catch((error: unknown) => {
          if (!missing(error)) throw error;
          return undefined;
        });
        if (!directory) return empty;
        try {
          await assertPrivateDirectory(directory);
          return (await load(device))?.decoded ?? empty;
        } finally {
          await directory.close();
        }
      }),
    writer: Effect.acquireRelease(acquire, (directory) =>
      Effect.promise(() => directory.close()),
    ).pipe(
      Effect.map(
        (directory) => (device: Redacted.Redacted<string>) =>
          storage(async () => {
            let current = await load(device);
            return {
              state: current?.decoded ?? empty,
              save: (state: JournalState) =>
                storage(async () => {
                  const decoded = {
                    ...state,
                    version: 1,
                    identity: Redacted.value(device),
                  } as const;
                  const data = Schema.encodeSync(JournalFile)(decoded);
                  if (data === current?.data) return directory.sync();
                  if (current) await durableReplace(directory, backup, current.data);
                  await durableReplace(directory, journal, data);
                  current = { decoded, data };
                }).pipe(Effect.uninterruptible),
            } satisfies JournalWriter;
          }),
      ),
    ),
  };
}
