import {
  useDeferredValue,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
  type ReactNode,
} from "react";
import { Result } from "effect";
import { Cable } from "lucide-react";
import { Button } from "../../../components/button/button";
import { EmptyState } from "../../../components/empty-state/empty-state";
import { Field, Input } from "../../../components/form/form";
import { Icon } from "../../../components/icon/icon";
import { Inline } from "../../../components/layout/layout";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { Text } from "../../../components/typography/typography";
import { webosBack } from "../../../lib/remote-keys";
import { PinnedApps, type CatalogApp, type InventoryState } from "../pinned-apps/main";
import { shortcutId, type Favorite, type Shortcut } from "../schemas";
import { tvHost } from "../../../runtime";
import type { TvAdapter } from "../query-options/main";
import { AppLogo } from "./app-logo";
import { editFailureMessage, preferenceWarnings } from "./edit-feedback";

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
  target: FocusTarget | "add-apps" | "search";
  search: HTMLInputElement | null;
}

interface MoveInput {
  appId: string;
  direction: -1 | 1;
}

function focusControl(input: FocusControlInput) {
  const { root, target, search } = input;
  if (target === "search") {
    (search ?? root?.querySelector<HTMLButtonElement>("#add-apps"))?.focus();
    return;
  }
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

function restoreTarget(
  focused: HTMLElement,
  previous: readonly Shortcut[],
  favorites: readonly Shortcut[],
): FocusControlInput["target"] {
  const { appId } = focused.dataset;
  if (!appId || focused.closest("#app-picker")) return "search";
  const index = previous.findIndex((app) => shortcutId(app) === appId);
  const surviving = new Set(favorites.map(shortcutId));
  const order = [...previous.slice(index + 1), ...previous.slice(0, index).reverse()];
  const next =
    favorites.find((app) => shortcutId(app) === appId) ??
    order.find((app) => surviving.has(shortcutId(app)));
  return next ? { appId: shortcutId(next), action: "remove" } : "add-apps";
}

interface AppIdentityProps {
  app: CatalogApp | Shortcut;
  subtitle?: string;
}

interface VisibilityButtonProps {
  app: Favorite;
  hidden: boolean;
  row: string;
  group: string;
  disabled?: boolean;
  setHidden(this: void, app: Favorite, hidden: boolean): void;
}

function VisibilityButton(props: VisibilityButtonProps) {
  const { app, hidden, row, group, disabled, setHidden } = props;
  if (!PinnedApps.visibility.canHide(app.appId)) return null;
  const action = hidden ? "Show" : "Hide";
  return (
    <Button
      variant="ghost"
      data-app-id={app.appId}
      data-action="visibility"
      data-nav-id={JSON.stringify([app.appId, "visibility"])}
      data-nav-row={row}
      data-nav-item={app.appId}
      data-nav-group={group}
      data-nav-action="visibility"
      aria-label={`${action} ${app.name}`}
      disabled={disabled ?? false}
      onClick={() => setHidden(app, !hidden)}
    >
      {action}
    </Button>
  );
}

function AppIdentity(props: AppIdentityProps) {
  const { app, subtitle } = props;
  return (
    <div className="settings-app-identity">
      <span className="settings-app-logo" aria-hidden="true">
        {"inputId" in app ? (
          <Cable className="size-7" />
        ) : (
          <AppLogo
            appId={app.appId}
            fallback={app.name.slice(0, 1).toLocaleUpperCase()}
            native={"classification" in app && app.classification ? app : undefined}
          />
        )}
      </span>
      <div className="min-w-0 break-words">
        <Text as="h3" size="cardTitle" className="font-semibold">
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
  app: Shortcut;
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
  const id = shortcutId(app);
  const subtitle =
    "inputId" in app
      ? app.inputId
      : missing
        ? "Not installed"
        : hidden
          ? "Hidden from Launcher"
          : undefined;
  const navigation = {
    "data-app-id": id,
    "data-nav-row": `pinned-row-${index}`,
    "data-nav-item": id,
    "data-nav-group": "pinned-apps",
  };
  return (
    <li className="settings-app-row settings-pin-row">
      <div className="settings-pin-identity">
        <span className="settings-pin-position" aria-hidden="true">
          {index + 1}
        </span>
        <AppIdentity
          app={metadata ? { ...metadata, name: app.name } : app}
          {...(subtitle ? { subtitle } : {})}
        />
      </div>
      <Inline>
        <Button
          {...navigation}
          variant="secondary"
          size="square"
          data-action="earlier"
          data-nav-id={JSON.stringify([id, "earlier"])}
          data-nav-action="earlier"
          disabled={index === 0}
          aria-label={`Move ${app.name} earlier`}
          onClick={() => move({ appId: id, direction: -1 })}
        >
          <Icon name="up" />
        </Button>
        <Button
          {...navigation}
          variant="secondary"
          size="square"
          data-action="later"
          data-nav-id={JSON.stringify([id, "later"])}
          data-nav-action="later"
          disabled={index === total - 1}
          aria-label={`Move ${app.name} later`}
          onClick={() => move({ appId: id, direction: 1 })}
        >
          <Icon name="down" />
        </Button>
        <Button
          {...navigation}
          variant="ghost"
          data-action="remove"
          data-nav-id={JSON.stringify([id, "remove"])}
          data-nav-action="remove"
          aria-label={`Unpin ${app.name}`}
          onClick={() => unpin(id)}
        >
          Unpin
        </Button>
        {"appId" in app && (
          <VisibilityButton
            app={app}
            hidden={hidden}
            row={navigation["data-nav-row"]}
            group={navigation["data-nav-group"]}
            setHidden={setHidden}
          />
        )}
      </Inline>
    </li>
  );
}

interface CatalogRowsProps {
  apps: readonly CatalogApp[];
  label: string;
  group: string;
  actions(this: void, app: CatalogApp, row: string): ReactNode;
}

function CatalogRows(props: CatalogRowsProps) {
  const { apps, label, group, actions } = props;
  return (
    <ul className="settings-app-list" aria-label={label}>
      {apps.map((app, index) => {
        const row = `${group}-row-${index}`;
        return (
          <li key={app.appId} className="settings-app-row">
            <AppIdentity
              app={app}
              {...(app.classification === "unknown" ? { subtitle: "App type not reported" } : {})}
            />
            <div className="settings-catalog-controls">{actions(app, row)}</div>
          </li>
        );
      })}
    </ul>
  );
}

interface AppPickerProps {
  inventory: InventoryState;
  search: string;
  searchInput: RefObject<HTMLInputElement | null>;
  onSearch(this: void, value: string): void;
  children: ReactNode;
}

function AppPicker(props: AppPickerProps) {
  const { inventory, search, searchInput, onSearch, children } = props;
  const canBrowse = canKeepBrowsing(inventory);
  const reading = inventory.availability === "loading" || inventory.availability === "refreshing";
  return (
    <>
      <div className="settings-picker-intro">
        <Text as="h3" size="cardTitle" className="font-semibold">
          {inventory.availability === "preview" ? "Preview app list" : "Installed apps"}
        </Text>
        <output className="settings-inventory-note" data-unavailable={!canBrowse && !reading}>
          <Text as="span" tone="muted" size={canBrowse ? "caption" : "body"}>
            {PinnedApps.inventory.note(inventory)}
          </Text>
        </output>
      </div>
      {canBrowse && (
        <div className="settings-search">
          <div className="min-w-0 flex-1">
            <Field htmlFor="app-search" label="Search available apps">
              <Input
                ref={searchInput}
                id="app-search"
                data-nav-id="app-search"
                data-nav-row="app-search"
                data-nav-vertical=""
                maxLength={80}
                placeholder="Enter an app name"
                value={search}
                onInput={(event) => onSearch(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    event.currentTarget
                      .closest("#app-picker")
                      ?.querySelector<HTMLButtonElement>("button[data-action]:enabled")
                      ?.focus();
                  }
                }}
              />
            </Field>
          </div>
          <Button
            variant="ghost"
            aria-label="Clear search"
            data-nav-id="clear-app-search"
            data-nav-row="app-search"
            disabled={search === ""}
            onClick={() => {
              onSearch("");
              searchInput.current?.focus();
            }}
          >
            Clear
          </Button>
        </div>
      )}
      {inventory.availability === "loading" && (
        <div className="grid gap-3">
          <Skeleton className="h-[var(--control-size)]" />
          <Skeleton className="h-24" />
        </div>
      )}
      {canBrowse && children}
    </>
  );
}

function canKeepBrowsing(inventory: InventoryState) {
  return (
    PinnedApps.inventory.canBrowse(inventory) ||
    inventory.availability === "refreshing" ||
    inventory.availability === "stale"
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
  const focusedControl = useRef<HTMLElement | null>(null);
  const previousFavorites = useRef(favorites);
  const discovered = "apps" in inventory ? inventory.apps : [];
  const byId = new Map(discovered.map((app) => [app.appId, app]));
  const isHidden = PinnedApps.visibility.hiddenBy(visibility);
  const unpinned = PinnedApps.inventory.candidates({ inventory, favorites, search: "" });
  const available = unpinned.filter((app) => !isHidden(app.appId));
  const term = useDeferredValue(search).trim().toLocaleLowerCase();
  const matches = available.filter((app) => app.name.toLocaleLowerCase().includes(term));
  const hidden = unpinned.filter(
    (app) => isHidden(app.appId) && app.name.toLocaleLowerCase().includes(term),
  );
  useEffect(
    function closePickerOnBack() {
      if (!adding) return;

      function back(event: KeyboardEvent) {
        if (
          event.defaultPrevented ||
          event.isComposing ||
          (event.key !== "Escape" && event.keyCode !== webosBack)
        )
          return;
        event.preventDefault();
        if (event.repeat) return;
        pendingFocus.current = "add-apps";
        setAdding(false);
      }

      window.addEventListener("keydown", back, true);
      return () => window.removeEventListener("keydown", back, true);
    },
    [adding],
  );

  useLayoutEffect(function restorePickerFocus() {
    const target = pendingFocus.current;
    const previous = previousFavorites.current;
    previousFavorites.current = favorites;
    const focused = focusedControl.current;
    if (
      target === null &&
      focused &&
      (!focused.isConnected || focused.matches(":disabled")) &&
      (document.activeElement === document.body || document.activeElement === focused)
    ) {
      focusControl({
        root: section.current,
        target: restoreTarget(focused, previous, favorites),
        search: searchInput.current,
      });
      return;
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
    const index = favorites.findIndex((app) => shortcutId(app) === appId);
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
      ? { appId: shortcutId(next), action: "remove" }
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
    const pinned = store.getSnapshot().favorites.some((item) => shortcutId(item) === app.appId);
    setNotice(
      hide
        ? `${app.name} hidden from Launcher.`
        : pinned
          ? `${app.name} shown on Home.`
          : `${app.name} is available to pin.`,
    );
  }

  function editCatalogVisibility(app: Favorite, hide: boolean) {
    if (PinnedApps.inventory.canBrowse(PinnedApps.inventoryFor(adapter).getSnapshot()))
      setHidden(app, hide);
  }

  const canEditCatalog = PinnedApps.inventory.canBrowse(inventory);
  return (
    <section
      ref={section}
      aria-labelledby="favorites-heading"
      className="settings-editor"
      onFocusCapture={(event) => {
        focusedControl.current = event.currentTarget.querySelector<HTMLElement>(":focus");
      }}
      onBlurCapture={(event) => {
        if (
          event.relatedTarget &&
          event.relatedTarget !== document.body &&
          !event.currentTarget.contains(event.relatedTarget)
        )
          focusedControl.current = null;
      }}
    >
      <header className="settings-editor-header">
        <div>
          <Text as="h2" size="heading" id="favorites-heading">
            Pinned apps
          </Text>
          <Text as="p" size="caption" tone="muted">
            Arrange the shortcuts you see on Home.
          </Text>
        </div>
        <Button
          id="add-apps"
          variant={adding ? "secondary" : "primary"}
          data-nav-id="add-apps"
          data-nav-row="add-apps"
          data-nav-fallback="content"
          aria-expanded={adding}
          aria-controls="app-picker"
          onClick={() => {
            if (adding) pendingFocus.current = "add-apps";
            setAdding(!adding);
          }}
        >
          <Icon name={adding ? "close" : "plus"} />
          {adding ? "Close app picker" : "Add apps"}
        </Button>
      </header>
      {warning && <output className="settings-message">{preferenceWarnings[warning]}</output>}
      {error && (
        <p role="alert" className="settings-message">
          {error}
        </p>
      )}
      <output className="block">
        <Text as="span" size="caption">
          {notice}
        </Text>
      </output>
      <div id="app-picker" hidden={!adding} className="settings-picker">
        {adding && (
          <AppPicker
            inventory={inventory}
            search={search}
            searchInput={searchInput}
            onSearch={setSearch}
          >
            {matches.length > 0 ? (
              <CatalogRows
                apps={matches}
                label="Available apps"
                group="available-apps"
                actions={(app, row) => (
                  <>
                    <Button
                      variant="secondary"
                      data-app-id={app.appId}
                      data-action="pin"
                      data-nav-id={JSON.stringify([app.appId, "pin"])}
                      data-nav-row={row}
                      data-nav-action="pin"
                      data-nav-group="available-apps"
                      aria-label={`Pin ${app.name}`}
                      disabled={!canEditCatalog}
                      onClick={() => pin(app)}
                    >
                      <Icon name="pin" />
                      Pin
                    </Button>
                    <VisibilityButton
                      app={app}
                      hidden={false}
                      row={row}
                      group="available-apps"
                      disabled={!canEditCatalog}
                      setHidden={editCatalogVisibility}
                    />
                  </>
                )}
              />
            ) : (
              <EmptyState
                icon={<Icon name="plus" />}
                title={available.length > 0 ? "No apps match your search." : "No apps to add."}
                description={
                  available.length > 0
                    ? "Try another name or clear the search."
                    : "Apps available to pin will appear here."
                }
              />
            )}
            {hidden.length > 0 && (
              <>
                <Text as="h3" size="cardTitle" className="font-semibold">
                  Hidden apps
                </Text>
                <CatalogRows
                  apps={hidden}
                  label="Hidden apps"
                  group="hidden-apps"
                  actions={(app, row) => (
                    <VisibilityButton
                      app={app}
                      hidden
                      row={row}
                      group="hidden-apps"
                      disabled={!canEditCatalog}
                      setHidden={editCatalogVisibility}
                    />
                  )}
                />
              </>
            )}
          </AppPicker>
        )}
      </div>
      <div className="settings-queue">
        <div className="settings-queue-header">
          <Text as="h3" size="cardTitle" className="font-semibold">
            Home order
          </Text>
          <Text as="p" size="caption" tone="muted">
            Changes save automatically on this device.
          </Text>
        </div>
        <ol className="settings-app-list" aria-label="Pinned apps">
          {favorites.map((app, index) => (
            <PinnedApp
              key={shortcutId(app)}
              app={app}
              index={index}
              total={favorites.length}
              metadata={"appId" in app ? byId.get(app.appId) : undefined}
              missing={
                "appId" in app &&
                inventory.availability === "available" &&
                !inventory.installedIds.has(app.appId)
              }
              hidden={"appId" in app && isHidden(app.appId, true)}
              setHidden={setHidden}
              move={move}
              unpin={unpin}
            />
          ))}
        </ol>
        {favorites.length === 0 && (
          <Text as="p" tone="muted" className="settings-empty">
            No pinned apps yet. Choose Add apps to pin one.
          </Text>
        )}
      </div>
    </section>
  );
}
