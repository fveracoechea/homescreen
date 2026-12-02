import type { z } from "zod";
import type { HostSettings } from "../config/main";
import { statusOutput } from "@homescreen/contracts/home-status/schemas";
export interface StatusReadInput {
    settings: Pick<HostSettings, "entities" | "upstream">;
    key: string;
    signal?: AbortSignal | undefined;
}
export declare const HomeStatus: {
    fetch: import("@better-fetch/fetch").BetterFetch<{
        schema: {
            schema: {
                "@get/status/:key": {
                    params: z.ZodObject<{
                        key: z.ZodLiteral<"primary">;
                    }, z.core.$strict>;
                    query: z.ZodObject<{}, z.core.$strict>;
                    output: z.ZodDiscriminatedUnion<[z.ZodObject<{
                        availability: z.ZodLiteral<"available">;
                        state: z.ZodString;
                    }, z.core.$strict>, z.ZodObject<{
                        availability: z.ZodLiteral<"unavailable">;
                    }, z.core.$strict>], "availability">;
                };
            };
            config: {
                strict: true;
            };
        };
        throw: true;
        retry: number;
    }, unknown, unknown, {
        schema: {
            "@get/status/:key": {
                params: z.ZodObject<{
                    key: z.ZodLiteral<"primary">;
                }, z.core.$strict>;
                query: z.ZodObject<{}, z.core.$strict>;
                output: z.ZodDiscriminatedUnion<[z.ZodObject<{
                    availability: z.ZodLiteral<"available">;
                    state: z.ZodString;
                }, z.core.$strict>, z.ZodObject<{
                    availability: z.ZodLiteral<"unavailable">;
                }, z.core.$strict>], "availability">;
            };
        };
        config: {
            strict: true;
        };
    }>;
    read(input: StatusReadInput): Promise<z.output<typeof statusOutput>>;
};
