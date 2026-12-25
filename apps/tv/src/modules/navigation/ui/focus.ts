import { destination, type Target } from "./direction";
import { ownScrollMotion } from "./scroll-motion";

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

const passiveFocus = new WeakSet<HTMLElement>();
const currentScreen = '[data-nav-shell][aria-current="page"]';

export function focusWithoutActivation(target: HTMLElement) {
  passiveFocus.add(target);
  try {
    target.focus({ preventScroll: true });
  } finally {
    passiveFocus.delete(target);
  }
}

export function activatesOnFocus(target: HTMLElement) {
  return !passiveFocus.has(target);
}

export function eligible(node: HTMLElement, root: HTMLElement) {
  if (!node.isConnected || !root.contains(node) || node.matches(":disabled")) return false;
  if (node.closest('[hidden], [inert], [aria-disabled="true"], [aria-busy="true"]')) return false;
  const view = node.ownerDocument.defaultView;
  for (let ancestor: HTMLElement | null = node; ancestor; ancestor = ancestor.parentElement) {
    const style = view?.getComputedStyle(ancestor);
    if (
      style?.display === "none" ||
      style?.visibility === "hidden" ||
      style?.visibility === "collapse"
    )
      return false;
  }
  return true;
}

function controls(root: HTMLElement) {
  return Array.from(root.querySelectorAll<HTMLElement>("[data-nav-id][data-nav-row]")).reduce<
    Control[]
  >((result, node) => {
    if (eligible(node, root))
      result.push({
        node,
        id: node.dataset.navId ?? "",
        row: node.dataset.navRow ?? "",
        action: node.dataset.navAction ?? "",
        group: node.dataset.navGroup,
        selected: node.matches(`[role="tab"][aria-selected="true"], ${currentScreen}`),
        item: node.dataset.navItem,
        shell: node.dataset.navShell !== undefined,
      });
    return result;
  }, []);
}

const nearest: ScrollIntoViewOptions = { block: "nearest", inline: "nearest", behavior: "instant" };
const carousel = "ol[data-nav-carousel]";
const railEnd = "[data-nav-rail-end]";

interface DirectionalReveal {
  node: HTMLElement;
  slideRail: boolean;
  slidePage?: ((target: HTMLElement) => void) | undefined;
}

function selectCarouselItem(rail: HTMLElement, node: HTMLElement, slide: boolean) {
  const item = node.closest("li");
  if (item?.parentElement !== rail) return;
  const index = Array.from(rail.children).indexOf(item);
  rail.toggleAttribute("data-nav-slide", slide);
  rail.style.setProperty("--rail-index", String(index));
}

