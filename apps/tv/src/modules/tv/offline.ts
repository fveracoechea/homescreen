import snapshot from "./selection-snapshot.json";
import { WatchGuide, type WatchAvailability } from "../watch-guide/main";
import type { LiveShowDetails } from "../media-catalog/main";

interface Lookup {
  id: string | undefined;
  region?: string | undefined;
}
const seasonSummaries: LiveShowDetails["show"]["seasonSummaries"] = [];

export const offline = {
  shows: snapshot.shows,
  retrieved: snapshot.retrieved,
  find(input: Lookup) {
    const { id, region: code } = input;
    if (!id || !/^[1-9]\d*$/.test(id)) return;
    const show = snapshot.shows.find((entry) => String(entry.id) === id);
    const region = WatchGuide.region({ code });
    if (!show || !region) return;
    const providers: Record<string, WatchAvailability | null> = show.providers;
    return {
      show: {
        ...show,
        originalLanguage: null,
        certification: null,
        seasonSummaries,
      },
      region,
      availability: providers[region.code] ?? null,
    };
  },
};
