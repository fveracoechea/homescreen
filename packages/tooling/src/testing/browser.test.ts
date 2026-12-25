import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { runCase } from "./browser";

test("a malformed browser process report identifies the artifact and invalid field", async () => {
  await mkdir("/tmp/opencode", { recursive: true });
  const directory = await mkdtemp("/tmp/opencode/homescreen-browser-report-");
  try {
    await Bun.write(`${directory}/processes.json`, JSON.stringify({ processInfo: [{ id: "7" }] }));
    await expect(runCase({ kind: "invalid-kind", url: "about:blank", directory })).rejects.toThrow(
      /processes\.json[\s\S]*processInfo[\s\S]*id/,
    );
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
