import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDownIcon, ArrowUpIcon, PinIcon, XIcon } from "lucide-react";
import { tv } from "tailwind-variants";
import { Result } from "effect";
import { Button } from "../../../components/button/button";
import { Card } from "../../../components/card/card";
import { Field, Input } from "../../../components/form/form";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import { PinnedApps, type CatalogApp, type InventoryState } from "../pinned-apps/main";
import type { Favorite } from "../schemas";
import { tvHost } from "../../../runtime";
import type { TvAdapter } from "../query-options/main";
import { AppLogo } from "./app-logo";
import { editFailureMessage, preferenceWarnings } from "./edit-feedback";

const styles = tv({
  slots: {
    column: "min-w-0 space-y-4",
    search: "flex max-w-2xl items-center gap-3",
    searchField: "min-w-0 flex-1",
    list: "max-w-[54rem] space-y-4",
    row: "flex flex-wrap items-center gap-4 p-4",
    identity: "flex min-w-[10rem] flex-1 items-center gap-4",
    name: "min-w-0 flex-1 break-words",
    icon: [
      "flex h-14 w-14 shrink-0 items-center justify-center",
      "rounded-[var(--radius-card)] bg-[var(--color-ink)] p-2",
    ],
    controls: "flex flex-wrap gap-2",
    iconButton: "px-4",
    notice: "min-h-[1.5em] text-[length:var(--type-caption)]",
  },
});
const classes = styles();

interface FocusTarget {
  appId: string;
  action: "pin" | "remove" | "earlier" | "later" | "visibility";
}

interface PickerProps {
  inventory: InventoryState;
  adapter?: TvAdapter;
}

interface FocusControlInput {
  root: HTMLElement | null;
  target: FocusTarget | "add-apps";
  search: HTMLInputElement | null;
}

interface MoveInput {
  appId: string;
  direction: -1 | 1;
}

function focusControl(input: FocusControlInput) {
  const { root, target, search } = input;
  const control =
    typeof target === "string"
      ? root?.querySelector<HTMLButtonElement>("#add-apps")
      : [...(root?.querySelectorAll<HTMLButtonElement>("button[data-action]") ?? [])].find(
          (button) =>
            button.dataset.appId === target.appId &&
            button.dataset.action === target.action &&
            !button.disabled,
        );
  (control ?? search ?? root?.querySelector<HTMLButtonElement>("#add-apps"))?.focus();
}

interface AppIdentityProps {
  app: CatalogApp;
  subtitle?: string;
}

interface VisibilityButtonProps {
  app: Favorite;
  hidden: boolean;
  row: string;
  group: string;
  setHidden(this: void, app: Favorite, hidden: boolean): void;
}

function VisibilityButton(props: VisibilityButtonProps) {
  const { app, hidden, row, group, setHidden } = props;
  if (!PinnedApps.visibility.canHide(app.appId)) return null;
  const action = hidden ? "Show" : "Hide";
  return (
    <Button
      variant="secondary"
      data-app-id={app.appId}
      data-action="visibility"
      data-nav-id={JSON.stringify([app.appId, "visibility"])}
      data-nav-row={row}
      data-nav-item={app.appId}
      data-nav-group={group}
      data-nav-action="visibility"
      aria-label={`${action} ${app.name}`}
      onClick={() => setHidden(app, !hidden)}
    >
      {action}
    </Button>
  );
}

function AppIdentity(props: AppIdentityProps) {
  const { app, subtitle } = props;
  return (
    <div className={classes.identity()}>
      <span className={classes.icon()} aria-hidden="true">
        <AppLogo
          appId={app.appId}
          fallback={app.name.slice(0, 1).toLocaleUpperCase()}
          native={app.classification ? app : undefined}
        />
      </span>
      <div className={classes.name()}>
        <Text as="h3" size="body">
          {app.name}
        </Text>
        {subtitle && (
          <Text as="p" size="caption" tone="muted">
            {subtitle}
          </Text>
        )}
      </div>
    </div>
  );
}

interface PinnedAppProps {
  app: Favorite;
  index: number;
  total: number;
  metadata: CatalogApp | undefined;
  missing: boolean;
  hidden: boolean;
  setHidden(this: void, app: Favorite, hidden: boolean): void;
  move(this: void, input: { appId: string; direction: -1 | 1 }): void;
  unpin(this: void, appId: string): void;
}

