import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { tv } from "tailwind-variants";
import { Button } from "../../../components/button";
import { favoritesFor } from "../store";

const styles = tv({
  slots: {
    section: ["mt-6 space-y-4"],
    form: ["flex max-w-xl flex-col gap-2"],
    input: [
      "rounded border border-slate-500 px-3 py-2",
      "focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700",
    ],
    list: ["space-y-4"],
    tile: ["space-y-2 rounded border border-slate-300 p-4"],
    controls: ["flex flex-wrap gap-2"],
  },
});
const classes = styles();

interface FocusTarget {
  appId: string;
  action: "remove" | "earlier" | "later";
}

export function Favorites() {
  const store = favoritesFor(window);
  const { favorites, warning } = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [name, setName] = useState("");
  const [appId, setAppId] = useState("");
  const [error, setError] = useState("");
  const section = useRef<HTMLElement>(null);
  const firstInput = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<FocusTarget | "form" | null>(null);
  const focusedControl = useRef<HTMLButtonElement | null>(null);
  const previousFavorites = useRef(favorites);
  useLayoutEffect(
    function restoreEditedFavoriteFocus() {
      let target = pendingFocus.current;
      const previous = previousFavorites.current;
      previousFavorites.current = favorites;
      const focused = focusedControl.current;
      if (
        target === null &&
        focused &&
        !focused.isConnected &&
        document.activeElement === document.body
      ) {
        const index = previous.findIndex((favorite) => favorite.appId === focused.dataset.appId);
        const surviving = new Set(favorites.map((favorite) => favorite.appId));
        const order = [...previous.slice(index + 1), ...previous.slice(0, index).reverse()];
        const next = order.find((favorite) => surviving.has(favorite.appId));
        target = next ? { appId: next.appId, action: "remove" } : "form";
      }
      if (target === null) return;
      pendingFocus.current = null;
      if (target === "form") {
        firstInput.current?.focus();
        return;
      }
      const control = Array.from(
        section.current?.querySelectorAll<HTMLButtonElement>("button[data-action]") ?? [],
      ).find(
        (button) =>
          button.dataset.appId === target.appId && button.dataset.action === target.action,
      );
      control?.focus();
    },
    [favorites],
  );

  function remove(index: number) {
    const favorite = favorites[index];
    if (!favorite) return;
    const next = favorites[index + 1] ?? favorites[index - 1];
    pendingFocus.current = next ? { appId: next.appId, action: "remove" } : "form";
    store.remove(favorite.appId);
  }
  function move(index: number, direction: -1 | 1) {
    const favorite = favorites[index];
    if (!favorite) return;
    const nextIndex = index + direction;
    let action: FocusTarget["action"] = direction === -1 ? "earlier" : "later";
    if (nextIndex === 0) action = "later";
    if (nextIndex === favorites.length - 1) action = "earlier";
    pendingFocus.current = { appId: favorite.appId, action };
    store.move(favorite.appId, direction);
  }
  return (
    <section
      ref={section}
      class={classes.section()}
      aria-labelledby="favorites-heading"
      onFocusCapture={() => {
        focusedControl.current =
          section.current?.querySelector<HTMLButtonElement>("button:focus") ?? null;
      }}
    >
      <h2 id="favorites-heading">Favorites</h2>
      <p>
        Launch is unavailable on desktop. Installation is not checked. App IDs are your
        configuration, not verified installed apps.
      </p>
      {warning && <output>{warning}</output>}
      {favorites.length === 0 && (
        <p>No favorites yet. Configure a display name and app ID below.</p>
      )}
      <form
        class={classes.form()}
        aria-describedby={error ? "favorite-error" : undefined}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          const problem = store.add({ name, appId });
          setError(problem);
          if (problem) return;
          setName("");
          setAppId("");
        }}
      >
        <label htmlFor="favorite-name">Display name</label>
        <input
          data-nav-id="favorite-name"
          data-nav-row="favorite-name"
          data-nav-fallback="content"
          ref={firstInput}
          class={classes.input()}
          id="favorite-name"
          maxLength={80}
          value={name}
          onInput={(event) => setName(event.currentTarget.value)}
        />
        <label htmlFor="favorite-app-id">App ID</label>
        <input
          data-nav-id="favorite-app-id"
          data-nav-row="favorite-app-id"
          class={classes.input()}
          id="favorite-app-id"
          maxLength={256}
          value={appId}
          onInput={(event) => setAppId(event.currentTarget.value)}
        />
        {error && (
          <p id="favorite-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" data-nav-id="favorite-add" data-nav-row="favorite-add">
          Add favorite
        </Button>
      </form>
      <ol class={classes.list()}>
        {favorites.map((favorite, index) => (
          <li class={classes.tile()} key={favorite.appId}>
            <h3>{favorite.name}</h3>
            <p>{favorite.appId}</p>
            <div class={classes.controls()}>
              <Button
                disabled
                aria-label={`Launch ${favorite.name} (unavailable)`}
                data-nav-id={JSON.stringify([favorite.appId, "launch"])}
                data-nav-row={JSON.stringify(["favorite", favorite.appId])}
                data-nav-item={favorite.appId}
                data-nav-action="launch"
              >
                Launch unavailable
              </Button>
              <Button
                variant="secondary"
                data-app-id={favorite.appId}
                data-action="earlier"
                data-nav-id={JSON.stringify([favorite.appId, "earlier"])}
                data-nav-row={JSON.stringify(["favorite", favorite.appId])}
                data-nav-item={favorite.appId}
                data-nav-action="earlier"
                disabled={index === 0}
                aria-label={`Move ${favorite.name} earlier`}
                onClick={() => move(index, -1)}
              >
                Move earlier
              </Button>
              <Button
                variant="secondary"
                data-app-id={favorite.appId}
                data-action="later"
                data-nav-id={JSON.stringify([favorite.appId, "later"])}
                data-nav-row={JSON.stringify(["favorite", favorite.appId])}
                data-nav-item={favorite.appId}
                data-nav-action="later"
                disabled={index === favorites.length - 1}
                aria-label={`Move ${favorite.name} later`}
                onClick={() => move(index, 1)}
              >
                Move later
              </Button>
              <Button
                variant="secondary"
                data-app-id={favorite.appId}
                data-action="remove"
                data-nav-id={JSON.stringify([favorite.appId, "remove"])}
                data-nav-row={JSON.stringify(["favorite", favorite.appId])}
                data-nav-item={favorite.appId}
                data-nav-action="remove"
                aria-label={`Remove ${favorite.name}`}
                onClick={() => remove(index)}
              >
                Remove
              </Button>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
