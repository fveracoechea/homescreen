const destinations = [
  { path: "/settings", label: "Pinned apps", row: "settings-pinned-apps", icon: "pin" },
  { path: "/settings/tv", label: "TV", row: "settings-tv", icon: "tv" },
  { path: "/settings/credits", label: "Credits", row: "settings-credits", icon: "info" },
] as const;

export const settings = {
  destinations,
  destination: (path: string) => destinations.find((destination) => destination.path === path),
};
