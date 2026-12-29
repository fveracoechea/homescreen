import { destination, isDirection, type Direction, type Target } from "./direction";
import { browserOwnsClick } from "../../../lib/file-history";

interface Control extends Target {
  node: HTMLElement;
  item: string | undefined;
  shell: boolean;
}

interface Memory {
  id: string;
  item: string | undefined;
  items: string[];
  rails: Map<string, string>;
}

interface EntryFocusRow {
  row: string;
}

export type EntryFocus = string | EntryFocusRow;

const controlSelector = "[data-nav-id][data-nav-row]";
export const returnEntryAttribute = "data-nav-return-entry";

const returnRegion = `[${returnEntryAttribute}]`;
const restoreInterruptions = [
  "keydown",
  "pointerdown",
  "pointermove",
  "click",
  "wheel",
  "webOSRelaunch",
];

interface VisibilityInput {
  node: HTMLElement;
  visibility?: Map<HTMLElement, boolean> | undefined;
}

function visible(input: VisibilityInput): boolean {
  const { node, visibility } = input;
  const cached = visibility?.get(node);
  if (cached !== undefined) return cached;
  const style = node.ownerDocument.defaultView?.getComputedStyle(node);
  const shown =
    style?.display !== "none" &&
    style?.visibility !== "hidden" &&
    style?.visibility !== "collapse" &&
    (!node.parentElement || visible({ node: node.parentElement, visibility }));
  visibility?.set(node, shown);
  return shown;
}

interface EligibleInput extends VisibilityInput {
  root: HTMLElement;
  origin?: boolean;
}

export function eligible(input: EligibleInput) {
  const { node, root, origin } = input;
  if (!node.isConnected || !root.contains(node) || node.matches(":disabled")) return false;
  if (node.closest('[hidden], [inert], [aria-busy="true"]')) return false;
  const disabled = node.closest('[aria-disabled="true"]');
  if (disabled && !(origin && disabled === node)) return false;
  return visible(input);
}

function control(node: HTMLElement): Control {
  return {
    node,
    id: node.dataset.navId ?? "",
    row: node.dataset.navRow ?? "",
    action: node.dataset.navAction ?? "",
    group: node.dataset.navGroup,
    selected: node.matches('[role="tab"][aria-selected="true"], [aria-current="page"]'),
    pane: node.closest<HTMLElement>("[data-nav-pane]")?.dataset.navPane,
    paneRoot: node.hasAttribute("data-nav-pane"),
    item: node.dataset.navItem,
    shell: node.dataset.navShell !== undefined,
  };
}

interface ControlsInput {
  root: HTMLElement;
  visibility?: Map<HTMLElement, boolean> | undefined;
  selector?: string;
  origin?: Element | null | undefined;
}

function controls(input: ControlsInput) {
  const { root, visibility, selector = controlSelector, origin } = input;
  const targets: Control[] = [];
  for (const node of root.querySelectorAll<HTMLElement>(selector))
    if (eligible({ node, root, visibility, origin: node === origin })) targets.push(control(node));
  return targets;
}

interface ActiveControlInput {
  targets: readonly Control[];
  active: Element | null;
}

function activeControl(input: ActiveControlInput) {
  const { targets, active } = input;
  const control = active?.closest(controlSelector);
  return targets.find((target) => target.node === control);
}

function currentControl(root: HTMLElement) {
  const node = root.ownerDocument.activeElement?.closest<HTMLElement>(controlSelector);
  if (node?.closest(carousel)) {
    const railTargets = controls({ root });
    return { active: activeControl({ targets: railTargets, active: node }), railTargets };
  }
  return { active: node && eligible({ node, root }) ? control(node) : undefined };
}

const nearest: ScrollIntoViewOptions = { block: "nearest", inline: "nearest", behavior: "instant" };
const carousel = "ol[data-nav-carousel]";
const railEnd = "[data-nav-rail-end]";

