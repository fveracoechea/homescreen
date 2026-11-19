import { expect, spyOn, test } from "bun:test";
import { app } from "./main";
import { createBindings } from "./bindings";
import { Config } from "./modules/config/main";
import { configuration, clientSecret, upstreamSecret } from "./modules/access/security.fixture";

test("Hono logs request and response metadata without credentials, query values or bodies", async () => {
  const bindings = createBindings(
    Config.parse({
      host: configuration("http://127.0.0.1:1", {
        key: "synthetic-private-key-canary",
        cert: "synthetic-cert-canary",
      }),
      recommendations: {
        origin: "http://127.0.0.1:1",
        accountId: "synthetic-log-account",
        credentials: {
          TMDB_API_ACCESS_TOKEN: "synthetic-tmdb-token-canary",
          TMDB_API_KEY: "synthetic-tmdb-key-canary",
        },
      },
    }),
  );
  const output: string[] = [];
  const log = spyOn(console, "log").mockImplementation((message: string) => {
    output.push(message);
  });
  try {
    const authorization = `Bearer fixture.${clientSecret}`;
    expect((await app.request("/health", { headers: { authorization } }, bindings)).status).toBe(
      200,
    );
    expect(
      (
        await app.request(
          `/health?credential=${clientSecret}#synthetic-fragment-canary`,
          {
            headers: { authorization, "x-private": "synthetic-header-canary" },
          },
          bindings,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await app.request(
          "/actions/synthetic-press",
          {
            method: "POST",
            body: "synthetic-body-canary",
            headers: { authorization },
          },
          bindings,
        )
      ).status,
    ).toBe(413);
    const text = output.join("\n");
    expect(text).toContain("<-- GET /health");
    expect(text).toContain("--> GET /health");
    expect(text).toContain("POST /actions/synthetic-press");
    for (const status of ["200", "404", "413"]) expect(text).toContain(status);
    for (const secret of [
      clientSecret,
      upstreamSecret,
      "synthetic-fragment-canary",
      "synthetic-header-canary",
      "synthetic-body-canary",
      "credential=",
      "Bearer",
      "synthetic-private-key-canary",
      "synthetic-cert-canary",
      "synthetic-log-account",
      "synthetic-tmdb-token-canary",
      "synthetic-tmdb-key-canary",
    ])
      expect(text).not.toContain(secret);
    expect(output).toHaveLength(6);
  } finally {
    log.mockRestore();
  }
});
