import snapshot from "./selection-snapshot.json";
import { WatchGuide, type WatchAvailability } from "../watch-guide/main";

interface Lookup {
  id: string | undefined;
  region?: string | undefined;
}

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
    return { show, region, availability: providers[region.code] ?? null };
  },
};
