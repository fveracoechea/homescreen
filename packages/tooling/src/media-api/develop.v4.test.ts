import { expect, test } from "bun:test";

test("the explicit v4 account/list preview builds independently without changing ordinary delivery", async () => {
  const result = Bun.spawnSync(
    [process.execPath, "--no-env-file", "run", "media-api:preview", "--v4-account-lists"],
    { stdout: "pipe", stderr: "pipe" },
  );
  expect(result.exitCode, result.stdout.toString() + result.stderr.toString()).toBe(0);
  expect(result.stdout.toString()).toContain("apps/tv/dist/v4-account-lists/index.html");
  const mock = await Bun.file("apps/tv/dist/v4-account-lists/main.js").text();
  expect(mock).toContain("Mock v4 account and lists");
  expect(mock).toContain("Clear mock list");
  const ordinary = await Bun.file("apps/tv/dist/main.js").text();
  expect(ordinary).not.toContain("synthetic-alice");
  expect(ordinary).not.toContain("Mock v4 account and lists");
});
