import { Options } from "./options";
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

/** Provider listings shared by movies and television. */
export const WatchGuide = {
  logo,
  UI: { Options },
};
