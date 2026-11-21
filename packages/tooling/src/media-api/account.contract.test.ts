import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { z } from "zod";

test("the real command completes v3 once, preserves inherited artifacts and checks per-operation corrections", async () => {
  const directory = await mkdtemp("/tmp/opencode/account-generation-");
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
    function command(check = true, probe = false) {
      return Bun.spawnSync(
        [
          process.execPath,
          "--no-env-file",
          "run",
          check ? "media-api:check" : "media-api:generate",
          ...(probe ? ["--account-contract", `${directory}/probe.openapi`] : []),
        ],
        { cwd: directory, stdout: "pipe", stderr: "pipe", timeout: 10000 },
      );
    }
    const result = command();
    expect(result.exitCode, result.stdout.toString() + result.stderr.toString()).toBe(0);
    expect(result.stdout.toString()).toContain(
      "v3/account: 71 emitted; 4 runnable; 11 quarantined; 56 deferred-runtime",
    );
    expect(result.stdout.toString()).toContain(
      "173 emitted; 19 runnable; 37 quarantined; 117 emitted-deferred; 0 ungenerated",
    );
    const rows = z.array(
      z.object({
        identity: z.string(),
        operationId: z.string(),
        route: z.string(),
        method: z.string(),
        status: z.string(),
        behavior: z.string(),
      }),
    );
    const all = [];
    for (const family of ["account", "movie", "tv"]) {
      const module: unknown = await import(
        `${directory}/apps/tv/src/modules/media-api/generated/${family}-ledger.generated.ts`
      );
      const exports = z.record(z.string(), z.unknown()).parse(module);
      all.push(...rows.parse(exports[`${family}Ledger`]));
    }
    const v3 = all.map((entry) => entry.identity).concat("v3-movie-details");
    expect(v3).toHaveLength(152);
    expect(new Set(v3).size).toBe(152);
    expect(
      all.find((entry) => entry.operationId === "authentication-create-request-token"),
    ).toMatchObject({ behavior: "mutation", status: "deferred-runtime" });
    expect(
      all.find((entry) => entry.operationId === "authentication-create-guest-session"),
    ).toMatchObject({ behavior: "mutation", status: "deferred-runtime" });
    const path = "packages/tooling/src/media-api/pinned/account-corrections.json";
    const original = z
      .object({ bodyCorrections: z.array(z.object({ expected: z.unknown() }).passthrough()) })
      .passthrough()
      .parse(await Bun.file(path).json());
    for (let index = 0; index < original.bodyCorrections.length; index++) {
      const stale = structuredClone(original);
      const entry = stale.bodyCorrections[index];
      if (!entry) throw new Error("Missing correction");
      entry.expected = { changed: true };
      await Bun.write(`${directory}/${path}`, JSON.stringify(stale));
      const invalid = command();
      expect(invalid.exitCode).toBe(1);
      expect(invalid.stderr.toString()).toContain("Stale family response correction");
    }
    await Bun.write(`${directory}/${path}`, Bun.file(path));
    const generated = command(false);
    expect(generated.exitCode, generated.stderr.toString()).toBe(0);
    for (const path of paths)
      expect(await Bun.file(`${directory}/${path}`).text(), path).toBe(await Bun.file(path).text());
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);

test("documented empty successes require a tracked quarantine and cannot gain runtime admission", async () => {
  const directory = await mkdtemp("/tmp/opencode/account-empty-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for (const path of [
      "package.json",
      ".oxfmtrc.json",
      "packages/tooling/src/media-api/generate.ts",
      "packages/tooling/src/media-api/operation-model.ts",
      "packages/tooling/src/media-api/live-contracts.ts",
      "packages/contracts/src/media-catalog/generated/schemas.ts",
      "packages/contracts/src/media-recommendations/schemas.ts",
      "apps/tv/src/modules/media-api/schemas.ts",
      ...Array.from(
        new Bun.Glob("packages/tooling/src/media-api/pinned/*.{json,openapi}").scanSync(),
      ),
    ])
      await Bun.write(`${directory}/${path}`, Bun.file(path));
    const document = z
      .object({
        paths: z.record(z.string(), z.record(z.string(), z.record(z.string(), z.unknown()))),
      })
      .passthrough()
      .parse(await Bun.file("packages/tooling/src/media-api/pinned/v3.openapi").json());
    const keyword = document.paths["/3/keyword/{keyword_id}"]?.get;
    if (!keyword) throw new Error("Missing keyword operation");
    keyword.responses = { "204": { description: "No Content" } };
    await Bun.write(`${directory}/probe.openapi`, JSON.stringify(document));
    function generate() {
      return Bun.spawnSync(
        [
          process.execPath,
          "--no-env-file",
          "run",
          "media-api:generate",
          "--account-contract",
          `${directory}/probe.openapi`,
        ],
        { cwd: directory, stdout: "pipe", stderr: "pipe", timeout: 10000 },
      );
    }
    const untracked = generate();
    expect(untracked.exitCode).toBe(1);
    expect(untracked.stderr.toString()).toContain(
      "Untracked empty success contract: keyword-details",
    );
    const correctionsPath = "packages/tooling/src/media-api/pinned/account-corrections.json";
    const corrections = z
      .object({ quarantines: z.record(z.string(), z.string()) })
      .passthrough()
      .parse(await Bun.file(correctionsPath).json());
    corrections.quarantines["keyword-details"] =
      "#36 synthetic empty success: Better Fetch JSON parser cannot admit absent JSON; contract only.";
    await Bun.write(`${directory}/${correctionsPath}`, JSON.stringify(corrections));
    const admitted = generate();
    expect(admitted.exitCode).toBe(1);
    expect(admitted.stderr.toString()).toContain("Quarantined runtime operation: keyword-details");
    const ledgerPath = "packages/tooling/src/media-api/pinned/account-ledger.json";
    const ledger = z
      .object({ runnable: z.array(z.string()) })
      .passthrough()
      .parse(await Bun.file(ledgerPath).json());
    ledger.runnable = ledger.runnable.filter((name) => name !== "keyword-details");
    await Bun.write(`${directory}/${ledgerPath}`, JSON.stringify(ledger));
    await Bun.write(
      `${directory}/apps/tv/src/modules/media-api/schemas.ts`,
      (await Bun.file("apps/tv/src/modules/media-api/schemas.ts").text()).replace(
        "  keywordDetails: v3KeywordDetails,\n",
        "",
      ),
    );
    const quarantined = generate();
    expect(quarantined.exitCode, quarantined.stderr.toString()).toBe(0);
    const artifact = await Bun.file(
      `${directory}/apps/tv/src/modules/media-api/generated/v3-keyword-details.generated.ts`,
    ).text();
    expect(artifact).toContain("V3KeywordDetailsResponse");
    expect(quarantined.stdout.toString()).toContain("3 runnable; 12 quarantined");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);
