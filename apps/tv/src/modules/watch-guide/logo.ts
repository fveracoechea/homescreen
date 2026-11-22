export function logo(path: string | null) {
  if (!path) return;
  return /^https:\/\/image\.tmdb\.org\/t\/p\/w185\/[A-Za-z0-9]+\.(jpg|png|webp)$/.test(path)
    ? path
    : undefined;
}
