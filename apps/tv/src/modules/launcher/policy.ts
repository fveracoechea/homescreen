export interface Favorite {
  name: string;
  appId: string;
}

export function favoriteFieldErrors(input: Favorite) {
  const name = input.name.trim();
  const appId = input.appId.trim();
  return {
    name:
      !name || name.length > 80 || /\p{Cc}/u.test(name)
        ? "Display name must be 1-80 characters."
        : undefined,
    appId:
      !appId || appId.length > 256 || /[\s\p{Cc}]/u.test(appId)
        ? "App ID must be 1-256 characters without whitespace or controls."
        : undefined,
  };
}

export function parseFavorite(input: unknown): Favorite {
  if (
    !input ||
    typeof input !== "object" ||
    Object.keys(input).length !== 2 ||
    !("name" in input) ||
    typeof input.name !== "string" ||
    !("appId" in input) ||
    typeof input.appId !== "string"
  )
    throw new Error("Invalid pinned app");
  const name = input.name.trim();
  const appId = input.appId.trim();
  const fields = favoriteFieldErrors({ name, appId });
  if (fields.name || fields.appId) throw new Error("Invalid pinned app");
  return { name, appId };
}

export function parseFavorites(input: unknown) {
  if (
    !input ||
    typeof input !== "object" ||
    Object.keys(input).length !== 2 ||
    !("version" in input) ||
    input.version !== 1 ||
    !("favorites" in input) ||
    !Array.isArray(input.favorites) ||
    input.favorites.length > 32
  )
    throw new Error("Invalid pinned apps");
  const favorites = input.favorites.map(parseFavorite);
  if (new Set(favorites.map((favorite) => favorite.appId)).size !== favorites.length)
    throw new Error("Duplicate pinned app");
  return { version: 1, favorites };
}

export function parsePreferences(input: unknown) {
  if (input && typeof input === "object" && "version" in input && input.version === 2) {
    if (
      Object.keys(input).length !== 3 ||
      !("favorites" in input) ||
      !("customApps" in input) ||
      !Array.isArray(input.customApps) ||
      input.customApps.length > 128
    )
      throw new Error("Invalid custom apps");
    const { favorites } = parseFavorites({ version: 1, favorites: input.favorites });
    const customApps = input.customApps.map(parseFavorite);
    if (new Set(customApps.map((app) => app.appId)).size !== customApps.length)
      throw new Error("Duplicate custom app");
    return { favorites, customApps };
  }
  return { favorites: parseFavorites(input).favorites, customApps: [] };
}