function PinnedApp(props: PinnedAppProps) {
  const { app, index, total, metadata, missing, hidden, setHidden, move, unpin } = props;
  const subtitle = missing ? "Not installed" : hidden ? "Hidden from Launcher" : undefined;
  const navigation = {
    "data-app-id": app.appId,
    "data-nav-row": `pinned-row-${index}`,
    "data-nav-item": app.appId,
    "data-nav-group": "pinned-apps",
  };
  return (
    <li>
      <Card className={classes.row()}>
        <AppIdentity
          app={metadata ? { ...metadata, name: app.name } : app}
          {...(subtitle ? { subtitle } : {})}
        />
        <div className={classes.controls()}>
          <Button
            {...navigation}
            variant="secondary"
            className={classes.iconButton()}
            data-action="earlier"
            data-nav-id={JSON.stringify([app.appId, "earlier"])}
            data-nav-action="earlier"
            disabled={index === 0}
            aria-label={`Move ${app.name} earlier`}
            onClick={() => move({ appId: app.appId, direction: -1 })}
          >
            <ArrowUpIcon aria-hidden="true" className="size-6" />
          </Button>
          <Button
            {...navigation}
            variant="secondary"
            className={classes.iconButton()}
            data-action="later"
            data-nav-id={JSON.stringify([app.appId, "later"])}
            data-nav-action="later"
            disabled={index === total - 1}
            aria-label={`Move ${app.name} later`}
            onClick={() => move({ appId: app.appId, direction: 1 })}
          >
            <ArrowDownIcon aria-hidden="true" className="size-6" />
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
            <XIcon aria-hidden="true" className="size-6" />
            Unpin
          </Button>
          <VisibilityButton
            app={app}
            hidden={hidden}
            row={navigation["data-nav-row"]}
            group={navigation["data-nav-group"]}
            setHidden={setHidden}
          />
        </div>
      </Card>
    </li>
  );
}

interface CatalogRowsProps {
  apps: readonly CatalogApp[];
  hidden?: true;
  pin(this: void, app: Favorite): void;
  setHidden(this: void, app: Favorite, hidden: boolean): void;
}