function directionalTarget(targets: readonly Control[], origin: Control, key: Direction) {
  const rail = key === "ArrowLeft" && origin.node.closest(carousel);
  if (rail) {
    const items = targets.filter(
      (target) =>
        target.row === origin.row &&
        target.node.closest(carousel) === rail &&
        !target.node.matches(railEnd),
    );
    if (items[0] === origin && items.length > 1) return items.at(-1);
  }
  return destination(targets, origin, key);
}

interface CarouselItemInput {
  rail: HTMLElement;
  node: HTMLElement;
  slide: boolean;
}

function selectCarouselItem(input: CarouselItemInput) {
  const { rail, node, slide } = input;
  const item = node.closest("li");
  if (item?.parentElement !== rail) return;
  const index = Array.from(rail.children).indexOf(item);
  rail.toggleAttribute("data-nav-slide", slide);
  rail.style.setProperty("--rail-index", String(index));
}

interface RailEndInput {
  previous: HTMLElement | undefined;
  active: Control | undefined;
  targets: readonly Control[];
}

function updateRailEnd(input: RailEndInput) {
  const { previous, active, targets } = input;
  const previousRail = previous?.closest(carousel);
  const rail = active?.node.closest(carousel);
  if (previousRail !== rail) previousRail?.removeAttribute("data-nav-at-end");
  if (!rail || !active) return;
  const last = targets
    .filter(
      (target) =>
        target.row === active.row && rail.contains(target.node) && !target.node.matches(railEnd),
    )
    .at(-1);
  rail.toggleAttribute("data-nav-at-end", active === last);
}

interface RevealInput {
  node: HTMLElement;
  slideRail?: boolean;
  keepRail?: boolean | undefined;
}

interface RevealCarouselInput extends RevealInput {
  section: HTMLElement | null;
}

function revealCarousel(input: RevealCarouselInput) {
  const { node, section, slideRail = false, keepRail } = input;
  const rail = node.closest<HTMLOListElement>(carousel);
  if (!rail) return false;

  const height = node.ownerDocument.documentElement.clientHeight;
  const pageTarget =
    section && section.offsetHeight <= height ? section : rail.offsetHeight <= height ? rail : node;

  pageTarget.scrollIntoView(nearest);
  if (!keepRail) selectCarouselItem({ rail, node, slide: slideRail });
  return true;
}

function reveal(input: RevealInput) {
  const { node } = input;
  const section = node.closest("section");
  if (revealCarousel({ ...input, section })) return;
  const tab = node.getAttribute("role") === "tab";
  if (!tab || !section) node.scrollIntoView(nearest);
  section?.scrollIntoView(nearest);
}

function focusInView(node: HTMLElement) {
  const viewport = node.ownerDocument.documentElement;
  const box = node.getBoundingClientRect();
  return box.top >= 0 && box.bottom <= viewport.clientHeight;
}

interface NativeKeyInput {
  event: KeyboardEvent;
  root: HTMLElement;
}

function nativeKey(input: NativeKeyInput) {
  const { event, root } = input;
  const node = event.target;
  const view = root.ownerDocument.defaultView;
  const element = view && node instanceof view.Element ? node : null;
  const vertical =
    (event.key === "ArrowUp" || event.key === "ArrowDown") &&
    element?.matches("input[data-nav-vertical]");
  return (
    event.defaultPrevented ||
    event.isComposing ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    (!vertical &&
      !!element?.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
      ))
  );
}

interface RememberedTargetInput {
  targets: readonly Control[];
  origin: Control;
  next: Control;
  memory: Memory | undefined;
}

function rememberedTarget(input: RememberedTargetInput) {
  const { targets, origin, next, memory } = input;
  if (next.row === origin.row) return next;
  const id = memory?.rails.get(next.row);
  const rail = next.node.closest(carousel);
  if (id === undefined || !rail) return next;
  return targets.find((target) => target.id === id && rail.contains(target.node)) ?? next;
}

interface FallbackInput {
  targets: readonly Control[];
  memory: Memory | undefined;
}

