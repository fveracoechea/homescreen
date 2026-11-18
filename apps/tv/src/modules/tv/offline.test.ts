import { expect, test } from "bun:test";
import { offline } from "./offline";

test("TV snapshots validate identifiers, country and series aggregate cast", () => {
  const show = offline.shows[0];
  if (!show) throw new Error("Missing TV snapshot");
  const details = offline.find({ id: String(show.id) });
  expect(details?.region.code).toBe("US");
  expect(details?.show.cast.length).toBeGreaterThan(0);
  expect(details?.show.cast[0]?.character.length).toBeGreaterThan(0);
  expect(details?.show.seasons).toBeGreaterThan(0);
  expect(offline.find({ id: "bad" })).toBeUndefined();
  expect(offline.find({ id: "99999999999" })).toBeUndefined();
  expect(offline.find({ id: String(show.id), region: "xx" })).toBeUndefined();
});
