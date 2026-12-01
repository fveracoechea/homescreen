# React state, components, and routes

The TV uses React 19. See [ADR-0009](../adr/0009-use-react-and-eager-tanstack-router-on-the-tv.md) for the renderer, routing, and packaging decisions.

## Component style

- Declare named components with one typed `props` parameter. Destructure it in the first body statement. Components without props can omit the parameter.
- Use interfaces for object shapes. If a props type extends a union or conditional type, use an intersection with an interface for the extra fields.
- Keep class strings and complete template lines within 80 characters. Use module-level `tv()` recipes for long or conditional styles. Accept caller overrides through `className` and pass them to the recipe as `class`.
- Accept `ref` as a prop and pass it to the intended DOM element. Use `ComponentProps<"button">` or the appropriate element type. Test the element and event target that the caller receives.

## Choose the state owner

- Derive values during rendering. Handle interactions in event handlers.
- Keep remote data, pending states, and errors in Query. Create the Query client at module scope or in a lazy `useState` initializer.
- Use `useReducer` for complex local transitions. Keep shared state in the nearest owning component or provider. Prefer composed parts over mode flags.
- Use named `Suspense` to contain suspension within a remote-data section. Keep the launcher outside remote loading and failure boundaries.

## Subscriptions and effects

Use `useSyncExternalStore` for external subscriptions. Keep `subscribe` and unchanged snapshots stable. Return an unsubscribe function.

Use an effect only for an external lifecycle the component owns. Use a named function, list its dependencies, and clean up listeners and timers. Do not mirror derived state with an effect.

## Routing

Place eager routes in the route directory. The Vite Router plugin generates the route tree; do not edit or lint it. Validate URL input at the route, keep page data in Query, and keep remote reads out of the launcher.

Logical locations travel in the fixed entry document's `route` parameter. Keep native open, reload, Back, and Forward working. Use memory history when a test does not need the physical URL. Use the file history and packaged browser checks when it does.
