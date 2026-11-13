export const favorites = ["Netflix", "YouTube", "Prime Video", "Disney+", "Plex", "HDMI 1"];
export const rowNames = ["Tonight's films", "Series to explore", "Something different"];
const titles = [
  "The quiet coast",
  "Distant signals",
  "After the rain",
  "Northbound",
  "Night garden",
  "Open water",
  "The long way",
  "Small hours",
  "Another sky",
  "Wild country",
  "Still life",
  "Last light",
];

export const recommendations = rowNames.map((name, row) => ({
  name,
  titles: titles.map((title, column) => {
    const hue = (row * 80 + column * 29 + 190) % 360;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"><rect width="240" height="320" fill="hsl(${hue},30%,24%)"/><circle cx="${40 + column * 13}" cy="120" r="70" fill="hsl(${hue},35%,48%)"/><path d="M0 280L120 150L240 280V320H0" fill="hsl(${hue},25%,14%)"/></svg>`;
    return {
      id: `${row}-${column}`,
      title,
      year: 2020 + (column % 6),
      poster: `data:image/svg+xml,${encodeURIComponent(svg)}`,
    };
  }),
}));

export const home = {
  revision: 0,
  lights: true,
  temperature: 21,
  scene: "Evening",
  connected: true,
};
