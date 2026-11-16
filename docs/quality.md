# Quality commands

The foundation checks TypeScript tooling without adding placeholder product modules.
Install Bun **1.4.4** on Linux and use `bun install --frozen-lockfile`.
Root lifecycle checks refuse another Bun version or an npm install.
They also refuse a missing lockfile, which Bun's frozen flag alone does not reject.
Dependencies have exact manifest pins and a committed `bun.lock`.
No Nix shell or system browser is required at this stage.

| Command                                         | Behavior                                                                                                   |
| ----------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `bun run format`                                | Oxfmt writes supported files. Historical research and agent instructions are excluded.                     |
| `bun run format:check`                          | Oxfmt fails on formatting differences.                                                                     |
| `bun run lint`                                  | Typed Oxlint, narrow ESLint fallback, then import-graph boundaries. Warnings and unused suppressions fail. |
| `bun run typecheck`                             | TypeScript 7 checks each populated runtime environment separately.                                         |
| `bun run test`                                  | `bun test --isolate`, with a fresh global per file. Empty discovery fails.                                 |
| `bun run test tools/lint/stable-client.test.ts` | Selects one beside-test without a broad positional root.                                                   |
| `bun run coverage`                              | Isolated Bun tests with text and `coverage/lcov.info` reporting; no percentage gate.                       |
| `bun run mutate <unit-or-test>...`              | Targeted Stryker TS/TSX checks in bounded isolated Bun processes; outside ordinary quality.                |
| `bun run test:mutation`                         | Real mutation CLI fixture scenarios; explicit tooling verification, outside ordinary quality and CI.       |
| `bun run quality`                               | Version, format, lint, types, and isolated tests; the CI command.                                          |

Development and build commands (`bun run dev`, `bun run build`) arrive with #5.
Browser tests (`bun run test:browser`) arrive with #6 and join `quality` then, together with the build.
They are not successful no-op scripts today; missing commands fail.
Mutation stays outside normal quality and every-push CI.
See [targeted mutation checks](mutation.md) for explicit refs, beside-tests, outcomes, bounds, and suppression disclosure.

## TypeScript environments

All environments inherit strict mode, unchecked indexed access, exact optional properties, isolated modules, and no emit.

| Configuration             | Included code                        | Ambient runtime                                          |
| ------------------------- | ------------------------------------ | -------------------------------------------------------- |
| `tsconfig.tools.json`     | `tools`                              | Bun, ES2022                                              |
| `tsconfig.browser.json`   | Production `src`                     | DOM, ES2022; no Bun or Node globals                      |
| `tsconfig.companion.json` | Production `companion`               | Bun, ES2022                                              |
| `tsconfig.tv.json`        | Production TypeScript under `native` | ES2018 only; no Bun, DOM or unverified Node declarations |
| `tsconfig.tests.json`     | Beside-tests outside `tools`         | Bun plus DOM for rendering tests                         |

Absent programs are not invented to satisfy compiler discovery.
The root `tsconfig.json` is a files-empty solution for Oxlint/editor project discovery.
Package typechecking invokes the populated leaf configurations directly, without a build or declaration output.
`typecheck` checks a program once its files exist; command probes prove browser/TV programs reject Bun globals.
The TV profile in #4 must select actual controller Node declarations and runtime targets before controller implementation.
The browser target is a type-library baseline, not a verified C3 transpilation target.
Native C requires separate compiler/static-analysis checks in #8; Oxlint does not check C.

TypeScript 7.0.2 supplies the explicit `typescript7` compiler executable.
Oxlint's pinned Go companion uses its own TypeScript 7 engine.
The root `typescript` dependency is 6.0.3 because typescript-eslint 8.72.2 throws when imported with TypeScript 7.
The fallback uses the supported TypeScript 6 compiler API, not the TypeScript 7 shim.
The fallback assigns files to their owning runtime or test project instead of trying unrelated empty programs.
Real typed unsafe-data probes and the typed Query probe verify both paths.
Two described `@ts-expect-error` comments isolate upstream ESLint plugin metadata type mismatches; no lint or runtime failures are suppressed.

## Query and hooks

Oxlint runs Query's supported JS rules, including query-key dependencies and inference-sensitive property ordering.
The narrow ESLint pass runs hook order, typed `no-void-query-fn`, native-import checks, and the local component-style rules.
Native Oxlint checks effect dependencies; React Compiler-specific correctness rules are disabled for native Preact.
It does not run a second general lint preset.
The stable-client rule resolves named import bindings, including aliases and shadowed names.
It accepts module-scope allocation or a component's lazy `useState` initializer and rejects render-time allocation.

Supported aliases include `QueryClient as Client` and `useState as useValue` or `useReducer as useCounter`.
Query hooks and effect/memo/callback hooks must retain canonical named imports.
Namespace imports and unsupported aliases fail explicitly instead of bypassing upstream name-based checks.
This conservative restriction avoids claiming arbitrary alias support that the pinned upstream rules do not provide.
The check is static allocation analysis, not proof against deliberate client factories or mutation of a client variable.

