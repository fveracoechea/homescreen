import { expect, test } from "bun:test";
import { startDev } from "./dev";

test("dev serves the built app on loopback and refuses unrelated files", async () => {
  const server = startDev(0);
  try {
    const response = await fetch(server.url);
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Homescreen desktop preview");
    expect((await fetch(new URL("main.js", server.url))).headers.get("content-type")).toContain(
      "javascript",
    );
    expect((await fetch(new URL("styles.css", server.url))).status).toBe(200);
    expect((await fetch(new URL("package.json", server.url))).status).toBe(404);
  } finally {
    await server.stop(true);
  }
});