function fallback(input: FallbackInput) {
  const { targets, memory } = input;
  const exact = targets.find((target) => target.id === memory?.id);
  if (exact) return exact;
  if (memory?.item !== undefined) {
    const index = memory.items.indexOf(memory.item);
    const byItem = new Map<string, Control>();
    for (const target of targets) {
      if (target.item !== undefined && !byItem.has(target.item)) byItem.set(target.item, target);
    }
    const order = [...memory.items.slice(index + 1), ...memory.items.slice(0, index).reverse()];
    for (const item of order) {
      const candidate = byItem.get(item);
      if (candidate)
        return (
          targets.find((target) => target.item === item && target.action === "remove") ?? candidate
        );
    }
  }
  return (
    targets.find((target) => target.node.dataset.navFallback === "content") ??
    targets.find((target) => target.pane === "sidebar" && target.selected) ??
    targets.find((target) => target.node.dataset.navFallback === "shell")
  );
}

interface EntryTargetInput {
  targets: readonly Control[];
  entry: EntryFocus | undefined;
}

function entryTarget(input: EntryTargetInput) {
  const { targets, entry } = input;
  if (typeof entry === "string") return targets.find((target) => target.id === entry);
  return entry && targets.find((target) => target.row === entry.row);
}

interface RecordFocusInput {
  active: Control | undefined;
  targets?: readonly Control[] | undefined;
}

interface ClaimFocusInput extends ActiveControlInput {
  event: KeyboardEvent;
}

interface WrapRailInput {
  end: HTMLElement;
  targets: readonly Control[];
}

interface RestoreFocusInput {
  targets: readonly Control[];
  initial: boolean;
  nextPath: string;
}

interface RouteFocusInput {
  path: string;
  entryKey?: string | undefined;
  entryFocus?: EntryFocus | undefined;
  historyTraversal?: boolean | undefined;
}

interface RouteReturn {
  entryKey: string;
  id: string;
  top: number;
}

