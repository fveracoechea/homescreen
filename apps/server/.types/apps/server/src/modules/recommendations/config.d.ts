import { z } from "zod";
declare const configuration: z.ZodObject<{
    origin: z.ZodURL;
    accountId: z.ZodString;
    credentials: z.ZodObject<{
        TMDB_API_ACCESS_TOKEN: z.ZodString;
        TMDB_API_KEY: z.ZodString;
    }, z.core.$strict>;
    ttlMs: z.ZodDefault<z.ZodInt>;
    capacity: z.ZodDefault<z.ZodInt>;
    totalMs: z.ZodDefault<z.ZodInt>;
    bodyMs: z.ZodDefault<z.ZodInt>;
    maxBytes: z.ZodDefault<z.ZodInt>;
    ca: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export type RecommendationSettings = z.output<typeof configuration>;
export declare const config: {
    parse(input: unknown): {
        origin: string;
        accountId: string;
        credentials: {
            TMDB_API_ACCESS_TOKEN: string;
            TMDB_API_KEY: string;
        };
        ttlMs: number;
        capacity: number;
        totalMs: number;
        bodyMs: number;
        maxBytes: number;
        ca?: string | undefined;
    };
};
export {};
