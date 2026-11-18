import { z } from "zod";

const provider = z.object({ id: z.number(), name: z.string(), logo: z.string().nullable() });
export const watchAvailability = z.object({
  link: z.url(),
  flatrate: z.array(provider),
  rent: z.array(provider),
  buy: z.array(provider),
  free: z.array(provider),
  ads: z.array(provider),
});