Native Oxlint Jest rules did not recognize `bun:test` in real probes, even with global aliases.
The tested JS Jest plugin instead maps `settings.jest.globalPackage` to `bun:test`.
Its `valid-expect` permits Bun's second message argument and rejects unawaited async expectations.
Normal tests have no broad unsafe-data or async exceptions.

## Component style

`homescreen/component-props` treats PascalCase functions in TSX files as components, including components that return `null`.
Use a named function declaration with one typed `props` parameter and a first-body `const` destructuring statement.
Components without props may omit the parameter; inline callbacks may remain arrows.
Native Oxlint's `typescript/consistent-type-definitions` requires interfaces for object declarations throughout the project.
`homescreen/object-interface` also catches object members declared directly inside intersection aliases.
Use `interface Props extends Base { ... }` for extendable bases.
If the base is a union or unresolved conditional, keep the composition alias and declare its additional object members in a separate interface.
Unions, mapped types, and inferred utility aliases remain type aliases.

```tsx
export interface ButtonProps
  extends Omit<ComponentProps<"button">, "class" | "className">, VariantProps<typeof button> {
  class?: string;
}

export function Button(props: ButtonProps) {
  const { variant, ref, class: className, ...otherProps } = props;
  return <button {...otherProps} ref={ref ?? null} class={button({ variant, class: className })} />;
}
```

`homescreen/class-length` rejects class strings or template lines longer than 80 characters.
Template lines include their interpolation expressions; conditional inputs are not class values.
It checks JSX `class`/`className`, class-valued object properties, and imported `tv()` recipe configurations, including named import aliases.
It follows local initializer bindings and aliases used in those positions, but does not evaluate imported values or arbitrary function returns.
Move long or conditional Tailwind styles into a module-level `tailwind-variants` recipe, not concatenated strings.
Group related classes in short arrays within `base`, `variants`, or `slots`.
Pass caller overrides through the recipe's `class` option.

```tsx
import { tv, type VariantProps } from "tailwind-variants";
import type { ComponentProps } from "preact";

const button = tv({
  base: [
    "inline-flex min-h-11 items-center justify-center",
    "rounded border px-4 py-2 font-medium",
    "focus-visible:outline focus-visible:outline-2",
  ],
  variants: {
    variant: {
      primary: "border-blue-800 bg-blue-800 text-white",
      secondary: "border-slate-500 bg-white text-slate-900",
    },
  },
  defaultVariants: { variant: "primary" },
});
```

The [Tailwind Variants agent index](https://www.tailwind-variants.org/llms.txt) links to recipe, variants, slots, overrides, and TypeScript guidance.
The current website documents v4; this project pins v0.3.1 with Tailwind CSS 3.
Use the installed package's API, not newer entry points such as `/lite` or `/merge`.
`tools/lint/component-style.test.ts` runs accepted and rejected examples through the real `bun run lint` command.

## Module and runtime boundaries

`tools/lint/boundaries.ts` parses imports, re-exports, literal dynamic imports, and `require` calls.
It follows local edges transitively from each shared component, including paths through `src/lib`.
Primitives cannot reach features, Query, webOS packages, tooling, companion, or native code.
Private relative imports within an owner, direct primitive imports, and direct `src/lib` imports remain valid.
Cross-feature imports require `main.ts` or `schemas.ts`.
A module entry declares and exports its PascalCase interface object and necessary types, not additional value exports.
Local export lists, named re-exports, star re-exports, and default exports cannot add a second value interface.
Generic barrels fail Oxlint's native check.

Browser, companion, native, and tooling source cannot cross runtime boundaries, except tooling inspecting source and pure public wire schemas.
Schema files import only Zod or other schema entries.
Browser code cannot import Bun/Node, including bare Node builtin specifiers; TV code cannot import Bun or the browser renderer.
Computed dynamic imports fail outside tooling because their target cannot be inspected.
React, React DOM, and compat imports fail.
Relative imports are normalized, including `.js` source specifiers resolved to TypeScript.
There are no configured path aliases; adding aliases requires extending resolution and its probes in the same change.
These are source-graph checks, not a production bundle or secret audit; #5 adds artifact verification.

## Evidence and failure behavior

`tools/quality/commands.test.ts` creates a disposable project outside product output and runs the actual package commands.
It proves accepted Preact imports, complexity 14/15 in TS/TSX and tests, and rejected correctness/unsafe/async/hooks/Query/accessibility/Bun/performance fixtures.
It also proves type-environment isolation, formatting failure and repair, boundary violations, cycles, assertion failure, focused selection, global isolation, empty discovery, and missing lint tools.
Command probes set `CI=true` so typescript-eslint uses the same project-loading behavior locally and in CI.
Children have process deadlines; a timeout is a failure, not a skip.
Fixtures are strings inside tooling beside-tests, never application entry points.
Missing test tools cannot trigger `bunx` downloads because package scripts use installed binaries.

Coverage describes Bun-executed modules that the suite loads.
Unloaded modules may be absent from its denominator; Chrome and C execution are not covered.
CI installs frozen dependencies and invokes these same commands with SHA-pinned actions.
No browser, physical-TV, bundle, application-mutation, native, or startup claim follows from a green foundation check.
