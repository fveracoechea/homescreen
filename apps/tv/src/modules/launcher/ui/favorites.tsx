import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { useSyncExternalStore } from "preact/compat";
import { AppWindowIcon, ArrowDownIcon, ArrowUpIcon, PinIcon, XIcon } from "lucide-preact";
import { tv } from "tailwind-variants";
import { Button } from "../../../components/button/button";
import { Card } from "../../../components/card/card";
import { Field, Input } from "../../../components/form/form";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import { favoritesFor } from "../store";
import { Inventory, type InventoryState, type LauncherRuntime } from "../inventory";
import type { Favorite } from "../policy";
import { adapterFor, type TvAdapter } from "../adapter";
import { catalogByTarget } from "../catalog";
import { Checks, useAppCheck, installationLabel, scopeFor } from "../checks";
import { Targets } from "./targets";
import { CustomEditor } from "./custom-editor";
import { DeleteConfirmation } from "./delete-confirmation";

const styles = tv({
  slots: {
    columns: "grid items-start gap-8 lg:grid-cols-2",
    column: "min-w-0 space-y-4",
    search: "flex max-w-2xl items-center gap-3",
    searchField: "min-w-0 flex-1",
    list: "space-y-4",
    row: "flex flex-wrap items-center gap-4 p-4",
    identity: "flex min-w-[10rem] flex-1 items-center gap-4",
    name: "min-w-0 break-words",
    icon: [
      "flex h-14 w-14 shrink-0 items-center justify-center",
      "rounded-[var(--radius-card)] bg-[var(--color-ink)]",
    ],
    controls: "flex flex-wrap gap-2",
    iconButton: "px-4",
    notice: "min-h-[1.5em] text-[length:var(--type-caption)]",
  },
});
const classes = styles();

interface FocusTarget {
  appId: string;
  action: "pin" | "remove" | "earlier" | "later" | "edit" | "delete";
}

interface PickerProps {
  inventory: InventoryState;
  adapter?: TvAdapter;
}

function focusControl(input: {
  root: HTMLElement | null;
  target: FocusTarget | "search" | "add-custom";
  search: HTMLInputElement | null;
}) {
  const { root, target, search } = input;
  const control =
    typeof target === "string"
      ? target === "add-custom"
        ? root?.querySelector<HTMLButtonElement>('[data-nav-id="add-custom-app"]')
        : null
      : [...(root?.querySelectorAll<HTMLButtonElement>("button[data-action]") ?? [])].find(
          (button) =>
            button.dataset.appId === target.appId &&
            button.dataset.action === target.action &&
            !button.disabled,
        );
  (control ?? search)?.focus();
}

interface AppIdentityProps {
  app: Favorite;
  status: string;
  adapter?: TvAdapter | undefined;
}

function CheckedStatus(props: { app: Favorite; adapter: TvAdapter }) {
  const { app, adapter } = props;
  const check = useAppCheck(adapter, app);
  return <>{installationLabel({ adapter, check })}</>;
}

function AppIdentity(props: AppIdentityProps) {
  const { app, status, adapter } = props;
  return (
    <div class={classes.identity()}>
      <span class={classes.icon()} aria-hidden="true">
        <AppWindowIcon size={28} />
      </span>
      <div class={classes.name()}>
        <Text as="h3" size="body">
          {app.name}
        </Text>
        <Text as="p" size="caption" tone="muted">
          {status}
          {adapter && <CheckedStatus app={app} adapter={adapter} />}
        </Text>
      </div>
    </div>
  );
}

interface PinnedAppProps {
  app: Favorite;
  index: number;
  total: number;
  status: string;
  adapter?: TvAdapter | undefined;
  move(this: void, input: { appId: string; direction: -1 | 1 }): void;
  unpin(this: void, appId: string): void;
}

