import { z } from "zod";
export declare const actionRequest: z.ZodObject<{
    method: z.ZodLiteral<"POST">;
    path: z.ZodLiteral<"/actions/synthetic-press">;
    query: z.ZodRecord<z.ZodString, z.ZodNever>;
    body: z.ZodNull;
}, z.core.$strict>;
export declare const actionOutput: z.ZodObject<{
    outcome: z.ZodEnum<{
        accepted: "accepted";
        not_submitted: "not_submitted";
        unknown: "unknown";
    }>;
}, z.core.$strict>;
export declare const actionRoutes: {
    "@post/actions/synthetic-press": {
        input: z.ZodUndefined;
        query: z.ZodRecord<z.ZodString, z.ZodNever>;
        output: z.ZodObject<{
            outcome: z.ZodEnum<{
                accepted: "accepted";
                not_submitted: "not_submitted";
                unknown: "unknown";
            }>;
        }, z.core.$strict>;
    };
};
export declare const pressInput: z.ZodObject<{
    entity_id: z.ZodLiteral<"input_button.synthetic_primary">;
}, z.core.$strict>;
export declare const pressRoutes: {
    "@post/api/services/input_button/press": {
        input: z.ZodObject<{
            entity_id: z.ZodLiteral<"input_button.synthetic_primary">;
        }, z.core.$strict>;
        output: z.ZodTuple<[], null>;
    };
};
