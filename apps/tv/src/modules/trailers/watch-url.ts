import { z } from "zod";

const keySchema = z.string().regex(/^[A-Za-z0-9_-]{11}$/);

export function watchUrl(key: string) {
  if (!keySchema.safeParse(key).success) return;
  return `https://www.youtube.com/watch?v=${key}`;
}