function CatalogRows(props: CatalogRowsProps) {
  const { apps, hidden, pin, setHidden } = props;
  const label = hidden ? "Hidden apps" : "Available apps";
  const group = hidden ? "hidden-apps" : "available-apps";
  return (
    <ul className={classes.list()} aria-label={label}>
      {apps.map((app, index) => {
        const row = `${group}-row-${index}`;
        return (
          <li key={app.appId}>
            <Card className={classes.row()}>
              <AppIdentity
                app={app}
                {...(app.classification === "unknown"
                  ? { subtitle: "Installation classification unknown" }
                  : {})}
              />
              <div className={classes.controls()}>
                {!hidden && (
                  <Button
                    variant="secondary"
                    data-app-id={app.appId}
                    data-action="pin"
                    data-nav-id={JSON.stringify([app.appId, "pin"])}
                    data-nav-row={row}
                    data-nav-action="pin"
                    data-nav-group={group}
                    aria-label={`Pin ${app.name}`}
                    onClick={() => pin(app)}
                  >
                    <PinIcon aria-hidden="true" className="size-6" />
                    Pin
                  </Button>
                )}
                <VisibilityButton
                  app={app}
                  hidden={hidden === true}
                  row={row}
                  group={group}
                  setHidden={setHidden}
                />
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

interface FavoritesProps {
  adapter?: TvAdapter;
}

export function Favorites(props: FavoritesProps) {
  const { adapter = tvHost } = props;
  const inventory = PinnedApps.useInventory(adapter);
  return <Picker inventory={inventory} adapter={adapter} />;
}

export function Picker(props: PickerProps) {
  const { inventory, adapter = tvHost } = props;
  const store = PinnedApps.favoritesFor(window, adapter.kind === "demo");
  const { favorites, visibility, warning } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const section = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<FocusTarget | "add-apps" | null>(null);
  const focusedControl = useRef<HTMLButtonElement | null>(null);
  const previousFavorites = useRef(favorites);
  const discovered = "apps" in inventory ? inventory.apps : [];
  const byId = new Map(discovered.map((app) => [app.appId, app]));
  const isHidden = PinnedApps.visibility.hiddenBy(visibility);
  const unpinned = PinnedApps.inventory.available({ inventory, favorites, search: "" });
  const available = unpinned.filter((app) => !isHidden(app.appId));
  const term = search.trim().toLocaleLowerCase();
  const matches = available.filter((app) => app.name.toLocaleLowerCase().includes(term));
  const hidden = unpinned.filter(
    (app) => isHidden(app.appId) && app.name.toLocaleLowerCase().includes(term),
  );
  const canBrowse = PinnedApps.inventory.canBrowse(inventory);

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
      target = next ? { appId: next.appId, action: "remove" } : "add-apps";
    }
    if (target === null) return;
    pendingFocus.current = null;
    focusControl({ root: section.current, target, search: searchInput.current });
  });

  function pin(app: Favorite) {
    const current = store.getSnapshot();
    const candidate = PinnedApps.inventory
      .available({
        inventory: PinnedApps.inventoryFor(adapter).getSnapshot(),
        favorites: current.favorites,
        search: "",
      })
      .find((item) => item.appId === app.appId);
    if (!candidate || PinnedApps.visibility.hiddenBy(current.visibility)(app.appId)) {
      setError("This app is no longer available to pin.");
      setNotice("");
      return;
    }
    const result = store.add({ appId: candidate.appId, name: candidate.name });
    if (Result.isFailure(result)) {
      setError(editFailureMessage(result.failure));
      return;
    }
    setError("");
    const index = matches.findIndex((item) => item.appId === app.appId);
    const next = matches[index + 1] ?? matches[index - 1];
    pendingFocus.current = next
      ? { appId: next.appId, action: "pin" }
      : { appId: app.appId, action: "remove" };
    setNotice(`${candidate.name} pinned.`);
  }

  function unpin(appId: string) {
    const index = favorites.findIndex((app) => app.appId === appId);
    const app = favorites[index];
    if (!app) return;
    const next = favorites[index + 1] ?? favorites[index - 1];
    const result = store.remove(appId);
    const visible = PinnedApps.inventory
      .available({
        inventory,
        favorites: store.getSnapshot().favorites,
        search,
      })
      .some((item) => item.appId === appId && !isHidden(item.appId));
    pendingFocus.current = next
      ? { appId: next.appId, action: "remove" }
      : adding && visible
        ? { appId, action: "pin" }
        : "add-apps";
    if (Result.isFailure(result)) {
      setError(editFailureMessage(result.failure));
      setNotice("");
      return;
    }
    setError("");
    setNotice(`${app.name} unpinned.`);
  }

  function move(input: MoveInput) {
    const { appId, direction } = input;
    const result = store.move(appId, direction);
    if (Result.isFailure(result)) {
      setError(editFailureMessage(result.failure));
      setNotice("");
      return;
    }
    const { favorite, position, total } = result.success;
    const action =
      position === 1
        ? "later"
        : position === total
          ? "earlier"
          : direction === -1
            ? "earlier"
            : "later";
    pendingFocus.current = { appId, action };
    setError("");
    setNotice(`${favorite.name} moved to position ${position}.`);
  }

  function setHidden(app: Favorite, hide: boolean) {
    const result = store.setVisibility({ appId: app.appId, hidden: hide });
    if (Result.isFailure(result)) {
      setError(editFailureMessage(result.failure));
      setNotice("");
      return;
    }
    setError("");
    pendingFocus.current = { appId: app.appId, action: "visibility" };
    setNotice(`${app.name} ${hide ? "hidden from" : "shown in"} Launcher.`);
  }

  function browse() {
    section.current
      ?.querySelector<HTMLButtonElement>(
        'button[data-action="pin"]:not(:disabled), button[data-action="remove"]',
      )
      ?.focus();
  }

  return (
    <Section
      ref={section}
      title="Pinned apps"
      headingId="favorites-heading"
      actions={
        <Button
          id="add-apps"
          variant="secondary"
          data-nav-id="add-apps"
          data-nav-row="add-apps"
          data-nav-fallback="content"
          aria-expanded={adding}
          aria-controls="app-picker"
          onClick={() => setAdding(!adding)}
        >
          {adding ? "Close app picker" : "Add apps"}
        </Button>
      }
      onFocusCapture={() => {
        focusedControl.current =
          section.current?.querySelector<HTMLButtonElement>("button:focus") ?? null;
      }}
    >
      {warning && <output>{preferenceWarnings[warning]}</output>}
      {error && <p role="alert">{error}</p>}
      <div id="app-picker" hidden={!adding}>
        {adding && (
          <div className={classes.column()}>
            <output className="block">
              <Text as="span" size="caption" tone="muted">
                {PinnedApps.inventory.note(inventory)}
              </Text>
            </output>
            {canBrowse && (
              <div className={classes.search()}>
                <div className={classes.searchField()}>
                  <Field htmlFor="app-search" label="Search available apps">
                    <Input
                      ref={searchInput}
                      id="app-search"
                      data-nav-id="app-search"
                      data-nav-row="app-search"
                      data-nav-vertical=""
                      maxLength={80}
                      value={search}
                      onInput={(event) => setSearch(event.currentTarget.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" && !event.nativeEvent.isComposing) {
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
            )}
            {matches.length > 0 && <CatalogRows apps={matches} pin={pin} setHidden={setHidden} />}
            {canBrowse && matches.length === 0 && (
              <Text as="p" tone="muted">
                {available.length === 0 ? "No apps to add." : "No apps match your search."}
              </Text>
            )}
            {hidden.length > 0 && (
              <>
                <Text as="h2" size="heading">
                  Hidden apps
                </Text>
                <CatalogRows apps={hidden} hidden pin={pin} setHidden={setHidden} />
              </>
            )}
          </div>
        )}
      </div>
      <div className={classes.column()}>
        <Text as="p" size="caption" tone="muted">
          Your Home order. Changes save automatically on this device.
        </Text>
        <ol className={classes.list()} aria-label="Pinned apps">
          {favorites.map((app, index) => (
            <PinnedApp
              key={app.appId}
              app={app}
              index={index}
              total={favorites.length}
              metadata={byId.get(app.appId)}
              missing={
                inventory.availability === "available" && !inventory.installedIds.has(app.appId)
              }
              hidden={isHidden(app.appId, true)}
              setHidden={setHidden}
              move={move}
              unpin={unpin}
            />
          ))}
        </ol>
        {favorites.length === 0 && (
          <Text as="p" tone="muted">
            No pinned apps yet. Choose Add apps to pin one.
          </Text>
        )}
      </div>
      <output className={classes.notice()}>{notice}</output>
    </Section>
  );
}
