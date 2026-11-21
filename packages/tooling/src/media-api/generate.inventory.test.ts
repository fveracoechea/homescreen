import { WorkspaceFixture } from "../testing/workspace";
import { expect, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { z } from "zod";

async function fixture(probe: (directory: string) => Promise<void>) {
  const directory = await mkdtemp("/tmp/opencode/inventory-command-");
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
      ...new Bun.Glob("packages/tooling/src/media-api/pinned/*.{json,openapi}").scanSync(),
      ...new Bun.Glob("apps/tv/src/modules/media-api/generated/*.{ts,json}").scanSync(),
    ])
      await Bun.write(`${directory}/${path}`, Bun.file(path));
    await probe(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

function reject(directory: string, diagnostic: string, args: string[] = []) {
  const child = Bun.spawnSync(
    [process.execPath, "--no-env-file", "run", "media-api:check", ...args],
    { cwd: directory, stdout: "pipe", stderr: "pipe" },
  );
  const output = child.stdout.toString() + child.stderr.toString();
  expect(child.exitCode, output).toBe(1);
  expect(output).toContain(diagnostic);
}

test("the public command rejects a missing identity even when family counts agree", async () => {
  await fixture(async (directory) => {
    const path = "packages/tooling/src/media-api/pinned/account-ledger.json";
    const allocation = z
      .object({ excluded: z.array(z.string()), expectedOperations: z.number() })
      .passthrough()
      .parse(await Bun.file(path).json());
    allocation.excluded.push("company-details");
    allocation.expectedOperations--;
    await Bun.write(`${directory}/${path}`, JSON.stringify(allocation));
    reject(directory, "Incomplete pinned inventory: v3-company-details");
  });
}, 15000);

test("runnable totals must agree with actual public registrations", async () => {
  await fixture(async (directory) => {
    const path = "apps/tv/src/modules/media-api/schemas.ts";
    await Bun.write(
      `${directory}/${path}`,
      (await Bun.file(path).text()).replace("  keywordDetails: v3KeywordDetails,\n", ""),
    );
    reject(directory, "Runtime registration mismatch: @get/3/keyword/:keyword_id");
  });
}, 15000);

test("the public command rejects duplicate version-qualified operation identities", async () => {
  await fixture(async (directory) => {
    const duplicate = z
      .object({ paths: z.record(z.string(), z.unknown()) })
      .passthrough()
      .parse(await Bun.file("packages/tooling/src/media-api/pinned/v3.openapi").json());
    duplicate.paths["/3/tv/duplicate"] = duplicate.paths["/3/tv/{series_id}"];
    await Bun.write(`${directory}/duplicate.json`, JSON.stringify(duplicate));
    reject(directory, "Duplicate family identity", [
      "--tv-contract",
      `${directory}/duplicate.json`,
    ]);
  });
}, 15000);

test("the public command rejects an unreported quarantine reason change", async () => {
  await fixture(async (directory) => {
    const path = "packages/tooling/src/media-api/pinned/v4-corrections.json";
    const corrections = z
      .object({ quarantines: z.record(z.string(), z.string()) })
      .passthrough()
      .parse(await Bun.file(path).json());
    corrections.quarantines["list-delete"] = "Unreported changed route reason";
    await Bun.write(`${directory}/${path}`, JSON.stringify(corrections));
    reject(directory, "Generated drift: v4-ledger.generated.ts");
  });
}, 15000);
