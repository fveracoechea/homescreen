import { expect, test } from "bun:test";
import { checkArtifacts, checkDependencies } from "./artifacts";

test("the artifact check accepts native Preact and rejects mixed renderers and host implementation", () => {
  expect(() =>
    checkArtifacts(
      [
        "node_modules/preact/dist/preact.module.js",
        "node_modules/preact/compat/dist/compat.mjs",
        "apps/tv/src/main.tsx",
        "apps/tv/src/modules/native/view.tsx",
        "packages/contracts/src/home-status/schemas.ts",
        "node_modules/hono/dist/client/index.js",
        "node_modules/hono/dist/utils/cookie.js",
        "node_modules/hono/dist/utils/url.js",
      ],
      "(()=>{})()",
      [],
    ),
  ).not.toThrow();
  for (const input of [
    "node_modules/react/index.js",
    "node_modules/hono/dist/hono.js",
    "node_modules/hono/dist/router/reg-exp-router/router.js",
    "node_modules/hono/dist/middleware/logger/index.js",
    "node_modules/@better-fetch/fetch/dist/index.js",
    "node_modules/react-dom/client.js",
    "node_modules/preact/compat/dist/compat.js",
    "node_modules/preact/compat/src/render.js",
    "node_modules/preact/compat/dist/compat.mjs.map",
    "apps/server/src/main.ts",
    "apps/server/src/modules/home-status/schemas.ts",
    "node_modules/.bun/@t3-oss+env-core@0.13.11/node_modules/@t3-oss/env-core/dist/index.js",
    "apps/server/src/bootstrap.ts",
    "apps/server/src/modules/config/main.ts",
    "apps/server/src/modules/config/env.server.ts",
    "apps/server/src/lib/dispatch.ts",
    "apps/server/src/modules/tmdb/main.ts",
    "apps/server/src/modules/home-status/client.ts",
    "apps/server/src/modules/home-status/upstream.ts",
    "apps/server/src/modules/actions/main.ts",
    "apps/server/src/bindings.ts",
    "apps/server/src/tmdb-env.server.ts",
    "apps/server/src/modules/access/main.ts",
    "apps/server/src/modules/http/main.ts",
    "packages/tooling/src/build/build.ts",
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
