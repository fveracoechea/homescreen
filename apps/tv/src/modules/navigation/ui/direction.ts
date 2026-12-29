export type Direction = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";

export function isDirection(key: string): key is Direction {
  return key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown";
}

export interface Target {
  id: string;
  row: string;
  action: string;
  group?: string | undefined;
  selected?: boolean;
  pane?: string | undefined;
  paneRoot?: boolean;
}

export function destination<T extends Target>(targets: readonly T[], origin: T, key: Direction) {
  if (!origin.pane) return inRows(targets, origin, key);
  const samePane = targets.filter((target) => target.pane === origin.pane);
  const inPane = targets.filter(
    (target) =>
      !target.pane ||
      (target.pane === origin.pane &&
        (!target.paneRoot || target === origin || samePane.length === 1)),
  );
  return inRows(inPane, origin, key) ?? acrossPanes(targets, origin, key);
}

function acrossPanes<T extends Target>(targets: readonly T[], origin: T, key: Direction) {
  if (origin.pane === "sidebar" && key === "ArrowRight") {
    const content = targets.filter((target) => target.pane === "content");
    return content.find((target) => !target.paneRoot) ?? content[0];
  }
  if (origin.pane === "content" && key === "ArrowLeft")
    return targets.find((target) => target.pane === "sidebar" && target.selected);
}

function inRows<T extends Target>(targets: readonly T[], origin: T, key: Direction) {
  const rows = new Map<string, T[]>();
  for (const target of targets) {
    const row = rows.get(target.row) ?? [];
    row.push(target);
    rows.set(target.row, row);
  }
  const siblings = rows.get(origin.row) ?? [];
  if (key === "ArrowLeft" || key === "ArrowRight") {
    return siblings[siblings.indexOf(origin) + (key === "ArrowLeft" ? -1 : 1)];
  }
  const order = [...rows.keys()];
  const row = rows.get(order[order.indexOf(origin.row) + (key === "ArrowUp" ? -1 : 1)] ?? "") ?? [];
  const group = row.filter((target) => target.group === origin.group);
  const candidates = group.length ? group : row;
  return (
    candidates.find((target) => target.selected) ??
    candidates.find((target) => target.action === origin.action) ??
    candidates[0]
  );
}
