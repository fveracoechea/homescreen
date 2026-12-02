import type { z } from "zod";
import { type RecommendationSettings } from "./config";
import { recommendationOutput } from "./schemas";
export interface RecommendationInput {
    request: Request;
    isCurrent: () => boolean;
}
interface Generation {
    readonly controller: AbortController;
    readonly cache: Map<string, {
        expires: number;
        value: z.output<typeof recommendationOutput>;
    }>;
}
export interface RecommendationState {
    readonly source: RecommendationSettings | undefined;
    generation: Generation;
}
export declare const Recommendations: {
    prepare(settings: RecommendationSettings | undefined): RecommendationState;
    read(state: RecommendationState, input: RecommendationInput): Promise<z.output<typeof recommendationOutput>>;
    retire(state: RecommendationState): void;
    parseConfig(input: unknown): {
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
