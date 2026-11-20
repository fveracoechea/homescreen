import snapshot from "./snapshot.json";

const logos: Readonly<Record<string, string>> = snapshot.logos;
export function logo(path: string | null) {
  if (!path) return;
  return (
    logos[path] ??
    (/^https:\/\/image\.tmdb\.org\/t\/p\/w185\/[A-Za-z0-9]+\.(jpg|png|webp)$/.test(path)
      ? path
      : undefined)
  );
}
