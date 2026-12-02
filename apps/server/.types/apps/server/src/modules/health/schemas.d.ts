import { z } from "zod";
export declare const healthOutput: z.ZodObject<{
    availability: z.ZodLiteral<"available">;
    version: z.ZodLiteral<1>;
}, z.core.$strict>;
export declare const healthRoutes: {
    "@get/health": {
        query: z.ZodObject<{}, z.core.$strict>;
        output: z.ZodObject<{
            availability: z.ZodLiteral<"available">;
            version: z.ZodLiteral<1>;
        }, z.core.$strict>;
    };
};
