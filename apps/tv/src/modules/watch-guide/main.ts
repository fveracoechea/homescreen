import { Options } from "./options";
import { Country } from "./country";
import snapshot from "./snapshot.json";
import type { z } from "zod";
import type { watchAvailability } from "./schemas";

export type WatchAvailability = z.infer<typeof watchAvailability>;
const logos: Readonly<Record<string, string>> = snapshot.logos;

/** Country choices and public provider attribution shared by movies and television. */
export const WatchGuide = {
  regions: snapshot.regions,
  retrieved: snapshot.retrieved,
  region(input: { code?: string | undefined }) {
    const { code = "US" } = input;
    return snapshot.regions.find((region) => region.code === code);
  },
  logo(path: string | null) {
    return path ? logos[path] : undefined;
  },
  UI: { Options, Country },
};
