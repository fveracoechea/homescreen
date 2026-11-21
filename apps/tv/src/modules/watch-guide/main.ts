import { Options, Attribution } from "./options";
import { Country } from "./country";
import snapshot from "./snapshot.json";
import { logo } from "./logo";

interface Provider {
  id: number;
  name: string;
  logo: string | null;
}
export interface WatchAvailability {
  link: string;
  flatrate: Provider[];
  rent: Provider[];
  buy: Provider[];
  free: Provider[];
  ads: Provider[];
}

/** Country choices and public provider attribution shared by movies and television. */
export const WatchGuide = {
  regions: snapshot.regions,
  retrieved: snapshot.retrieved,
  region(input: { code?: string | undefined }) {
    const { code = "US" } = input;
    return snapshot.regions.find((region) => region.code === code);
  },
  logo,
  UI: { Options, Attribution, Country },
};
