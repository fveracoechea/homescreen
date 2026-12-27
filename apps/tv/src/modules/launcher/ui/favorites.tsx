import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowDownIcon, ArrowUpIcon, PinIcon, XIcon } from "lucide-react";
import { tv } from "tailwind-variants";
import { Match, Result } from "effect";
import { Button } from "../../../components/button/button";
import { Card } from "../../../components/card/card";
import { Field, Input } from "../../../components/form/form";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import { PinnedApps, type CatalogApp, type InventoryState } from "../pinned-apps/main";
import type { Favorite } from "../schemas";
import { tvHost } from "../../../runtime";
import { scopeFor, type TvAdapter } from "../query-options/main";
import { Checks } from "./checks";
import { Targets } from "./targets";
import { CustomEditor } from "./custom-editor";
import { DeleteConfirmation } from "./delete-confirmation";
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
  action: "pin" | "remove" | "earlier" | "later" | "edit" | "delete" | "visibility";
}

interface PickerProps {
  inventory: InventoryState;
  adapter?: TvAdapter;
}

interface FocusControlInput {
  root: HTMLElement | null;
  target: FocusTarget | "add-apps" | "add-custom";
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
      ? root?.querySelector<HTMLButtonElement>(
          target === "add-custom" ? "#add-custom-app" : "#add-apps",
        )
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
  adapter?: TvAdapter | undefined;
  metadata: CatalogApp | undefined;
  hidden: boolean;
  setHidden(this: void, app: Favorite, hidden: boolean): void;
  move(this: void, input: { appId: string; direction: -1 | 1 }): void;
  unpin(this: void, appId: string): void;
}

function PinnedApp(props: PinnedAppProps) {
  const { app, index, total, adapter, metadata, hidden, setHidden, move, unpin } = props;
  const [showTargets, setShowTargets] = useState(false);
  const catalog = PinnedApps.lookup(app.appId);
  const canChooseTarget = adapter && catalog && catalog.targets.length > 1;
  const targetPanel = `launch-options-${catalog?.appId}`;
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
          {...(hidden ? { subtitle: "Hidden from Launcher" } : {})}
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
          {canChooseTarget && (
            <Button
              {...navigation}
              variant="secondary"
              data-nav-id={JSON.stringify([catalog.appId, "launch-options"])}
              data-nav-action="launch-options"
              aria-label={`Launch options for ${app.name}`}
              aria-expanded={showTargets}
              aria-controls={targetPanel}
              onClick={() => setShowTargets(!showTargets)}
            >
              Launch options
            </Button>
          )}
        </div>
        {canChooseTarget && (
          <div id={targetPanel} hidden={!showTargets} className="w-full">
            {showTargets && <Targets app={app} adapter={adapter} />}
          </div>
        )}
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
        id="add-custom-app"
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
        <section aria-label="Custom apps" className={classes.column()}>
          <Text as="h2" size="heading">
            Custom apps
          </Text>
          <ul className={classes.list()}>
            {customApps.map((app) => (
              <li key={app.appId}>
                <Card className={classes.row()}>
                  <AppIdentity app={app} subtitle={app.appId} />
                  <div className={classes.controls()}>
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
  const { adapter = tvHost } = props;
  const inventory = PinnedApps.useInventory(adapter);
  return (
    <Checks key={scopeFor(adapter)} adapter={adapter}>
      <Picker inventory={inventory} adapter={adapter} />
    </Checks>
  );
}

/** Inventory never reconciles or renames the user's saved shortcuts. */
export function Picker(props: PickerProps) {
  const { inventory, adapter } = props;
  const store = PinnedApps.favoritesFor(window, (adapter ?? tvHost).kind === "demo");
  const { favorites, customApps, visibility, warning } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
  );
  const [editor, setEditor] = useState<CustomAction | null>(null);
  const [adding, setAdding] = useState(false);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const section = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const pendingFocus = useRef<FocusTarget | "add-apps" | "add-custom" | null>(null);
  const focusedControl = useRef<HTMLButtonElement | null>(null);
  const previousFavorites = useRef(favorites);
  const discovered = "apps" in inventory ? inventory.apps : [];
  const byId = new Map(discovered.map((app) => [app.appId, app]));
  const isHidden = PinnedApps.visibility.hiddenBy(visibility);
  const customById = new Map(customApps.map((app) => [app.appId, app]));
  const pickerInventory: InventoryState = {
    availability: inventory.availability === "preview" ? "preview" : "available",
    apps: [
      ...discovered.filter(
        (app) => PinnedApps.visibility.inCatalog(app) && !customById.has(app.appId),
      ),
      ...customApps.map((app) => ({ ...byId.get(app.appId), ...app })),
    ],
  };
  const unpinned = PinnedApps.inventory.available({
    inventory: pickerInventory,
    favorites,
    search,
  });
  const available = unpinned.filter((app) => !isHidden(app.appId));
  const hidden = unpinned.filter((app) => isHidden(app.appId));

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
    const result = store.add({ appId: app.appId, name: app.name });
    if (Result.isFailure(result)) {
      setError(editFailureMessage(result.failure));
      return;
    }
    setError("");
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
    const result = store.remove(appId);
    const visible = PinnedApps.inventory
      .available({
        inventory: pickerInventory,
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

  function completeEdit(appId?: string) {
    if (editor?.kind !== "edit") return;
    const pinned = appId && store.getSnapshot().favorites.some((app) => app.appId === appId);
    if (appId && !pinned) {
      setSearch("");
      setAdding(true);
    }
    pendingFocus.current = appId
      ? { appId, action: pinned ? "remove" : "pin" }
      : editor.app
        ? { appId: editor.app.appId, action: "edit" }
        : "add-custom";
    setEditor(null);
    setNotice(appId ? "Custom app saved." : "Custom edit cancelled.");
  }

  function completeDelete(confirmed: boolean) {
    if (editor?.kind !== "delete") return;
    const { appId } = editor.app;
    setEditor(null);
    if (!confirmed) {
      pendingFocus.current = { appId, action: "delete" };
      setNotice("Custom app kept.");
      return;
    }
    const result = store.deleteCustom(appId);
    if (Result.isFailure(result)) {
      const stillPinned = store.getSnapshot().favorites.some((app) => app.appId === appId);
      pendingFocus.current = stillPinned ? { appId, action: "remove" } : "add-custom";
      setError(
        Match.valueTags(result.failure, {
          CustomAppRemoved: () => "This custom app was already removed. No pins were changed.",
        }),
      );
      setNotice("");
      return;
    }
    pendingFocus.current = "add-custom";
    setError("");
    setNotice("Custom app and its favorite deleted.");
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
          {adding ? "Hide app catalog" : "Add apps"}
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
            <Text as="p" size="caption" tone="muted">
              {PinnedApps.inventory.note(inventory)}
            </Text>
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
            <CatalogRows apps={available} pin={pin} setHidden={setHidden} />
            {available.length === 0 && (
              <Text as="p" tone="muted">
                {search.trim() ? "No apps match your search." : "No apps to add."}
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
              key={PinnedApps.lookup(app.appId)?.appId ?? app.appId}
              app={app}
              index={index}
              total={favorites.length}
              adapter={adapter}
              metadata={byId.get(app.appId)}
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
      <CustomManagement
        editor={editor}
        customApps={customApps}
        adapter={adapter ?? tvHost}
        open={setEditor}
        completeEdit={completeEdit}
        completeDelete={completeDelete}
      />
      <output className={classes.notice()}>{notice}</output>
    </Section>
  );
}
