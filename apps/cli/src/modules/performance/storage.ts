import { constants } from "node:fs";
import { link, lstat, mkdir, mkdtemp, open, rm } from "node:fs/promises";
import { join } from "node:path";
import { Effect, Predicate, Schema } from "effect";
import { SnapshotFailed } from "./errors";
import { SnapshotJson, type Snapshot, type SnapshotName } from "./schemas";

const maxSnapshotBytes = 128 * 1024;

function hasCode(error: unknown, code: string) {
  return Predicate.hasProperty(error, "code") && error.code === code;
}

async function checkDirectory(directory: string) {
  const info = await lstat(directory);
  if (!info.isDirectory() || (info.mode & 0o077) !== 0 || info.uid !== process.getuid?.()) {
    throw new SnapshotFailed({ reason: "storage-unavailable" });
  }
}

async function readFile(path: string) {
  const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  try {
    const info = await file.stat();
    if (
      !info.isFile() ||
      (info.mode & 0o077) !== 0 ||
      info.uid !== process.getuid?.() ||
      info.size > maxSnapshotBytes
    ) {
      throw new SnapshotFailed({ reason: "invalid-snapshot" });
    }
    const buffer = Buffer.alloc(info.size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(buffer, offset, buffer.length - offset);
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    if (offset !== info.size) throw new SnapshotFailed({ reason: "invalid-snapshot" });
    return buffer.toString("utf8", 0, offset);
  } finally {
    await file.close();
  }
}

async function writeFile(directory: string, target: string, content: string) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  await checkDirectory(directory);
  const temporary = await mkdtemp(join(directory, ".capture-"));
  try {
    const path = join(temporary, "snapshot.json");
    const file = await open(path, "wx", 0o600);
    try {
      await file.writeFile(content, "utf8");
      await file.sync();
    } finally {
      await file.close();
    }
    await link(path, target);
  } finally {
    await rm(temporary, { recursive: true, force: true });
  }
}

export function snapshotStorage(stateRoot: string) {
  const directory = join(stateRoot, "snapshots");
  const read = Effect.fn("Performance.readSnapshot")(function* (name: SnapshotName) {
    const content = yield* Effect.tryPromise({
      try: async () => {
        await checkDirectory(directory);
        return await readFile(join(directory, `${name}.json`));
      },
      catch: (error) => {
        if (error instanceof SnapshotFailed) return error;
        if (hasCode(error, "ENOENT")) return new SnapshotFailed({ reason: "missing-baseline" });
        if (hasCode(error, "ELOOP")) return new SnapshotFailed({ reason: "invalid-snapshot" });
        return new SnapshotFailed({ reason: "storage-unavailable" });
      },
    });
    return yield* Schema.decodeEffect(SnapshotJson)(content, { onExcessProperty: "error" }).pipe(
      Effect.mapError(() => new SnapshotFailed({ reason: "invalid-snapshot" })),
    );
  });
  const save = Effect.fn("Performance.saveSnapshot")(function* (
    name: SnapshotName,
    snapshot: Snapshot,
  ) {
    const content = yield* Schema.encodeEffect(SnapshotJson)(snapshot).pipe(
      Effect.mapError(() => new SnapshotFailed({ reason: "invalid-snapshot" })),
    );
    if (Buffer.byteLength(content) > maxSnapshotBytes) {
      return yield* new SnapshotFailed({ reason: "invalid-snapshot" });
    }
    yield* Effect.tryPromise({
      try: () => writeFile(directory, join(directory, `${name}.json`), content),
      catch: (error) =>
        new SnapshotFailed({
          reason: hasCode(error, "EEXIST") ? "snapshot-exists" : "storage-unavailable",
        }),
    });
  });
  return { read, save };
}
