import { expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdir, mkdtemp, rm } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true });

test("the actual browser beside-test preserves invalid mutation configuration as incomplete", async () => {
  const directory = await mkdtemp("/tmp/opencode/runner-browser-error-");
  try {
    const child = Bun.spawn([process.execPath, `${import.meta.dir}/runner.ts`], {
      env: {
        ...process.env,
        MUTATION_TESTS: "packages/tooling/src/testing/browser.test.ts",
        MUTATION_JOURNAL: `${directory}/journal`,
        MUTATION_GROUP: `${directory}/group`,
        MUTATION_TEST_DEADLINE: "10000",
        __STRYKER_ACTIVE_MUTANT__: "invalid-selector",
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 12000,
      killSignal: "SIGKILL",
    });
    const [code, output] = await Promise.all([child.exited, new Response(child.stderr).text()]);
    expect(code, output).toBe(0);
    expect(await Bun.file(`${directory}/journal`).text()).toContain(
      "invalid-selector:incomplete:1:",
    );
    expect(output).toContain("ZodError");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 15000);

test("runner validates bounded deadlines and preserves passed, killed and runtime-incomplete results", async () => {
  const directory = await mkdtemp("/tmp/opencode/runner-unit-");
  try {
    for (const [deadline, body, code, status] of [
      ["2000", "expect(true).toBe(true)", 0, "passed:0"],
      ["10000", "expect(true).toBe(false)", 1, "killed:1"],
      ["10000", "throw new TypeError('runtime')", 0, "incomplete:1"],
      ["10000", "throw new Error('unknown configuration failure')", 0, "incomplete:1"],
      [
        "10000",
        "const signal=false;if(signal)console.error('error: Owned controller exceeded its hard deadline');expect(true).toBe(false)",
        1,
        "killed:1",
      ],
      [
        "10000",
        "console.error('error: Owned controller exceeded its hard deadline');expect(true).toBe(false)",
        0,
        "incomplete:1",
      ],
    ] as const) {
      await Bun.write(
        `${directory}/unit.test.ts`,
        `import {test,expect} from 'bun:test';test('result',()=>{${body}});`,
      );
      await Bun.write(`${directory}/journal`, "");
      const child = Bun.spawnSync([process.execPath, `${import.meta.dir}/runner.ts`], {
        cwd: directory,
        env: {
          ...process.env,
          MUTATION_TEST_DEADLINE: deadline,
          MUTATION_TESTS: "unit.test.ts",
          MUTATION_JOURNAL: `${directory}/journal`,
          MUTATION_GROUP: `${directory}/group`,
          __STRYKER_ACTIVE_MUTANT__: process.env.__STRYKER_ACTIVE_MUTANT__ ?? "0",
        },
        stdout: "pipe",
        stderr: "pipe",
        timeout: 1500,
      });
      expect(child.exitCode, child.stderr.toString()).toBe(code);
      expect(await Bun.file(`${directory}/journal`).text()).toContain(status);
      expect(await Bun.file(`${directory}/group`).text()).toBe("");
    }
    for (const deadline of ["0", "2001", "NaN", "10001"]) {
      const child = Bun.spawnSync([process.execPath, `${import.meta.dir}/runner.ts`], {
        env: { ...process.env, MUTATION_TEST_DEADLINE: deadline },
        stdout: "pipe",
        stderr: "pipe",
        timeout: 1000,
      });
      expect(child.exitCode).toBe(1);
      expect(child.stderr.toString()).toContain("Invalid mutation test deadline");
    }
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
