import { z } from "zod";
import { hostConfiguration } from "./validation";
export type HostSettings = z.output<typeof hostConfiguration>;
export type Settings = ReturnType<typeof Config.parse>;
export declare const Config: {
    read(): {
        host: {
            hostname: "127.0.0.1";
            port: number;
            ingressMs: number;
            socketMs: number;
            tls: {
                key: string;
                cert: string;
            };
            credentials: {
                id: string;
                sha256: string;
            }[];
            origins: string[];
            entities: {
                primary: string;
            };
            upstream: {
                origin: string;
                token: string;
                ca?: string | undefined;
                totalMs: number;
                bodyMs: number;
            };
        };
        action: {
            origin: string;
            token: string;
            entity: "input_button.synthetic_primary";
            totalMs: number;
            bodyMs: number;
            ca?: string | undefined;
        } | undefined;
        recommendations: {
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
        } | undefined;
    };
    parse(input: unknown): {
        host: {
            hostname: "127.0.0.1";
            port: number;
            ingressMs: number;
            socketMs: number;
            tls: {
                key: string;
                cert: string;
            };
            credentials: {
                id: string;
                sha256: string;
            }[];
            origins: string[];
            entities: {
                primary: string;
            };
            upstream: {
                origin: string;
                token: string;
                ca?: string | undefined;
                totalMs: number;
                bodyMs: number;
            };
        };
        action: {
            origin: string;
            token: string;
            entity: "input_button.synthetic_primary";
            totalMs: number;
            bodyMs: number;
            ca?: string | undefined;
        } | undefined;
        recommendations: {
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
        } | undefined;
    };
    parseCredentials(input: unknown): {
        id: string;
        sha256: string;
    }[];
};
