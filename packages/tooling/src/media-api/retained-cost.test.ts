import { expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
// Bun has no isolated JavaScript context API.
import { runInNewContext } from "node:vm";
import { z } from "zod";

test("the production comparison retains equivalent observable schema consumers, not an empty full registry", async () => {
  const directory = await mkdtemp("/tmp/opencode/retained-cost-test-");
  try {
    const child = Bun.spawnSync(
      [process.execPath, "--no-env-file", "run", "media-api:retained-cost", "--outdir", directory],
      { stdout: "pipe", stderr: "pipe" },
    );
    expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(0);
    const report = z
      .object({
        active: z.object({
          bytes: z.number(),
          generatedInputs: z.array(z.string()),
          sha256: z.string(),
        }),
        full: z.object({
          bytes: z.number(),
          generatedInputs: z.array(z.string()),
          sha256: z.string(),
        }),
        ordinary: z.object({ inputs: z.array(z.string()), bytes: z.number() }),
        deltaBytes: z.number(),
      })
      .parse(await Bun.file(`${directory}/report.json`).json());
    expect(report.full.bytes).toBeGreaterThan(report.active.bytes);
    expect(report.deltaBytes).toBe(report.full.bytes - report.active.bytes);
    expect(report.active.sha256).not.toBe(report.full.sha256);
    expect(report.full.generatedInputs).toHaveLength(177);
    expect(report.active.generatedInputs).toHaveLength(23);
    expect(
      report.ordinary.inputs.some((input) =>
        /(?:packages\/tooling\/src\/|msw\/|env\.server|inventory\.generated)/.test(input),
      ),
    ).toBe(false);
    expect(report.ordinary.bytes).toBeGreaterThan(0);
    for (const [variant, count] of [
      ["active", 19],
      ["full", 173],
    ] as const) {
      const context = {};
      runInNewContext(await Bun.file(`${directory}/${variant}.js`).text(), context);
      const registry = z
        .object({
          mediaContractSchemas: z.record(
            z.string(),
            z.record(
              z.string(),
              z.custom<z.ZodType>(
                (value) => typeof value === "object" && value !== null && "safeParse" in value,
              ),
            ),
          ),
        })
        .parse(context).mediaContractSchemas;
      expect(Object.keys(registry)).toHaveLength(count);
      const details = registry["@get/3/movie/:movie_id"];
      expect(details?.params?.safeParse({ movie_id: 11 }).success).toBe(true);
      expect(details?.params?.safeParse({ movie_id: "wrong" }).success).toBe(false);
      expect(details?.output?.safeParse({ title: "Synthetic", extra: true }).success).toBe(true);
      expect(Boolean(registry["@delete/4/:list_id"])).toBe(variant === "full");
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 15000);
