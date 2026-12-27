import { randomUUID } from "node:crypto";
import { constants } from "node:fs";
import { link, mkdir, open, rename, unlink, type FileHandle } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { Effect, Option, Redacted, Schema } from "effect";
import { JournalFailed } from "./errors";
import {
  JournalFile,
  LegacyFile,
  RecoveryBackup,
  recoverySettingNames,
  type JournalState,
  type JournalWriter,
} from "./state";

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

async function readFile(path: string, invalid: "invalid-journal" | "invalid-backup") {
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
      throw new JournalFailed({ reason: invalid });
    return await file.readFile("utf8");
  } catch {
    throw new JournalFailed({ reason: invalid });
  } finally {
    await file.close();
  }
}

async function durableWrite(
  directory: FileHandle,
  path: string,
  data: string,
  publish: typeof rename,
) {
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
    await publish(temporary, path);
    await directory.sync();
  } finally {
    await unlink(temporary).catch((error: unknown) => {
      if (!missing(error)) throw error;
    });
  }
}

const empty: JournalState = { review: null, settings: {} };
const strict = { onExcessProperty: "error" } as const;

interface StoredJournal {
  readonly data: string;
  readonly decoded: JournalState & { readonly identity: string };
}

const readJournal = Effect.fnUntraced(function* (
  path: string,
): Effect.fn.Return<StoredJournal | undefined, JournalFailed> {
  const data = yield* storage(() => readFile(path, "invalid-journal"));
  if (data === undefined) return undefined;
  const decoded = Schema.decodeOption(JournalFile)(data, strict);
  if (Option.isSome(decoded)) return { data, decoded: decoded.value };
  const legacy = Schema.decodeOption(LegacyFile)(data, strict);
  if (Option.isNone(legacy)) return yield* new JournalFailed({ reason: "invalid-journal" });
  const { identity, homePromotion } = legacy.value;
  return {
    data,
    decoded: {
      identity,
      review: null,
      settings: homePromotion ? { promotions: homePromotion } : {},
    },
  };
});

export function make(directoryPath: string) {
  const path = resolve(directoryPath);
  const journal = join(path, journalName);
  const backup = join(path, backupName);

  const load = Effect.fnUntraced(function* (device: Redacted.Redacted<string>) {
    const identity = Redacted.value(device);
    const previous = yield* readJournal(backup);
    const current = yield* readJournal(journal);
    if (previous && !current) return yield* new JournalFailed({ reason: "invalid-journal" });
    if ([previous, current].some((file) => file && file.decoded.identity !== identity))
      return yield* new JournalFailed({ reason: "wrong-device" });
    for (const setting of recoverySettingNames(previous?.decoded.settings ?? {})) {
      const original = previous?.decoded.settings[setting]?.original;
      if (original !== undefined && current?.decoded.settings[setting]?.original !== original)
        return yield* new JournalFailed({ reason: "invalid-journal" });
    }
    return current;
  });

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

  const read = Effect.fnUntraced(function* (device: Redacted.Redacted<string>) {
    const directory = yield* Effect.acquireRelease(
      storage(() =>
        openDirectory(path).catch((error: unknown) => {
          if (!missing(error)) throw error;
          return undefined;
        }),
      ),
      (handle) => (handle ? Effect.promise(() => handle.close()) : Effect.void),
    );
    if (!directory) return empty;
    yield* storage(() => assertPrivateDirectory(directory));
    return (yield* load(device))?.decoded ?? empty;
  }, Effect.scoped);

  return {
    read,
    readBackup: Effect.fnUntraced(function* (file: string, device: Redacted.Redacted<string>) {
      const data = yield* storage(() => readFile(file, "invalid-backup"));
      if (data === undefined) return yield* new JournalFailed({ reason: "invalid-backup" });
      const backup = Schema.decodeOption(RecoveryBackup)(data, strict);
      if (Option.isNone(backup)) return yield* new JournalFailed({ reason: "invalid-backup" });
      if (backup.value.identity !== Redacted.value(device))
        return yield* new JournalFailed({ reason: "wrong-device" });
      return backup.value.settings;
    }),
    exportBackup: (file: string, device: Redacted.Redacted<string>) =>
      read(device).pipe(
        Effect.flatMap(({ settings }) =>
          storage(async () => {
            const target = resolve(file);
            if (target === journal || target === backup)
              throw new JournalFailed({ reason: "storage" });
            const directory = await openDirectory(dirname(target));
            try {
              const data = Schema.encodeSync(RecoveryBackup)({
                format: "homescreen-recovery",
                version: 1,
                identity: Redacted.value(device),
                settings,
              });
              await durableWrite(directory, target, data, link);
            } finally {
              await directory.close();
            }
          }),
        ),
        Effect.uninterruptible,
      ),
    writer: Effect.acquireRelease(acquire, (directory) =>
      Effect.promise(() => directory.close()),
    ).pipe(
      Effect.map(
        (directory) => (device: Redacted.Redacted<string>) =>
          load(device).pipe(
            Effect.map((loaded) => {
              let current = loaded;
              return {
                get state() {
                  return current?.decoded ?? empty;
                },
                save: (state: JournalState) =>
                  storage(async () => {
                    const decoded = {
                      ...state,
                      version: 2,
                      identity: Redacted.value(device),
                    } as const;
                    const data = Schema.encodeSync(JournalFile)(decoded);
                    if (data === current?.data) return directory.sync();
                    if (current) await durableWrite(directory, backup, current.data, rename);
                    await durableWrite(directory, journal, data, rename);
                    current = { decoded, data };
                  }).pipe(Effect.uninterruptible),
              } satisfies JournalWriter;
            }),
          ),
      ),
    ),
  };
}
