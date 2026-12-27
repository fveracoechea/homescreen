import { expect, test } from "bun:test";
import { Inventory } from "./inventory";

test("preview inventory is explicitly not a TV installation claim", () => {
  expect(Inventory.preview.availability).toBe("preview");
  expect(Inventory.preview.apps).toHaveLength(11);
  expect(Inventory.note(Inventory.preview)).toContain("Preview apps");
  expect(Inventory.note(Inventory.preview)).toContain("unsupported");
});

test("the injected read validates unique bounded app identities and forwards cancellation", async () => {
  const controller = new AbortController();
  const data = {
    availability: "available" as const,
    apps: [{ name: "Netflix", appId: "netflix" }],
  };
  const result = await Inventory.read({
    reader: {
      scope: "fixture",
      async read({ signal }) {
        expect(signal).toBe(controller.signal);
        return data;
      },
    },
    signal: controller.signal,
  });
  expect(result).toEqual(data);
  for (const apps of [
    [{ name: "", appId: "bad" }],
    [{ name: "A", appId: "bad id" }],
    [{ name: "A", appId: "a", icon: "file:///private/app.png" }],
    [{ name: "A", appId: "a", icon: "https://evil.invalid/tracker" }],
    [
      { name: "A", appId: "a" },
      { name: "B", appId: "a" },
    ],
    Array.from({ length: 513 }, (_, index) => ({ name: "A", appId: `a${index}` })),
  ]) {
    const rejected = await Inventory.read({
      reader: {
        scope: "invalid",
        async read() {
          return { availability: "available", apps };
        },
      },
      signal: controller.signal,
    }).then(
      () => false,
      () => true,
    );
    expect(rejected).toBe(true);
  }
});

test("unavailable inventory states never mean an app is uninstalled", async () => {
  for (const availability of ["unsupported", "unconfigured", "denied"] as const) {
    const result = await Inventory.read({
      reader: {
        scope: availability,
        async read() {
          return { availability };
        },
      },
      signal: new AbortController().signal,
    });
    expect(result).toEqual({ availability });
    expect(Inventory.note(result)).not.toContain("uninstalled");
  }
  expect(Inventory.note({ availability: "loading" })).toContain("Reading");
  expect(Inventory.note({ availability: "error" })).toContain("could not be read");
});

test("columns search names only, exclude pinned IDs and retain configured names and order", () => {
  const favorites = [
    { name: "My Netflix", appId: "netflix" },
    { name: "Unknown", appId: "old" },
  ];
  const available = Inventory.available({
    inventory: Inventory.preview,
    favorites,
    search: "  P  ",
  });
  expect(available.map((app) => app.name)).toEqual(["Peacock", "Prime Video", "Spotify"]);
  expect(
    Inventory.available({ inventory: Inventory.preview, favorites, search: "demo.apple" }),
  ).toEqual([]);
  expect(
    Inventory.available({ inventory: Inventory.preview, favorites, search: "" }).map(
      (app) => app.name,
    ),
  ).toEqual([
    "Aurora",
    "HBO Max",
    "Homebrew Channel",
    "LG Content Store",
    "Peacock",
    "Prime Video",
    "Spotify",
    "Twitch",
    "ViX",
    "YouTube",
  ]);
  expect(favorites).toEqual([
    { name: "My Netflix", appId: "netflix" },
    { name: "Unknown", appId: "old" },
  ]);
});

test("cancellation rejects late data even when an injected reader ignores the signal", async () => {
  const controller = new AbortController();
  let reads = 0;
  let complete: (value: unknown) => void = () => {};
  const result = Inventory.read({
    reader: {
      scope: "late",
      read() {
        reads += 1;
        return new Promise((resolve) => {
          complete = resolve;
        });
      },
    },
    signal: controller.signal,
  }).then(
    () => false,
    () => true,
  );
  controller.abort();
  complete({ availability: "available", apps: [{ name: "Late", appId: "late" }] });
  expect(await result).toBe(true);
  const aborted = await Inventory.read({
    reader: {
      scope: "aborted",
      async read() {
        reads += 1;
        return {};
      },
    },
    signal: controller.signal,
  }).then(
    () => false,
    () => true,
  );
  expect(aborted).toBe(true);
  expect(reads).toBe(1);
});

test("equal display names retain distinct identities, including localized titles", async () => {
  const inventory = await Inventory.read({
    reader: {
      scope: "localized",
      async read() {
        return {
          availability: "available",
          apps: [
            { name: "Música", appId: "music.a" },
            { name: "Música", appId: "music.b" },
          ],
        };
      },
    },
    signal: new AbortController().signal,
  });
  expect(
    Inventory.available({
      inventory,
      favorites: [{ name: "My music", appId: "music.a" }],
      search: "MÚS",
    }),
  ).toEqual([{ name: "Música", appId: "music.b" }]);
});