function PinnedApp(props: PinnedAppProps) {
  const { app, index, total, status, adapter, move, unpin } = props;
  const navigation = {
    "data-app-id": app.appId,
    "data-nav-row": `picker-row-${index}`,
    "data-nav-item": app.appId,
    "data-nav-group": "pinned-apps",
  };
  return (
    <li>
      <Card class={classes.row()}>
        <AppIdentity app={app} status={`${index + 1}. ${status}`} adapter={adapter} />
        <div class={classes.controls()}>
          <Button
            {...navigation}
            variant="secondary"
            class={classes.iconButton()}
            data-action="earlier"
            data-nav-id={JSON.stringify([app.appId, "earlier"])}
            data-nav-action="earlier"
            disabled={index === 0}
            aria-label={`Move ${app.name} earlier`}
            onClick={() => move({ appId: app.appId, direction: -1 })}
          >
            <ArrowUpIcon aria-hidden="true" size={24} />
          </Button>
          <Button
            {...navigation}
            variant="secondary"
            class={classes.iconButton()}
            data-action="later"
            data-nav-id={JSON.stringify([app.appId, "later"])}
            data-nav-action="later"
            disabled={index === total - 1}
            aria-label={`Move ${app.name} later`}
            onClick={() => move({ appId: app.appId, direction: 1 })}
          >
            <ArrowDownIcon aria-hidden="true" size={24} />
          </Button>
          <Button
            {...navigation}
            variant="secondary"
            data-action="remove"
            data-nav-id={JSON.stringify([app.appId, "remove"])}
            data-nav-action="remove"
            aria-label={`Unpin ${app.name}`}
            onClick={() => unpin(app.appId)}
          >
            <XIcon aria-hidden="true" size={24} />
            Unpin
          </Button>
        </div>
        {adapter && <Targets app={app} adapter={adapter} />}
      </Card>
    </li>
  );
}

interface FavoritesProps extends Partial<LauncherRuntime> {
  adapter?: TvAdapter;
}

type CustomAction = { kind: "edit"; app: Favorite | null } | { kind: "delete"; app: Favorite };

interface CustomManagementProps {
  editor: CustomAction | null;
  customApps: readonly Favorite[];
  adapter: TvAdapter;
  open(this: void, action: CustomAction): void;
  completeEdit(this: void, appId?: string): void;
  completeDelete(this: void, confirmed: boolean): void;
}

