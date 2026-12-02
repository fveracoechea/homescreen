import { z } from "zod";
export declare const credentials: z.ZodArray<z.ZodObject<{
    id: z.ZodString;
    sha256: z.ZodString;
}, z.core.$strict>>;
export declare const hostConfiguration: z.ZodObject<{
    hostname: z.ZodLiteral<"127.0.0.1">;
    port: z.ZodInt;
    ingressMs: z.ZodDefault<z.ZodInt>;
    socketMs: z.ZodDefault<z.ZodInt>;
    tls: z.ZodObject<{
        key: z.ZodString;
        cert: z.ZodString;
    }, z.core.$strict>;
    credentials: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        sha256: z.ZodString;
    }, z.core.$strict>>;
    origins: z.ZodArray<z.ZodUnion<readonly [z.ZodPipe<z.ZodURL, z.ZodString>, z.ZodLiteral<"null">]>>;
    entities: z.ZodObject<{
        primary: z.ZodString;
    }, z.core.$strict>;
    upstream: z.ZodObject<{
        origin: z.ZodPipe<z.ZodURL, z.ZodString>;
        token: z.ZodString;
        ca: z.ZodOptional<z.ZodString>;
        totalMs: z.ZodDefault<z.ZodInt>;
        bodyMs: z.ZodDefault<z.ZodInt>;
    }, z.core.$strict>;
}, z.core.$strict>;
