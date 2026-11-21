export interface Favorite {
  name: string;
  appId: string;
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
  if (
    !name ||
    name.length > 80 ||
    /\p{Cc}/u.test(name) ||
    !appId ||
    appId.length > 256 ||
    /[\s\p{Cc}]/u.test(appId)
  )
    throw new Error("Invalid pinned app");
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
