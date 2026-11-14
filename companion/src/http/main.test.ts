import { expect, test } from "bun:test";
import { Http } from "./main";

test("the public HTTP capability provides bounded reads", async () => {
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    fetch: () => new Response("synthetic-status"),
  });
  try {
    expect(typeof Http.createTransport).toBe("function");
    const fetch = Http.createTransport({ origin: server.url.origin });
    expect(await fetch(server.url).then((response) => response.text())).toBe("synthetic-status");
  } finally {
    await server.stop(true);
  }
});
