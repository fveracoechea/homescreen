import { constants } from "node:fs";
import { link, lstat, mkdir, mkdtemp, open, rm, type FileHandle } from "node:fs/promises";
import { join } from "node:path";
import { Effect, Predicate, Schema } from "effect";
import { SnapshotFailed } from "./errors";
import { SnapshotJson, type Snapshot, type SnapshotName } from "./schemas";

const maxSnapshotBytes = 128 * 1024;

function hasCode(error: unknown, code: string) {
  return Predicate.hasProperty(error, "code") && error.code === code;
}

function filesystem<A>(operation: () => Promise<A>) {
  return Effect.tryPromise({
    try: operation,
    catch: (error) =>
      new SnapshotFailed({
        reason: hasCode(error, "ENOENT")
          ? "missing-baseline"
          : hasCode(error, "ELOOP")
            ? "invalid-snapshot"
            : "storage-unavailable",
      }),
  });
}

const checkDirectory = Effect.fnUntraced(function* (directory: string) {
  const info = yield* filesystem(() => lstat(directory));
  if (!info.isDirectory() || (info.mode & 0o077) !== 0 || info.uid !== process.getuid?.())
    return yield* new SnapshotFailed({ reason: "storage-unavailable" });
});

function readContents(file: FileHandle, size: number) {
  return filesystem(async () => {
    const buffer = Buffer.alloc(size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const { bytesRead } = await file.read(buffer, offset, buffer.length - offset);
      if (bytesRead === 0) break;
      offset += bytesRead;
    }
    return offset === size ? buffer.toString("utf8", 0, offset) : null;
  });
}

const readFile = Effect.fnUntraced(function* (path: string) {
  const file = yield* Effect.acquireRelease(
    filesystem(() => open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)),
    (handle) => Effect.promise(() => handle.close()),
  );
  const info = yield* filesystem(() => file.stat());
  if (
    !info.isFile() ||
    (info.mode & 0o077) !== 0 ||
    info.uid !== process.getuid?.() ||
    info.size > maxSnapshotBytes
  )
    return yield* new SnapshotFailed({ reason: "invalid-snapshot" });
  const contents = yield* readContents(file, info.size);
  if (contents === null) return yield* new SnapshotFailed({ reason: "invalid-snapshot" });
  return contents;
}, Effect.scoped);

async function writeFile(directory: string, target: string, content: string) {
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
    yield* checkDirectory(directory);
    const content = yield* readFile(join(directory, `${name}.json`));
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
    yield* filesystem(() => mkdir(directory, { recursive: true, mode: 0o700 })).pipe(
      Effect.andThen(checkDirectory(directory)),
      Effect.mapError(() => new SnapshotFailed({ reason: "storage-unavailable" })),
    );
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
