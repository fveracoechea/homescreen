export const settingsDestinations = [
  { path: "/settings", label: "Pinned apps", row: "settings-pinned-apps", icon: "pin" },
  { path: "/settings/tv", label: "TV", row: "settings-tv", icon: "tv" },
  { path: "/settings/credits", label: "Credits", row: "settings-credits", icon: "info" },
] as const;

export function settingsDestination(path: string) {
  return settingsDestinations.find((destination) => destination.path === path);
}
