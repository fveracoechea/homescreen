import { z } from "zod";

export const upstreamRoutes = {
  "@get/api/states/:entity": {
    params: z.strictObject({ entity: z.string() }),
    output: z.strictObject({ entity_id: z.string(), state: z.string().min(1).max(256) }),
  },
};
