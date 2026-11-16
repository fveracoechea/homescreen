# Preact state and hooks

This project uses native Preact 11, not React.
Use `preact` for components, rendering, context, and types, and `preact/hooks` for native hooks.
Keep the native `@tanstack/preact-query` adapter for remote data.
React, React DOM, and compat renderer aliases remain excluded.
The only authorized compat import is the named `useSyncExternalStore` hook described below.

Before using an unfamiliar API, consult the [official v11 Hooks guide](https://preactjs.com/guide/v11/hooks/).
Check its import and behavior against the installed version in `package.json` and the corresponding upstream source.
Apply React-oriented skills only where their advice matches Preact's actual contracts.
Do not assume React Compiler, concurrent rendering, or React-only hooks exist here.

## Component style

See [ADR-0004](../adr/0004-build-the-desktop-preview-for-fixed-file-loading.md) for the native Preact decision.
Declare components as named functions with one typed `props` parameter, destructured in the first body statement.
Components without props may omit the parameter; callbacks may remain arrows.
Use interfaces for object shapes, including additional intersection members.
For union or conditional bases, keep a composition alias with a separate interface for added members.

Keep class strings and complete template lines within 80 characters, including interpolations.
Use module-level `tv()` recipes for long or conditional styles, with short arrays and caller overrides through `class`.
Use the installed Tailwind Variants API; the [current docs](https://www.tailwind-variants.org/llms.txt) describe a newer major.

```tsx
import { tv, type VariantProps } from "tailwind-variants";
import type { ComponentProps } from "preact";

const button = tv({
  base: ["inline-flex items-center justify-center", "rounded border px-4 py-2"],
  variants: {
    variant: { primary: "bg-blue-800 text-white", secondary: "bg-white text-slate-900" },
  },
  defaultVariants: { variant: "primary" },
});

export interface ButtonProps
  extends Omit<ComponentProps<"button">, "class" | "className">, VariantProps<typeof button> {
  class?: string;
}

export function Button(props: ButtonProps) {
  const { variant, ref, class: className, ...otherProps } = props;
  return <button {...otherProps} ref={ref ?? null} class={button({ variant, class: className })} />;
}
```

## Choose the state owner

- Derive values from current props, state, and Query results during render instead of storing synchronized copies.
- Handle interactions in event handlers instead of effects that watch an interaction flag.
- Keep remote results, pending state, and errors in Query, not a parallel local store.
- Use `useReducer` from `preact/hooks` for complex local state and state-machine transitions.
- Prefer composed parts over additional component mode booleans.

Create QueryClient at module scope or in a lazy `useState` initializer, never during rendering.
Named QueryClient aliases and `use`-prefixed state/reducer aliases are supported.
Native Query read hooks may use explicitly imported, use-prefixed aliases; keep effect/memo/callback hooks canonical and reject namespace imports.

For a state machine, use explicit state and event unions with a pure transition function.
Let the transition decide which events each state accepts.
Keep state shared by component parts in their nearest owning provider, with named actions for those parts.
Keep refs separate from rendered state and avoid a second copy of the machine in a child.
Consult the `react-composition` skill's state-machine topic, adapting its React imports to native Preact APIs.

## External state and browser subscriptions

The requested subscription mechanism for global/external state and browser APIs is `useSyncExternalStore`, not effect-driven state mirroring.
Its subscription returns an unsubscribe function; its snapshot reader returns the current value.
Keep subscription identity stable and snapshots stable when the underlying value has not changed.

The [official guide](https://preactjs.com/guide/v11/hooks/#usesyncexternalstore) documents `useSyncExternalStore` as compat-specific, imported from `preact/compat`.
Preact 11.2.0 exports it through [compat's entry](https://github.com/preactjs/preact/blob/11.2.0/compat/src/index.js), not `preact` or `preact/hooks`.
Its [type declaration](https://github.com/preactjs/preact/blob/11.2.0/compat/src/index.d.ts) accepts `subscribe`, `getSnapshot`, and an optional `getServerSnapshot`.
The SuperAgent authorized this specific public import to implement the person's external-state requirement:

```ts
import { useSyncExternalStore } from "preact/compat";
```

Keep other Preact hooks imported from `preact/hooks`.
Do not add other compat APIs, renderer aliases, private package imports, shim packages, or a hand-written substitute.

## Effects need a lifecycle reason

Avoid `useEffect` when rendering, an event handler, a reducer, or an approved external-store subscription owns the behavior.
Do not move side effects into render, `useMemo`, or a reducer to avoid the hook.
A necessary effect must have a specific external lifecycle purpose, accurate dependencies, and cleanup for owned listeners, timers, or other resources.
Use a named effect function that explains that purpose.
Consult the [Preact effect contract](https://preactjs.com/guide/v11/hooks/#useeffect) rather than applying a blanket effect ban.

## Routing uses preact-iso

Consult the [official v11 preact-iso guide](https://preactjs.com/guide/v11/preact-iso) before changing routes or route-aware prefetching.
Use the actual `Router` and `Route` components with location context, not React Router APIs or a custom matcher.
`useLocation()` exposes `url`, `path`, `query`, and `route(url, replace?)`; `useRoute()` reads matched route information inside a router.
Keep product routes eager and synchronous under the current desktop preparation scope.
Retain `onLoadStart` and `onRouteChange` for needed Query prefetching through the feature's public interface.
`onLoadStart` signals suspension, not every navigation; do not introduce lazy product routes merely to trigger it.
Verify initial entry, synchronous and search-only navigation, and callback behavior through the real route composition.
Preserve the fixed-file URL adapter and its entry, reload, unknown-path, and history tests.
The guide supplies no hash-routing option; desktop browser evidence does not prove packaged C3 or physical Back behavior.

## Refs pass through native components

Preact 11 [forwards refs by default](https://preactjs.com/guide/v11/upgrade-guide/#refs-are-forwarded-by-default).
Accept the caller's `ref` prop and pass it to the intended DOM element, using Preact types such as `ComponentProps<"button">`.
Do not add React-style `forwardRef` wrappers or compat imports for forwarding.
Use `useImperativeHandle` from `preact/hooks` only when the component deliberately exposes a restricted imperative interface instead of its DOM node.
Test the actual referenced element and event target through the native component.
