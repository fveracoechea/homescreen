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
