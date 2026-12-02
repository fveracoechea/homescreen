import type { Settings } from "./modules/config/main";
export type Bindings = ReturnType<typeof createBindings>;
/** Each listener or in-process caller owns independent credentials and cache generations. */
export declare function createBindings(settings: Settings): {
    settings: {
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
    access: import("./modules/access/state").AccessState;
    recommendations: import("./modules/recommendations/main").RecommendationState;
};
export declare function replaceCredentials(bindings: Bindings, input: unknown): void;
