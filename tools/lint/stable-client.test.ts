import { test, expect } from "bun:test";
import { ESLint } from "eslint";
import { stableClient, nativeImports } from "./stable-client";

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

test("native imports allow only use-prefixed Query read aliases", async () => {
  const eslint = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [
      {
        plugins: { local: { rules: { native: nativeImports } } },
        rules: { "local/native": "error" },
      },
    ],
  });
  for (const [code, count] of [
    ['import {useSuspenseQuery as useMovieRead} from "@tanstack/preact-query";', 0],
    ['import {useQuery as readMovie} from "@tanstack/preact-query";', 1],
    ['import {useMutation as useWrite} from "@tanstack/preact-query";', 1],
    ['import {useEffect as useSideEffect} from "preact/hooks";', 1],
    ['import * as Query from "@tanstack/preact-query";', 1],
  ] as const) {
    const results = await eslint.lintText(code);
    expect(results[0]?.errorCount).toBe(count);
  }
});
