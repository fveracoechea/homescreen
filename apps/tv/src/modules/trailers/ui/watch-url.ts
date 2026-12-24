export function watchUrl(key: string) {
  if (!/^[A-Za-z0-9_-]{11}$/.test(key)) return;
  return `https://www.youtube.com/watch?v=${key}`;
}
