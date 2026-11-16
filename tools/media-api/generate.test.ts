import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { z } from "zod";

test("the public generation command checks a reproducible movie operation", () => {
  const result = Bun.spawnSync([process.execPath, "run", "media-api:check"], {
    stdout: "pipe",
    stderr: "pipe",
  });
  expect(result.exitCode, result.stdout.toString() + result.stderr.toString()).toBe(0);
  expect(result.stdout.toString()).toContain("v3/movie-details: verified");
});

test("the real command rejects generated drift, stale corrections and silently added operations", async () => {
  const directory = await mkdtemp("/tmp/opencode/movie-generation-probes-");
  try {
    await symlink(await realpath("node_modules"), `${directory}/node_modules`, "dir");
    for (const path of [
      "package.json",
      ".oxfmtrc.json",
      "tools/media-api/generate.ts",
      "tools/media-api/pinned/movie-details.json",
      "tools/media-api/pinned/provenance.json",
      "src/modules/media-api/generated/v3-movie-details.generated.ts",
      "src/modules/media-api/generated/movie-details.registration.generated.ts",
    ])
      await Bun.write(`${directory}/${path}`, Bun.file(path));
    function check(diagnostic?: string) {
      const child = Bun.spawnSync([process.execPath, "run", "media-api:check"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 10000,
      });
      const output = child.stdout.toString() + child.stderr.toString();
      expect(child.exitCode, output).toBe(diagnostic ? 1 : 0);
      if (diagnostic) expect(output).toContain(diagnostic);
    }
    check();
    const schemaPath = "src/modules/media-api/generated/v3-movie-details.generated.ts";
    await Bun.write(`${directory}/${schemaPath}`, "// uncommitted generated drift\n");
    check("Generated drift");
    await Bun.write(`${directory}/${schemaPath}`, Bun.file(schemaPath));
    const provenancePath = "tools/media-api/pinned/provenance.json";
    const original: unknown = await Bun.file(provenancePath).json();
    const provenance = z
      .object({
        sliceSha256: z.string(),
        projection: z.object({
          removeResponseDefaults: z.array(z.object({ pointer: z.string(), expected: z.unknown() })),
        }),
      })
      .parse(original);
    const first = provenance.projection.removeResponseDefaults[0];
    if (!first) throw new Error("Missing pinned response-default projection");
    first.expected = "stale-original";
    await Bun.write(`${directory}/${provenancePath}`, JSON.stringify(provenance));
    check("Stale response-default projection");
    const pinnedPath = "tools/media-api/pinned/movie-details.json";
    const pinned = z
      .object({ paths: z.record(z.string(), z.unknown()) })
      .passthrough()
      .parse(await Bun.file(pinnedPath).json());
    pinned.paths["/3/unreported"] = pinned.paths["/3/movie/{movie_id}"];
    const text = JSON.stringify(pinned);
    const restored = z.object({ sliceSha256: z.string() }).passthrough().parse(original);
    restored.sliceSha256 = new Bun.CryptoHasher("sha256").update(text).digest("hex");
    await Bun.write(`${directory}/${pinnedPath}`, text);
    await Bun.write(`${directory}/${provenancePath}`, JSON.stringify(restored));
    check("Unreported movie operation inventory");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 20000);
