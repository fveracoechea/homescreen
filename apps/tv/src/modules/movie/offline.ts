import { z } from "zod";
import selection from "./selection-snapshot.json";
import details from "./details-snapshot.json";
import { WatchGuide, type WatchAvailability } from "../watch-guide/main";

const identifier = z.string().regex(/^[1-9]\d*$/);
const regions = WatchGuide.regions;
const byId = new Map(details.movies.map((movie) => [movie.id, movie]));
const films = selection.movies.map((film) => {
  const detail = byId.get(film.id);
  if (!detail) throw new Error("Missing offline film snapshot");
  return { budget: null, originalLanguage: null, ...film, ...detail };
});

interface Lookup {
  id: string | undefined;
  region?: string | undefined;
}

/** Deterministic public snapshots. No credentials, location inference, or live reads. */
export const offline = {
  films,
  regions,
  retrieved: details.retrieved,
  artworkRetrieved: selection.retrieved,
  find(input: Lookup) {
    const { id, region: code = "US" } = input;
    if (!identifier.safeParse(id).success) return;
    const region = regions.find((entry) => entry.code === code);
    const film = films.find((entry) => String(entry.id) === id);
    if (!film?.cast || !region) return;
    const providers: Record<string, WatchAvailability | null> = film.providers;
    return { film, region, availability: providers[region.code] ?? null };
  },
};
