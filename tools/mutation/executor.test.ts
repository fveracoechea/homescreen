import { expect, test } from "bun:test";

test("executor accepts only the two bounded deadline policies before it validates a selection", () => {
  for (const deadline of ["2000", "10000", "10001"]) {
    const child = Bun.spawnSync([process.execPath, `${import.meta.dir}/executor.ts`], {
      env: {
        ...process.env,
        MUTATION_JOURNAL: "unused",
        MUTATION_PATTERNS: "",
        MUTATION_TEST_DEADLINE: deadline,
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 1000,
    });
    expect(child.exitCode).toBe(1);
    expect(child.stderr.toString()).toContain(
      ["2000", "10000"].includes(deadline)
        ? "Missing mutation selection"
        : "Invalid mutation test deadline",
    );
  }
});