export function ownFocus(root: HTMLElement) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  if (!view) throw new Error("Navigation requires a document window");
  const memory = new Map<string, Memory>();
  const routeReturns = new Map<string, RouteReturn>();
  let path: string | undefined;
  let entryKey: string | undefined;
  let lastContent: HTMLElement | undefined;
  let historyReturn = false;
  let pointer = false;
  let focusedControl: HTMLElement | undefined;
  let slideTarget: HTMLElement | undefined;
  let pendingRestore: RouteReturn | { id: string } | undefined;
  let exactTarget: HTMLElement | undefined;
  const contentObserver = new view.MutationObserver(restorePending);
  contentObserver.observe(root, {
    childList: true,
    subtree: true,
    attributeFilter: [returnEntryAttribute],
  });
  let observedSection: HTMLElement | null = null;
  const observer =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          if (
            focusedControl &&
            focusedControl !== exactTarget &&
            doc.activeElement === focusedControl &&
            !focusInView(focusedControl)
          )
            reveal({ node: focusedControl, keepRail: true });
        });

  function cancelRestore() {
    pendingRestore = undefined;
  }

  function rememberReturn(event: MouseEvent) {
    if (!view || !entryKey || browserOwnsClick(event) || !(event.target instanceof view.Element))
      return;
    const link = event.target.closest<HTMLAnchorElement>(`a[href]${controlSelector}`);
    if (link?.closest(returnRegion)?.getAttribute(returnEntryAttribute) !== entryKey) return;
    const id = link?.dataset.navId;
    if (id) routeReturns.set(entryKey, { entryKey, id, top: view.scrollY });
  }

  function restorePending() {
    const saved = pendingRestore;
    if (!saved) return false;
    const exact = "entryKey" in saved;
    const nodes = root.querySelectorAll<HTMLElement>(controlSelector);
    const target = Array.from(nodes).find(
      (node) =>
        node.dataset.navId === saved.id &&
        (!exact ||
          node.closest(returnRegion)?.getAttribute(returnEntryAttribute) === saved.entryKey) &&
        eligible({ node, root }),
    );
    if (!target) return false;
    cancelRestore();
    if (exact) exactTarget = target;
    target.focus({ preventScroll: true });
    if (exact) view?.scrollTo({ top: saved.top, behavior: "instant" });
    return true;
  }

  function record() {
    const { active, railTargets } = currentControl(root);
    if (recordRail({ active, targets: railTargets })) return;
    focusedControl = active?.node;
    if (focusedControl !== exactTarget) exactTarget = undefined;
    const section = focusedControl?.closest("section") ?? null;
    if (section !== observedSection) {
      observer?.disconnect();
      observedSection = section;
      if (section) observer?.observe(section);
    }
    if (focusedControl && focusedControl !== exactTarget)
      reveal({
        node: focusedControl,
        slideRail: focusedControl === slideTarget,
        keepRail: pointer,
      });
    remember({ active, targets: railTargets });
  }

  function recordRail(input: RecordFocusInput) {
    const { active, targets = [] } = input;
    if (active?.node.matches(railEnd) && wrapRail({ end: active.node, targets })) return true;
    updateRailEnd({ previous: focusedControl, active, targets });
    return false;
  }

  function remember(input: RecordFocusInput) {
    const { active, targets } = input;
    if (!active || active.shell || path === undefined) return;
    lastContent = active.node;
    const rails = memory.get(path)?.rails ?? new Map<string, string>();
    if (active.node.closest(carousel)) rails.set(active.row, active.id);
    memory.set(path, {
      id: active.id,
      item: active.item,
      items:
        active.item === undefined
          ? []
          : [
              ...new Set(
                (
                  targets ?? controls({ root, selector: `${controlSelector}[data-nav-item]` })
                ).flatMap((target) => (target.item === undefined ? [] : [target.item])),
              ),
            ],
      rails,
    });
  }

  function claimDirectionalFocus(input: ClaimFocusInput) {
    const { event, active, targets } = input;
    if (active !== doc.body && !active?.matches("a[href]")) return;
    const target =
      fallback({ targets, memory: path === undefined ? undefined : memory.get(path) }) ??
      targets[0];
    if (!target) return;
    event.preventDefault();
    target.node.focus({ preventScroll: true });
  }

  function keydown(event: KeyboardEvent) {
    const active = doc.activeElement;
    const unclaimed = active === doc.body;
    if (!unclaimed && !root.contains(active)) return;
    pointer = false;
    historyReturn = false;
    if (nativeKey({ event, root })) return;
    const key = event.key;
    if (!isDirection(key)) return;
    const visibility = active?.closest(carousel) ? undefined : new Map<HTMLElement, boolean>();
    const targets = controls({ root, visibility, origin: active?.closest(controlSelector) });
    const origin = activeControl({ targets, active });
    if (!origin) return claimDirectionalFocus({ event, active, targets });
    event.preventDefault();
    const next = directionalTarget(targets, origin, key);
    if (!next) return;
    const saved = path === undefined ? undefined : memory.get(path);
    const target = rememberedTarget({ targets, origin, next, memory: saved });
    slideTarget = event.repeat ? undefined : target.node;
    try {
      target.node.focus({ preventScroll: true });
    } finally {
      slideTarget = undefined;
    }
  }

  function pointerdown() {
    pointer = true;
  }

  function wrapRail(input: WrapRailInput) {
    const { end, targets } = input;
    const rail = end.closest(carousel);
    const first = targets.find(
      (target) =>
        target.node !== end && target.row === end.dataset.navRow && rail?.contains(target.node),
    );
    if (!first) return false;
    pointer = false;
    first.node.focus({ preventScroll: true });
    return true;
  }

  function click(event: MouseEvent) {
    if (!view || !(event.target instanceof view.Element)) return;
    const rail = event.target.closest<HTMLOListElement>(carousel);
    if (!rail) return;
    const end = event.target.closest<HTMLButtonElement>(railEnd);
    if (end) {
      wrapRail({ end, targets: controls({ root }) });
    } else if (pointer && focusedControl?.contains(event.target)) {
      selectCarouselItem({ rail, node: focusedControl, slide: true });
    }
  }

  function popstate() {
    historyReturn = true;
    pointer = false;
  }

  function restoreReturn(targets: readonly Control[]) {
    const saved = entryKey === undefined ? undefined : routeReturns.get(entryKey);
    if (!saved) return false;
    pendingRestore = saved;
    if (!restorePending())
      fallback({ targets, memory: undefined })?.node.focus({ preventScroll: true });
    return true;
  }

  function restoreRouteFocus(input: RestoreFocusInput) {
    const { targets, initial, nextPath } = input;
    const lost =
      lastContent !== undefined && !lastContent.isConnected && doc.activeElement === doc.body;
    const active = activeControl({ targets, active: doc.activeElement });
    const shouldRestore = historyReturn || (!pointer && lost && !active?.shell);
    if (!initial && shouldRestore) {
      if (historyReturn && restoreReturn(targets)) return true;
      const saved = memory.get(nextPath);
      if (saved && !targets.some((target) => target.id === saved.id))
        pendingRestore = { id: saved.id };
      const target = fallback({ targets, memory: saved });
      target?.node.focus({ preventScroll: true });
      return target !== undefined;
    }
    return false;
  }

  function scrollToTop() {
    view?.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }

  function resetFocus(input: RouteFocusInput) {
    path = input.path;
    entryKey = input.entryKey;
    historyReturn = false;
    cancelRestore();
    routeReturns.clear();
    exactTarget = undefined;
    pointer = false;
    memory.clear();
    scrollToTop();
    const targets = controls({ root });
    const target =
      entryTarget({ targets, entry: input.entryFocus }) ?? fallback({ targets, memory: undefined });
    target?.node.focus({ preventScroll: true });
    record();
  }

  doc.addEventListener("keydown", keydown);
  for (const type of restoreInterruptions) doc.addEventListener(type, cancelRestore, true);
  root.addEventListener("focusin", record);
  root.addEventListener("pointerdown", pointerdown);
  root.addEventListener("click", rememberReturn, true);
  root.addEventListener("click", click);
  view.addEventListener("popstate", popstate);
  return {
    cancelRestore,
    resetFocus,
    route(input: RouteFocusInput) {
      const { path: nextPath, entryFocus, historyTraversal = historyReturn } = input;
      entryKey = input.entryKey;
      if (path === nextPath) {
        historyReturn = false;
        return;
      }
      const initial = path === undefined;
      historyReturn = historyTraversal;
      cancelRestore();
      exactTarget = undefined;
      path = nextPath;
      const targets = controls({ root });
      const entry = entryTarget({ targets, entry: entryFocus });
      const rowEntry = typeof entryFocus === "object";
      let restored = false;
      if (entry && !historyReturn) {
        if (rowEntry && !initial) scrollToTop();
        if (!rowEntry || !activeControl({ targets, active: doc.activeElement })?.shell)
          entry.node.focus({ preventScroll: true });
      } else restored = restoreRouteFocus({ targets, initial, nextPath });
      record();
      const resetScroll = entry ? !rowEntry : !initial;
      if (!historyReturn && !restored && resetScroll) scrollToTop();
      historyReturn = false;
      pointer = false;
    },
    dispose() {
      contentObserver.disconnect();
      observer?.disconnect();
      focusedControl = undefined;
      doc.removeEventListener("keydown", keydown);
      for (const type of restoreInterruptions) doc.removeEventListener(type, cancelRestore, true);
      root.removeEventListener("focusin", record);
      root.removeEventListener("pointerdown", pointerdown);
      root.removeEventListener("click", rememberReturn, true);
      root.removeEventListener("click", click);
      view.removeEventListener("popstate", popstate);
      memory.clear();
    },
  };
}
