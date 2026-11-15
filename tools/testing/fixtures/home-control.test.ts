import { afterAll, beforeAll, expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { z } from "zod";
import { buildDesktop } from "../../build/build";
import { runCase } from "../browser";

let directory: string;
let built = false;
let completed = 0;
beforeAll(async () => {
  directory = await mkdtemp("/tmp/opencode/status-fixture-unit-");
  await buildDesktop(`${directory}/page`);
  const result = await Bun.build({
    entrypoints: ["src/modules/home-control/status.browser.tsx"],
    outdir: `${directory}/page`,
    target: "browser",
    format: "iife",
    splitting: false,
    jsx: { runtime: "automatic", importSource: "preact" },
    env: "disable",
    define: { "process.env.NODE_ENV": '"production"' },
    naming: "main.js",
  });
  built = result.success;
});
afterAll(async () => {
  if (directory && completed === 2) await rm(directory, { recursive: true, force: true });
  else console.error(`Status fixture failure evidence: ${directory}`);
});

test.each(["home-control-status", "home-control-wire-errors"])(
  "the actual registered %s scenario validates its wire and cleans up",
  async (name) => {
    expect(built).toBe(true);
    const artifacts = `${directory}/${name}`;
    const result = await runCase(
      "scenario",
      Bun.pathToFileURL(`${directory}/page/index.html`).href,
      artifacts,
      6500,
      undefined,
      { module: "tools/testing/fixtures/home-control.ts", name },
    );
    if (process.env.__STRYKER_ACTIVE_MUTANT__) {
      const parsed = z.object({ id: z.string(), source: z.string() }).safeParse(
        await Bun.file(`${artifacts}/host-mutation.json`)
          .json()
          .catch(() => undefined),
      );
      expect(parsed.success).toBe(true);
      if (parsed.success) {
        const delivery = parsed.data;
        expect(delivery.id).toBe(process.env.__STRYKER_ACTIVE_MUTANT__);
        expect(delivery.source).toBe(`${process.cwd()}/tools/testing/fixtures/home-control.ts`);
        const path = `/tmp/opencode/home-control-mutant-${process.pid}-${delivery.id}-${name}.json`;
        await Bun.write(
          path,
          JSON.stringify({
            delivery,
            scenario: name,
            exit: result.exit,
            timedOut: result.timedOut,
          }),
        );
        console.log(JSON.stringify({ mutantDelivery: delivery, evidence: path }));
      }
    }
    expect(result.timedOut).toBe(false);
    expect(result.exit).toBe(0);
    const evidence = Bun.file(
      `${artifacts}/${name === "home-control-status" ? "configured" : "invalid-output"}.png`,
    );
    expect(await evidence.exists()).toBe(true);
    completed += 1;
  },
  10000,
);
