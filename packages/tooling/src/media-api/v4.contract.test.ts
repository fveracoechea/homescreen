import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { z } from "zod";

test("v4 emission accounts once for every real operation, destructive GET behavior and source-faithful quarantines", async () => {
  const directory = await mkdtemp("/tmp/opencode/v4-ledger-consumer-");
  try {
    await Bun.write(
      `${directory}/ledger.ts`,
      Bun.file("apps/tv/src/modules/media-api/generated/v4-ledger.generated.ts"),
    );
    const module: unknown = await import(`${directory}/ledger.ts`);
    const { v4Ledger } = z
      .object({
        v4Ledger: z.array(
          z.object({
            identity: z.string(),
            operationId: z.string(),
            method: z.string(),
            behavior: z.string(),
            status: z.string(),
            route: z.string(),
          }),
        ),
      })
      .parse(module);
    const document = z
      .object({
        paths: z.record(
          z.string(),
          z.record(z.string(), z.object({ operationId: z.string() }).passthrough()),
        ),
      })
      .parse(await Bun.file("packages/tooling/src/media-api/pinned/v4.openapi").json());
    const real = Object.entries(document.paths).flatMap(([route, methods]) =>
      route === "/" ? [] : Object.values(methods).map((operation) => `v4-${operation.operationId}`),
    );
    const identities = v4Ledger
      .map((entry) => entry.identity)
      .concat("v4-account-favorite-movies", "v4-list-details", "v4-list-add-items");
    expect(identities.map((identity) => identity).sort()).toEqual(
      real.map((identity) => identity).sort(),
    );
    expect(new Set(identities).size).toBe(21);
    expect(v4Ledger.find((entry) => entry.operationId === "list-clear")).toMatchObject({
      method: "get",
      behavior: "mutation",
      status: "runnable",
    });
    expect(v4Ledger.find((entry) => entry.operationId === "list-delete")).toMatchObject({
      route: "/4/{list_id}",
      method: "delete",
      status: "quarantined",
    });
    expect(
      v4Ledger.filter((entry) => entry.status === "quarantined").map((entry) => entry.operationId),
    ).toEqual(["account-rated-tv", "list-delete"]);
    expect(
      v4Ledger
        .filter((entry) => entry.operationId.startsWith("auth-"))
        .every((entry) => entry.status === "deferred-runtime" && entry.behavior === "mutation"),
    ).toBe(true);
    const checked = Bun.spawnSync([process.execPath, "--no-env-file", "run", "media-api:check"], {
      stdout: "pipe",
      stderr: "pipe",
      timeout: 10000,
    });
    expect(checked.exitCode, checked.stdout.toString() + checked.stderr.toString()).toBe(0);
    expect(checked.stdout.toString()).toContain(
      "173 emitted; 19 runnable; 37 quarantined; 117 emitted-deferred; 0 ungenerated",
    );
    expect(checked.stdout.toString()).toContain("v4 POST / excluded placeholder");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 15000);

test("the real command rejects each stale v4 body/path correction and quarantine admission, and regenerates without handwritten drift", async () => {
  const directory = await mkdtemp("/tmp/opencode/v4-generation-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    const paths = [
      "package.json",
      ".oxfmtrc.json",
      "packages/tooling/src/media-api/generate.ts",
      "packages/tooling/src/media-api/operation-model.ts",
      "packages/tooling/src/media-api/live-contracts.ts",
      "packages/contracts/src/media-catalog/generated/schemas.ts",
      "packages/contracts/src/media-recommendations/schemas.ts",
      "apps/tv/src/modules/media-api/schemas.ts",
      "apps/tv/src/modules/media-api/main.ts",
      ...Array.from(
        new Bun.Glob("packages/tooling/src/media-api/pinned/*.{json,openapi}").scanSync(),
      ),
      ...Array.from(new Bun.Glob("apps/tv/src/modules/media-api/generated/*.{ts,json}").scanSync()),
    ];
    for (const path of paths) await Bun.write(`${directory}/${path}`, Bun.file(path));
    function command(check: boolean, probe = false) {
      return Bun.spawnSync(
        [
          process.execPath,
          "--no-env-file",
          "run",
          check ? "media-api:check" : "media-api:generate",
          ...(probe ? ["--v4-contract", `${directory}/probe.openapi`] : []),
        ],
        { cwd: directory, stdout: "pipe", stderr: "pipe", timeout: 10000 },
      );
    }
    const path = "packages/tooling/src/media-api/pinned/v4-corrections.json";
    const corrections = z
      .object({
        bodyCorrections: z.array(z.object({ expected: z.unknown() }).passthrough()),
        parameterCorrections: z.array(z.object({ expected: z.unknown() }).passthrough()),
      })
      .passthrough()
      .parse(await Bun.file(path).json());
    for (let index = 0; index < corrections.bodyCorrections.length; index++) {
      const stale = structuredClone(corrections);
      const correction = stale.bodyCorrections[index];
      if (!correction) throw new Error("Missing v4 correction");
      correction.expected = { stale: true };
      await Bun.write(`${directory}/${path}`, JSON.stringify(stale));
      const invalid = command(true);
      expect(invalid.exitCode).toBe(1);
      expect(invalid.stderr.toString()).toContain("Stale family response correction");
    }
    const first = corrections.parameterCorrections[0];
    if (!first) throw new Error("Missing v4 path correction");
    first.expected = { stale: true };
    await Bun.write(`${directory}/${path}`, JSON.stringify(corrections));
    expect(command(true).stderr.toString()).toContain("Stale family parameter correction");
    await Bun.write(`${directory}/${path}`, Bun.file(path));
    const raw = z
      .object({
        paths: z.record(z.string(), z.record(z.string(), z.record(z.string(), z.unknown()))),
      })
      .passthrough()
      .parse(await Bun.file("packages/tooling/src/media-api/pinned/v4.openapi").json());
    const update = raw.paths["/4/list/{list_id}/items"]?.put;
    if (!update) throw new Error("Missing update operation");
    update.parameters = [];
    await Bun.write(`${directory}/probe.openapi`, JSON.stringify(raw));
    const missing = command(true, true);
    expect(missing.exitCode).toBe(1);
    expect(missing.stderr.toString()).toContain("Stale missing-path correction");
    const ledgerPath = "packages/tooling/src/media-api/pinned/v4-ledger.json";
    const manifest = z
      .object({ runnable: z.array(z.string()) })
      .passthrough()
      .parse(await Bun.file(ledgerPath).json());
    manifest.runnable.push("list-delete");
    await Bun.write(`${directory}/${ledgerPath}`, JSON.stringify(manifest));
    const quarantined = command(true);
    expect(quarantined.exitCode).toBe(1);
    expect(quarantined.stderr.toString()).toContain("Quarantined runtime operation: list-delete");
    await Bun.write(`${directory}/${ledgerPath}`, Bun.file(ledgerPath));
    const generated = command(false);
    expect(generated.exitCode, generated.stderr.toString()).toBe(0);
    for (const path of paths)
      expect(await Bun.file(`${directory}/${path}`).text(), path).toBe(await Bun.file(path).text());
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 60000);
