import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { tv } from "tailwind-variants";
import { Button } from "../../../components/button";
import { favoritesFor } from "../store";
import { Card } from "../../../components/card";
import { Field, Form, Input } from "../../../components/form";
import { Section } from "../../../components/section";
import { Text } from "../../../components/typography";
import { demoApps } from "../demo";

const styles = tv({
  slots: {
    list: ["space-y-4"],
    tile: ["space-y-4"],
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
    <Section
      ref={section}
      title="Favorites"
      headingId="favorites-heading"
      onFocusCapture={() => {
        focusedControl.current =
          section.current?.querySelector<HTMLButtonElement>("button:focus") ?? null;
      }}
    >
      <Text as="p" tone="muted">
        Launch is unavailable on desktop. Installation is not checked. App IDs are your
        configuration, not verified installed apps.
      </Text>
      {warning && <output>{warning}</output>}
      {favorites.length === 0 && (
        <>
          <Text as="p">No favorites yet. Try demo apps or add your own shortcut.</Text>
          <Button
            variant="secondary"
            data-nav-id="demo-favorites"
            data-nav-row="demo-favorites"
            onClick={() => {
              for (const app of demoApps) {
                store.add({ name: app.name, appId: app.appId });
              }
              firstInput.current?.focus();
            }}
          >
            Use demo favorites
          </Button>
        </>
      )}
      <Form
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
        <Field htmlFor="favorite-name" label="Display name">
          <Input
            data-nav-id="favorite-name"
            data-nav-row="favorite-name"
            data-nav-fallback="content"
            ref={firstInput}
            id="favorite-name"
            maxLength={80}
            value={name}
            onInput={(event) => setName(event.currentTarget.value)}
          />
        </Field>
        <Field
          htmlFor="favorite-app-id"
          label="App ID"
          hint="A local shortcut ID, not a check of installed TV apps."
        >
          <Input
            data-nav-id="favorite-app-id"
            data-nav-row="favorite-app-id"
            id="favorite-app-id"
            aria-describedby="favorite-app-id-hint"
            maxLength={256}
            value={appId}
            onInput={(event) => setAppId(event.currentTarget.value)}
          />
        </Field>
        {error && (
          <p id="favorite-error" role="alert">
            {error}
          </p>
        )}
        <Button type="submit" data-nav-id="favorite-add" data-nav-row="favorite-add">
          Add favorite
        </Button>
      </Form>
      <ol class={classes.list()}>
        {favorites.map((favorite, index) => (
          <li key={favorite.appId}>
            <Card class={classes.tile()}>
              <Text as="h3" size="heading">
                {favorite.name}
              </Text>
              <Text as="p" size="caption" tone="muted">
                {favorite.appId}
              </Text>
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
            </Card>
          </li>
        ))}
      </ol>
    </Section>
  );
}
