import { z } from "zod";
declare const configuration: z.ZodObject<{
    origin: z.ZodURL;
    token: z.ZodString;
    entity: z.ZodLiteral<"input_button.synthetic_primary">;
    totalMs: z.ZodDefault<z.ZodInt>;
    bodyMs: z.ZodDefault<z.ZodInt>;
    ca: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export type ActionSettings = z.output<typeof configuration>;
export declare const config: {
    parse(input: unknown): {
        origin: string;
        token: string;
        entity: "input_button.synthetic_primary";
        totalMs: number;
        bodyMs: number;
        ca?: string | undefined;
    };
};
export {};