function CustomManagement(props: CustomManagementProps) {
  const { editor, customApps, adapter, open, completeEdit, completeDelete } = props;
  return (
    <>
      <Button
        variant="secondary"
        data-nav-id="add-custom-app"
        data-nav-row="custom-apps"
        disabled={editor !== null}
        onClick={() => open({ kind: "edit", app: null })}
      >
        Add custom app
      </Button>
      {editor?.kind === "edit" && (
        <CustomEditor
          key={editor.app?.appId ?? "new-custom-app"}
          app={editor.app}
          adapter={adapter}
          complete={completeEdit}
        />
      )}
      {editor?.kind === "delete" && (
        <DeleteConfirmation app={editor.app} complete={completeDelete} />
      )}
      {customApps.length > 0 && (
        <section aria-label="Custom apps" class={classes.column()}>
          <Text as="h2" size="heading">
            Custom apps
          </Text>
          <ul class={classes.list()}>
            {customApps.map((app) => (
              <li key={app.appId}>
                <Card class={classes.row()}>
                  <AppIdentity app={app} status={app.appId} />
                  <div class={classes.controls()}>
                    <Button
                      variant="secondary"
                      data-app-id={app.appId}
                      data-action="edit"
                      data-nav-id={JSON.stringify([app.appId, "edit"])}
                      data-nav-row={`custom-${app.appId}`}
                      aria-label={`Edit ${app.name}`}
                      disabled={editor !== null}
                      onClick={() => open({ kind: "edit", app })}
                    >
                      Edit
                    </Button>
                    <Button
                      variant="secondary"
                      data-app-id={app.appId}
                      data-action="delete"
                      data-nav-id={JSON.stringify([app.appId, "delete"])}
                      data-nav-row={`custom-${app.appId}`}
                      aria-label={`Delete ${app.name}`}
                      disabled={editor !== null}
                      onClick={() => open({ kind: "delete", app })}
                    >
                      Delete
                    </Button>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

export function Favorites(props: FavoritesProps) {
  const { mode = "auto", adapter = adapterFor({ host: window, mode }) } = props;
  return (
    <Checks key={scopeFor(adapter)} adapter={adapter}>
      <Picker
        inventory={adapter.kind === "demo" ? Inventory.preview : Inventory.catalog}
        adapter={adapter}
      />
    </Checks>
  );
}

function availableStatus(input: { custom: boolean; inventory: InventoryState }) {
  const { custom, inventory } = input;
  if (custom) return "Custom app. Installation not checked.";
  return inventory.availability === "preview"
    ? "Preview app. Simulated installation."
    : "In the TV app list";
}

function pinnedStatus(input: { inventory: InventoryState; listed: boolean }) {
  const { inventory, listed } = input;
  if (inventory.availability === "available")
    return listed ? "In the TV app list" : "Not in the latest TV app list";
  if (inventory.availability === "preview" && listed) return "Preview app. Simulated installation.";
  return "Saved shortcut. Installation not checked.";
}

/** Inventory never reconciles or renames the user's saved shortcuts. */
export function Picker(props: PickerProps) {
  const { inventory, adapter } = props;
  const store = favoritesFor(window);
  const { favorites, customApps, warning } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  const [editor, setEditor] = useState<CustomAction | null>(null);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const section = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<FocusTarget | "search" | "add-custom" | null>(null);
  const focusedControl = useRef<HTMLButtonElement | null>(null);
  const previousFavorites = useRef(favorites);
  const pickerInventory: InventoryState = {
    availability: inventory.availability === "preview" ? "preview" : "available",
    apps: [...("apps" in inventory ? inventory.apps : []), ...customApps],
  };
  const available = Inventory.available({ inventory: pickerInventory, favorites, search });
  const customIds = new Set(customApps.map((app) => app.appId));
  const inventoryIds = new Set("apps" in inventory ? inventory.apps.map((app) => app.appId) : []);

  useLayoutEffect(function restorePickerFocus() {
    let target = pendingFocus.current;
    const previous = previousFavorites.current;
    previousFavorites.current = favorites;
    const focused = focusedControl.current;
    if (
      target === null &&
      focused &&
      (!focused.isConnected || focused.disabled) &&
      (document.activeElement === document.body || document.activeElement === focused)
    ) {
      const index = previous.findIndex((app) => app.appId === focused.dataset.appId);
      const surviving = new Set(favorites.map((app) => app.appId));
      const order = [...previous.slice(index + 1), ...previous.slice(0, index).reverse()];
      const next =
        favorites.find((app) => app.appId === focused.dataset.appId) ??
        order.find((app) => surviving.has(app.appId));
      target = next ? { appId: next.appId, action: "remove" } : "search";
    }
    if (target === null) return;
    pendingFocus.current = null;
    focusControl({ root: section.current, target, search: searchInput.current });
  });

  function pin(app: Favorite) {
    const problem = store.add(app);
    setError(problem);
    if (problem) return;
    const index = available.findIndex((item) => item.appId === app.appId);
    const next = available[index + 1] ?? available[index - 1];
    pendingFocus.current = next
      ? { appId: next.appId, action: "pin" }
      : { appId: app.appId, action: "remove" };
    setNotice(`${app.name} pinned.`);
  }

  function unpin(appId: string) {
    const index = favorites.findIndex((app) => app.appId === appId);
    const app = favorites[index];
    if (!app) return;
    const next = favorites[index + 1] ?? favorites[index - 1];
    store.remove(appId);
    const visible = Inventory.available({
      inventory: pickerInventory,
      favorites: store.getSnapshot().favorites,
      search,
    }).some((item) => item.appId === appId);
    pendingFocus.current = next
      ? { appId: next.appId, action: "remove" }
      : visible
        ? { appId, action: "pin" }
        : "search";
    setError("");
    setNotice(`${app.name} unpinned.`);
  }

  function move(input: { appId: string; direction: -1 | 1 }) {
    const { appId, direction } = input;
    const index = favorites.findIndex((app) => app.appId === appId);
    const app = favorites[index];
    const nextIndex = index + direction;
    if (!app || nextIndex < 0 || nextIndex >= favorites.length) return;
    const action =
      nextIndex === 0
        ? "later"
        : nextIndex === favorites.length - 1
          ? "earlier"
          : direction === -1
            ? "earlier"
            : "later";
    pendingFocus.current = { appId, action };
    store.move(appId, direction);
    setNotice(`${app.name} moved to position ${nextIndex + 1}.`);
  }

  function browse() {
    section.current
      ?.querySelector<HTMLButtonElement>(
        'button[data-action="pin"]:not(:disabled), button[data-action="remove"]',
      )
      ?.focus();
  }

  function completeEdit(appId?: string) {
    if (editor?.kind !== "edit") return;
    pendingFocus.current = appId
      ? {
          appId,
          action: store.getSnapshot().favorites.some((app) => app.appId === appId)
            ? "remove"
            : "pin",
        }
      : editor.app
        ? { appId: editor.app.appId, action: "edit" }
        : "add-custom";
    setEditor(null);
    setNotice(appId ? "Custom app saved." : "Custom edit cancelled.");
  }

  function completeDelete(confirmed: boolean) {
    if (editor?.kind !== "delete") return;
    if (confirmed) store.deleteCustom(editor.app.appId);
    pendingFocus.current = confirmed ? "add-custom" : { appId: editor.app.appId, action: "delete" };
    setEditor(null);
    setNotice(confirmed ? "Custom app and its favorite deleted." : "Custom app kept.");
  }

  return (
    <Section
      ref={section}
      title="Pinned apps"
      headingId="favorites-heading"
      onFocusCapture={() => {
        focusedControl.current =
          section.current?.querySelector<HTMLButtonElement>("button:focus") ?? null;
      }}
    >
      <Text as="p" size="caption" tone="muted">
        {Inventory.note(inventory)}
      </Text>
      <Text as="p" size="caption" tone="muted">
        Pin apps, then use the move buttons to set your Home order. No apps are launched here.
      </Text>
      {warning && <output>{warning}</output>}
      {error && <p role="alert">{error}</p>}
      <CustomManagement
        editor={editor}
        customApps={customApps}
        adapter={adapter ?? adapterFor({ host: window, mode: "auto" })}
        open={setEditor}
        completeEdit={completeEdit}
        completeDelete={completeDelete}
      />
      <div class={classes.search()}>
        <div class={classes.searchField()}>
          <Field
            htmlFor="app-search"
            label="Search available apps"
            hint="Name A-Z. Press OK or Enter to browse results."
          >
            <Input
              ref={searchInput}
              id="app-search"
              data-nav-id="app-search"
              data-nav-row="app-search"
              data-nav-fallback="content"
              aria-describedby="app-search-hint"
              maxLength={80}
              value={search}
              onInput={(event) => setSearch(event.currentTarget.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.isComposing) {
                  event.preventDefault();
                  browse();
                }
              }}
            />
          </Field>
        </div>
        <Button
          variant="secondary"
          aria-label="Clear search"
          data-nav-id="clear-app-search"
          data-nav-row="app-search"
          disabled={search === ""}
          onClick={() => {
            setSearch("");
            searchInput.current?.focus();
          }}
        >
          Clear
        </Button>
      </div>
      <div class={classes.columns()}>
        <section class={classes.column()} aria-labelledby="available-heading">
          <Text as="h2" size="heading" id="available-heading">
            Available apps ({available.length})
          </Text>
          <Text as="p" size="caption" tone="muted">
            Name A-Z. Pinned apps are excluded.
          </Text>
          <ul class={classes.list()} aria-label="Available apps">
            {available.map((app, index) => (
              <li key={app.appId}>
                <Card class={classes.row()}>
                  <AppIdentity
                    app={app}
                    adapter={adapter}
                    status={
                      adapter
                        ? ""
                        : availableStatus({ custom: customIds.has(app.appId), inventory })
                    }
                  />
                  <Button
                    variant="secondary"
                    data-app-id={app.appId}
                    data-action="pin"
                    data-nav-id={JSON.stringify([app.appId, "pin"])}
                    data-nav-row={`picker-row-${index}`}
                    data-nav-action="pin"
                    data-nav-group="available-apps"
                    aria-label={`Pin ${app.name}`}
                    onClick={() => pin(app)}
                  >
                    <PinIcon aria-hidden="true" size={24} />
                    Pin
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
          {available.length === 0 && (
            <Text as="p" tone="muted">
              {search.trim()
                ? "No apps match your search."
                : "apps" in inventory
                  ? "No unpinned apps in this list."
                  : "Available apps will appear when a TV app list can be read."}
            </Text>
          )}
        </section>
        <section class={classes.column()} aria-labelledby="pinned-heading">
          <Text as="h2" size="heading" id="pinned-heading">
            Pinned apps ({favorites.length}/32)
          </Text>
          <Text as="p" size="caption" tone="muted">
            Your Home order. Changes save automatically on this device.
          </Text>
          <ol class={classes.list()} aria-label="Pinned apps">
            {favorites.map((app, index) => (
              <PinnedApp
                key={catalogByTarget.get(app.appId)?.appId ?? app.appId}
                app={app}
                index={index}
                total={favorites.length}
                status={
                  adapter ? "" : pinnedStatus({ inventory, listed: inventoryIds.has(app.appId) })
                }
                adapter={adapter}
                move={move}
                unpin={unpin}
              />
            ))}
          </ol>
          {favorites.length === 0 && (
            <Text as="p" tone="muted">
              No pinned apps yet. Pin an available app to add it to Home.
            </Text>
          )}
        </section>
      </div>
      <output class={classes.notice()}>{notice}</output>
    </Section>
  );
}
