import { test, expect } from "bun:test";
import { ESLint } from "eslint";
import { stableClient } from "./stable-client";

test("native Preact clients accept module scope and lazy state, reject render allocation including aliases", async () => {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        plugins: { local: { rules: { stable: stableClient } } },
        rules: { "local/stable": "error" },
      },
    ],
  });
  const prefix =
    'import { QueryClient as Client } from "@tanstack/preact-query"; import { useState as useValue } from "preact/hooks";';
  for (const [code, count] of [
    ["const client = new Client();", 0],
    ["function App() { return useValue(() => new Client()); }", 0],
    ["function App() { return new Client(); }", 1],
    ["function App() { return useValue(new Client()); }", 1],
    ["function App(Client) { return new Client(); }", 0],
  ] as const) {
    const results = await eslint.lintText(prefix + code);
    expect(results[0]?.errorCount).toBe(count);
  }
});
