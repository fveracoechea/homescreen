import { expect, test } from "bun:test";
import { checkArtifacts, checkDependencies } from "./artifacts";

test("the artifact check accepts native Preact and rejects mixed renderers and host implementation", () => {
  expect(() =>
    checkArtifacts(
      [
        "node_modules/preact/dist/preact.module.js",
        "node_modules/preact/compat/dist/compat.mjs",
        "src/main.tsx",
        "src/modules/native/view.tsx",
        "app-server/src/modules/home-status/schemas.ts",
      ],
      "(()=>{})()",
      [],
    ),
  ).not.toThrow();
  for (const input of [
    "node_modules/react/index.js",
    "node_modules/react-dom/client.js",
    "node_modules/preact/compat/dist/compat.js",
    "node_modules/preact/compat/src/render.js",
    "node_modules/preact/compat/dist/compat.mjs.map",
    "app-server/src/status-server.ts",
    "app-server/src/main.ts",
    "app-server/src/host-config.ts",
    "app-server/src/env.server.ts",
    "app-server/src/tmdb-env.server.ts",
    "app-server/src/modules/access/main.ts",
    "app-server/src/modules/http/main.ts",
    "tools/build/build.ts",
    "bun:sqlite",
    "node:fs",
  ]) {
    expect(() => checkArtifacts([input], "", [])).toThrow("Forbidden browser input");
  }
});

test("resolved package names reject React without confusing native Preact or lint tooling", () => {
  expect(() =>
    checkDependencies([
      "preact@11.2.0",
      "@tanstack/preact-query@5.107.1",
      "eslint-plugin-react-hooks@7.1.1",
    ]),
  ).not.toThrow();
  for (const name of [
    "react@19.0.0",
    "react-dom@19.0.0",
    "preact/compat",
    "@tanstack/react-query@5.107.1",
  ])
    expect(() => checkDependencies([name])).toThrow("Forbidden renderer dependency");
});

test("credential canaries fail without leaking their value in the diagnostic", () => {
  expect(() =>
    checkArtifacts([], "const secret='synthetic-secret-canary';", ["synthetic-secret-canary"]),
  ).toThrow("Credential canary found");
  expect(() => checkArtifacts([], "safe", ["synthetic-secret-canary"])).not.toThrow();
});
