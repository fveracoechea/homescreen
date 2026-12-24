import { expect, test } from "bun:test";
import { destination } from "./direction";

const a = { id: "a", row: "shell", action: "overview" };
const b = { id: "b", row: "shell", action: "settings" };
const c = { id: "c", row: "first", action: "remove" };
const d = { id: "d", row: "second", action: "earlier" };
const e = { id: "e", row: "second", action: "remove" };
const targets = [a, b, c, d, e];

test("left and right traverse only siblings and stop at each edge", () => {
  expect(destination(targets, a, "ArrowRight")).toBe(b);
  expect(destination(targets, b, "ArrowLeft")).toBe(a);
  expect(destination(targets, a, "ArrowLeft")).toBeUndefined();
  expect(destination(targets, b, "ArrowRight")).toBeUndefined();
  expect(destination(targets, c, "ArrowRight")).toBeUndefined();
});

test("adjacent rows retain an action or use their first available control", () => {
  expect(destination(targets, c, "ArrowDown")).toBe(e);
  expect(destination(targets, e, "ArrowUp")).toBe(c);
  expect(destination(targets, b, "ArrowDown")).toBe(c);
  expect(destination(targets, c, "ArrowUp")).toBe(a);
  expect(destination(targets, a, "ArrowUp")).toBeUndefined();
  expect(destination(targets, d, "ArrowDown")).toBeUndefined();
  expect(destination([], a, "ArrowDown")).toBeUndefined();
});

test("vertical movement stays in its column when an edge disables the matching action", () => {
  const availableFirst = { id: "available-first", row: "first", action: "pin", group: "available" };
  const availableSecond = {
    id: "available-second",
    row: "second",
    action: "pin",
    group: "available",
  };
  const pinnedFirst = { id: "pinned-first", row: "first", action: "later", group: "pinned" };
  const pinnedSecond = { id: "pinned-second", row: "second", action: "earlier", group: "pinned" };
  const columns = [availableFirst, availableSecond, pinnedFirst, pinnedSecond];
  expect(destination(columns, pinnedSecond, "ArrowUp")).toBe(pinnedFirst);
  expect(destination(columns, pinnedFirst, "ArrowDown")).toBe(pinnedSecond);
  expect(destination(columns, availableFirst, "ArrowDown")).toBe(availableSecond);
  expect(destination(columns, availableFirst, "ArrowRight")).toBe(pinnedFirst);
  expect(destination(columns, pinnedFirst, "ArrowLeft")).toBe(availableFirst);
});
