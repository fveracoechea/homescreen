import { Options } from "./options";
import { logo } from "./logo";

interface Provider {
  id: number;
  name: string;
  logo: string | null;
}
export interface WatchAvailability {
  link: string;
  flatrate: readonly Provider[];
  rent: readonly Provider[];
  buy: readonly Provider[];
  free: readonly Provider[];
  ads: readonly Provider[];
}

/** Provider listings shared by movies and television. */
export const WatchGuide = {
  logo,
  UI: { Options },
};
