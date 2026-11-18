import { expect, test } from "bun:test";
// Bun has no temporary-directory or recursive removal API.
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { createTlsFixture } from "@homescreen/server/testing/tls";

await mkdir("/tmp/opencode", { recursive: true });

async function rejects(promise: Promise<unknown>) {
  let rejected = false;
  try {
    await promise;
  } catch {
    rejected = true;
  }
  expect(rejected).toBe(true);
}

test("disposable loopback HTTPS serves only with its explicit test CA", async () => {
  const directory = await mkdtemp("/tmp/opencode/homescreen-tls-unit-");
  try {
    const fixture = await createTlsFixture(directory);
    const ca = await Bun.file(`${directory}/ca.pem`).text();
    try {
      const response = await fetch(fixture.url, { tls: { ca } });
      expect(await response.text()).toContain("Disposable HTTPS fixture");
      await rejects(fetch(fixture.url));
    } finally {
      await fixture.stop();
    }
    await rejects(fetch(fixture.url, { tls: { ca } }));
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
