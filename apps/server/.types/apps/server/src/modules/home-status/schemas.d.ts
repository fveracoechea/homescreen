import { z } from "zod";
export declare const upstreamRoutes: {
    "@get/api/states/:entity": {
        params: z.ZodObject<{
            entity: z.ZodString;
        }, z.core.$strict>;
        output: z.ZodObject<{
            entity_id: z.ZodString;
            state: z.ZodString;
        }, z.core.$strict>;
    };
};