function updateRailEnd(
  previous: HTMLElement | undefined,
  active: Control | undefined,
  targets: readonly Control[],
) {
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

function revealCarousel(
  node: HTMLElement,
  section: HTMLElement | null,
  move: DirectionalReveal | undefined,
  keepRail: boolean,
) {
  const rail = node.closest<HTMLOListElement>(carousel);
  if (!rail) return false;

  const height = node.ownerDocument.documentElement.clientHeight;
  const pageTarget =
    section && section.offsetHeight <= height ? section : rail.offsetHeight <= height ? rail : node;

  if (move?.slidePage && pageTarget.offsetHeight > 0) move.slidePage(pageTarget);
  else pageTarget.scrollIntoView(nearest);
  if (!keepRail) selectCarouselItem(rail, node, move?.slideRail ?? false);
  return true;
}

function reveal(node: HTMLElement, move?: DirectionalReveal, keepRail = false) {
  const section = node.closest("section");
  if (revealCarousel(node, section, move, keepRail)) return;
  const tab = node.getAttribute("role") === "tab";
  if (
    move?.slidePage &&
    section &&
    section.offsetHeight > 0 &&
    !node.closest('[data-slot="rail"]')
  ) {
    const height = node.ownerDocument.documentElement.clientHeight;
    move.slidePage(section.offsetHeight <= height ? section : node);
    return;
  }
  if (!tab || !section) node.scrollIntoView(nearest);
  section?.scrollIntoView(nearest);
}

function focusInView(node: HTMLElement) {
  const viewport = node.ownerDocument.documentElement;
  const box = node.getBoundingClientRect();
  return box.top >= 0 && box.bottom <= viewport.clientHeight;
}

function nativeKey(event: KeyboardEvent, root: HTMLElement) {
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

function rememberedTarget(
  targets: readonly Control[],
  origin: Control,
  next: Control,
  memory: Memory | undefined,
) {
  if (next.row === origin.row) return next;
  const id = memory?.rails.get(next.row);
  const rail = next.node.closest(carousel);
  if (id === undefined || !rail) return next;
  return targets.find((target) => target.id === id && rail.contains(target.node)) ?? next;
}

function fallback(targets: readonly Control[], memory: Memory | undefined) {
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
    targets.find((target) => target.node.dataset.navFallback === "shell")
  );
}

function entryTarget(targets: readonly Control[], entry: EntryFocus | undefined) {
  if (typeof entry === "string") return targets.find((target) => target.id === entry);
  return entry && targets.find((target) => target.row === entry.row);
}

export function ownFocus(root: HTMLElement) {
  const doc = root.ownerDocument;
  const view = doc.defaultView;
  if (!view) throw new Error("Navigation requires a document window");
  const motion = ownScrollMotion(view);
  const memory = new Map<string, Memory>();
  let path: string | undefined;
  let lastContent: HTMLElement | undefined;
  let historyReturn = false;
  let pointer = false;
  let focusedControl: HTMLElement | undefined;
  let directionalReveal: DirectionalReveal | undefined;
  let pendingRestore: { path: string; id: string } | undefined;
  const contentObserver = new view.MutationObserver(() => {
    if (!pendingRestore || pendingRestore.path !== path) return;
    const target = controls(root).find((control) => control.id === pendingRestore?.id);
    if (!target) return;
    pendingRestore = undefined;
    target.node.focus({ preventScroll: true });
  });
  contentObserver.observe(root, { childList: true, subtree: true });
  let observedSection: HTMLElement | null = null;
  const observer =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          if (
            focusedControl &&
            doc.activeElement === focusedControl &&
            !motion.isActive() &&
            !focusInView(focusedControl)
          )
            reveal(focusedControl, undefined, true);
        });

  function record() {
    motion.cancel();
    const targets = controls(root);
    const active = targets.find((target) => target.node === doc.activeElement);
    if (active?.node.matches(railEnd) && wrapRail(active.node, targets)) return;
    updateRailEnd(focusedControl, active, targets);
    focusedControl = active?.node;
    const section = focusedControl?.closest("section") ?? null;
    if (section !== observedSection) {
      observer?.disconnect();
      observedSection = section;
      if (section) observer?.observe(section);
    }
    if (focusedControl)
      reveal(
        focusedControl,
        focusedControl === directionalReveal?.node ? directionalReveal : undefined,
        pointer,
      );
    remember(active, targets);
  }

  function remember(active: Control | undefined, targets: readonly Control[]) {
    if (!active || active.shell || path === undefined) return;
    lastContent = active.node;
    const rails = memory.get(path)?.rails ?? new Map<string, string>();
    if (active.node.closest(carousel)) rails.set(active.row, active.id);
    memory.set(path, {
      id: active.id,
      item: active.item,
      items: [
        ...new Set(targets.flatMap((target) => (target.item === undefined ? [] : [target.item]))),
      ],
      rails,
    });
  }

  function claimDirectionalFocus(
    event: KeyboardEvent,
    active: Element | null,
    targets: readonly Control[],
  ) {
    if (active !== doc.body && !active?.matches("a[href]")) return;
    const target =
      fallback(targets, path === undefined ? undefined : memory.get(path)) ?? targets[0];
    if (!target) return;
    event.preventDefault();
    target.node.focus({ preventScroll: true });
  }

  function keydown(event: KeyboardEvent) {
    pendingRestore = undefined;
    const active = doc.activeElement;
    const unclaimed = active === doc.body;
    if (!unclaimed && !root.contains(active)) return;
    pointer = false;
    historyReturn = false;
    if (nativeKey(event, root)) return;
    const key = event.key;
    if (key !== "ArrowLeft" && key !== "ArrowRight" && key !== "ArrowUp" && key !== "ArrowDown")
      return;
    const targets = controls(root);
    const origin = targets.find((target) => target.node === active);
    if (!origin) return claimDirectionalFocus(event, active, targets);
    event.preventDefault();
    const next = destination(targets, origin, key);
    if (!next) return;
    const saved = path === undefined ? undefined : memory.get(path);
    moveDirectionalFocus(origin, rememberedTarget(targets, origin, next, saved), !event.repeat);
  }

  function moveDirectionalFocus(origin: Control, target: Control, singleStep: boolean) {
    const slide = singleStep && motion.allowsAnimation();
    const sectionChanged = origin.node.closest("section") !== target.node.closest("section");
    directionalReveal = {
      node: target.node,
      slideRail: slide,
      slidePage:
        slide && (sectionChanged || target.node.closest(carousel)) && !motion.isActive()
          ? motion.start
          : undefined,
    };
    try {
      target.node.focus({ preventScroll: true });
    } finally {
      directionalReveal = undefined;
    }
  }

  function pointerdown() {
    motion.cancel();
    pendingRestore = undefined;
    pointer = true;
  }

  function wrapRail(end: HTMLElement, targets: readonly Control[]) {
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
      wrapRail(end, controls(root));
    } else if (pointer && focusedControl?.contains(event.target)) {
      selectCarouselItem(rail, focusedControl, true);
    }
  }

  function popstate() {
    motion.cancel();
    historyReturn = true;
    pointer = false;
  }

  function restoreRouteFocus(targets: readonly Control[], initial: boolean, nextPath: string) {
    const lost =
      lastContent !== undefined && !lastContent.isConnected && doc.activeElement === doc.body;
    const active = targets.find((target) => target.node === doc.activeElement);
    const shouldRestore = historyReturn || (!pointer && lost && !active?.shell);
    if (!initial && shouldRestore) {
      const saved = memory.get(nextPath);
      if (saved && !targets.some((target) => target.id === saved.id))
        pendingRestore = { path: nextPath, id: saved.id };
      const target = fallback(targets, memory.get(nextPath));
      if (target) focusWithoutActivation(target.node);
      return target !== undefined;
    }
    return false;
  }

  function scrollToTop() {
    view?.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }

  doc.addEventListener("keydown", keydown);
  root.addEventListener("focusin", record);
  root.addEventListener("pointerdown", pointerdown);
  root.addEventListener("click", click);
  doc.addEventListener("wheel", motion.cancel, { passive: true });
  view.addEventListener("popstate", popstate);
  return {
    route(nextPath: string, entryFocus?: EntryFocus, historyTraversal = historyReturn) {
      if (path === nextPath) {
        historyReturn = false;
        return;
      }
      const initial = path === undefined;
      historyReturn = historyTraversal;
      pendingRestore = undefined;
      path = nextPath;
      const targets = controls(root);
      const entry = entryTarget(targets, entryFocus);
      const rowEntry = typeof entryFocus === "object";
      let restored = false;
      if (entry && !historyReturn) {
        if (rowEntry && !initial) scrollToTop();
        if (!rowEntry || !doc.activeElement?.matches(currentScreen))
          focusWithoutActivation(entry.node);
      } else restored = restoreRouteFocus(targets, initial, nextPath);
      record();
      const resetScroll = entry ? !rowEntry : !initial;
      if (!historyReturn && !restored && resetScroll) scrollToTop();
      historyReturn = false;
      pointer = false;
    },
    dispose() {
      motion.cancel();
      contentObserver.disconnect();
      observer?.disconnect();
      focusedControl = undefined;
      doc.removeEventListener("keydown", keydown);
      root.removeEventListener("focusin", record);
      root.removeEventListener("pointerdown", pointerdown);
      root.removeEventListener("click", click);
      doc.removeEventListener("wheel", motion.cancel);
      view.removeEventListener("popstate", popstate);
      memory.clear();
    },
  };
}
