import { destination, type Direction, type Target } from "./direction";

interface Control extends Target {
  node: HTMLElement;
  item: string | undefined;
  shell: boolean;
}

interface Memory {
  id: string;
  item: string | undefined;
  items: string[];
}

interface EntryFocusRow {
  row: string;
}

export type EntryFocus = string | EntryFocusRow;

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
        selected: node.matches('[role="tab"][aria-selected="true"]'),
        item: node.dataset.navItem,
        shell: node.dataset.navShell !== undefined,
      });
    return result;
  }, []);
}

const nearest: ScrollIntoViewOptions = { block: "nearest", inline: "nearest", behavior: "instant" };

function revealCarousel(node: HTMLElement, section: HTMLElement | null, align: boolean) {
  const rail = node.closest<HTMLOListElement>("ol[data-nav-wrap]");
  const item = node.closest("li");
  const first = rail?.querySelector<HTMLLIElement>(":scope > li");
  if (!rail || item?.parentElement !== rail || !first) return false;

  const height = node.ownerDocument.documentElement.clientHeight;
  const pageTarget =
    section && section.offsetHeight <= height ? section : rail.offsetHeight <= height ? rail : node;
  pageTarget.scrollIntoView(nearest);

  const inset = first.offsetLeft;
  const start = item.offsetLeft - inset;
  const left = rail.scrollLeft;
  const end = start + item.offsetWidth;
  const visible = start >= left - 1 && end <= left + rail.clientWidth - 2 * inset + 1;
  if (align || !visible) rail.scrollTo({ left: start, behavior: "instant" });
  return true;
}

function reveal(node: HTMLElement, alignRail = false) {
  const section = node.closest("section");
  if (revealCarousel(node, section, alignRail)) return;
  if (node.getAttribute("role") !== "tab" || !section) node.scrollIntoView(nearest);
  section?.scrollIntoView(nearest);
}

function focusInView(node: HTMLElement) {
  const viewport = node.ownerDocument.documentElement;
  const box = node.getBoundingClientRect();
  const rail = node.closest("ol[data-nav-wrap]")?.getBoundingClientRect();
  return (
    box.top >= 0 &&
    box.bottom <= viewport.clientHeight &&
    box.left >= (rail?.left ?? 0) &&
    box.right <= (rail?.right ?? viewport.clientWidth)
  );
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

function directionalDestination(targets: readonly Control[], origin: Control, key: Direction) {
  const next = destination(targets, origin, key);
  if (next || (key !== "ArrowLeft" && key !== "ArrowRight")) return next;
  const carousel = origin.node.closest("[data-nav-wrap]");
  if (!carousel) return;
  const siblings = targets.filter(
    (target) => target.row === origin.row && carousel.contains(target.node),
  );
  return key === "ArrowLeft" ? siblings.at(-1) : siblings[0];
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
  const memory = new Map<string, Memory>();
  let path: string | undefined;
  let lastContent: HTMLElement | undefined;
  let historyReturn = false;
  let pointer = false;
  let focusedControl: HTMLElement | undefined;
  let alignRailTarget: HTMLElement | undefined;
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
            !focusInView(focusedControl)
          )
            reveal(focusedControl);
        });

  function record() {
    const targets = controls(root);
    const active = targets.find((target) => target.node === doc.activeElement);
    focusedControl = active?.node;
    const section = focusedControl?.closest("section") ?? null;
    if (section !== observedSection) {
      observer?.disconnect();
      observedSection = section;
      if (section) observer?.observe(section);
    }
    if (focusedControl) reveal(focusedControl, focusedControl === alignRailTarget);
    if (!active || active.shell || path === undefined) return;
    lastContent = active.node;
    memory.set(path, {
      id: active.id,
      item: active.item,
      items: [
        ...new Set(targets.flatMap((target) => (target.item === undefined ? [] : [target.item]))),
      ],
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
    const next = directionalDestination(targets, origin, key);
    if (!next) return;
    if (key === "ArrowLeft" || key === "ArrowRight") alignRailTarget = next.node;
    try {
      next.node.focus({ preventScroll: true });
    } finally {
      alignRailTarget = undefined;
    }
  }

  function pointerdown() {
    pendingRestore = undefined;
    pointer = true;
  }

  function popstate() {
    historyReturn = true;
    pointer = false;
  }

  function restoreRouteFocus(targets: readonly Control[], initial: boolean, nextPath: string) {
    const lost =
      lastContent !== undefined && !lastContent.isConnected && doc.activeElement === doc.body;
    const active = targets.find((target) => target.node === doc.activeElement);
    const shouldRestore = historyReturn || (lost && !active?.shell);
    if (!initial && !pointer && shouldRestore) {
      const saved = memory.get(nextPath);
      if (saved && !targets.some((target) => target.id === saved.id))
        pendingRestore = { path: nextPath, id: saved.id };
      const target = fallback(targets, memory.get(nextPath));
      target?.node.focus({ preventScroll: true });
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
  view.addEventListener("popstate", popstate);
  return {
    route(nextPath: string, entryFocus?: EntryFocus) {
      if (path === nextPath) {
        historyReturn = false;
        return;
      }
      const initial = path === undefined;
      pendingRestore = undefined;
      path = nextPath;
      const targets = controls(root);
      const entry = entryTarget(targets, entryFocus);
      const rowEntry = typeof entryFocus === "object";
      let restored = false;
      if (entry && !historyReturn) {
        if (rowEntry && !initial) scrollToTop();
        entry.node.focus({ preventScroll: true });
      } else restored = restoreRouteFocus(targets, initial, nextPath);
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
      root.removeEventListener("focusin", record);
      root.removeEventListener("pointerdown", pointerdown);
      view.removeEventListener("popstate", popstate);
      memory.clear();
    },
  };
}
