import { expect, test } from "bun:test";
import { Recommendations } from "./main";

const input = {
  origin: "http://127.0.0.1:1234",
  accountId: "synthetic-account",
  credentials: { TMDB_API_ACCESS_TOKEN: "synthetic-token", TMDB_API_KEY: "synthetic-key" },
};

test("only explicit bounded synthetic configuration enables the recommendation read", () => {
  expect(Recommendations.parseConfig(input).accountId).toBe("synthetic-account");
  for (const changed of [
    { origin: "https://api.themoviedb.org" },
    { origin: "http://localhost:1234" },
    { origin: "http://127.0.0.1:1234/path" },
    { accountId: 12 },
    { accountId: "real-account" },
    { url: "http://127.0.0.1" },
    { capacity: 9 },
    { ttlMs: 60001 },
    { ttlMs: 0 },
    { totalMs: 2001 },
    { bodyMs: 1001 },
    { maxBytes: 65537 },
  ])
    expect(() => Recommendations.parseConfig({ ...input, ...changed })).toThrow();
});

test("the preserved server-only T3 validator requires BOTH keys and emits names, never values", () => {
  for (const name of ["TMDB_API_ACCESS_TOKEN", "TMDB_API_KEY"] as const) {
    const credentials = { ...input.credentials, [name]: "" };
    try {
      Recommendations.parseConfig({ ...input, credentials });
      throw new Error("Accepted invalid credentials");
    } catch (error) {
      expect(String(error)).toContain(name);
      expect(String(error)).not.toContain("synthetic-token");
      expect(String(error)).not.toContain("synthetic-key");
    }
  }
});
