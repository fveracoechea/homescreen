import { z } from "zod";
import type { FetchEsque } from "@better-fetch/fetch";
declare const transportConfig: z.ZodObject<{
    origin: z.ZodPipe<z.ZodURL, z.ZodString>;
    totalMs: z.ZodDefault<z.ZodInt>;
    bodyMs: z.ZodDefault<z.ZodInt>;
    maxSuccessBytes: z.ZodDefault<z.ZodInt>;
    maxErrorBytes: z.ZodDefault<z.ZodInt>;
    ca: z.ZodOptional<z.ZodString>;
    postPath: z.ZodOptional<z.ZodLiteral<"/api/services/input_button/press">>;
}, z.core.$strict>;
export type TransportConfig = z.input<typeof transportConfig>;
export declare const Http: {
    /** Binds transport authority and limits without sharing per-request cancellation. */
    createTransport(config: TransportConfig): FetchEsque;
};
export {};
