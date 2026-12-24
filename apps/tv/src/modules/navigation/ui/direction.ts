export type Direction = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";

export interface Target {
  id: string;
  row: string;
  action: string;
  group?: string | undefined;
  selected?: boolean;
}

export function destination<T extends Target>(targets: readonly T[], origin: T, key: Direction) {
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
