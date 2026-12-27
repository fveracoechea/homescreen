export const settingsDestinations = [
  { path: "/settings", label: "Pinned apps", row: "settings-pinned-apps" },
  { path: "/settings/tv", label: "TV", row: "settings-tv" },
  { path: "/settings/credits", label: "Credits", row: "settings-credits" },
] as const;

export function settingsDestination(path: string) {
  return settingsDestinations.find((destination) => destination.path === path);
}
