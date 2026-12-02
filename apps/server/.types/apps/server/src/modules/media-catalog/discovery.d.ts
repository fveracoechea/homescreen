import { z } from "zod";
import { DiscoveryQuery } from "@homescreen/contracts/media-catalog/schemas";
interface DiscoveryRequest {
    signal: AbortSignal;
}
type DiscoveryInput = z.output<typeof DiscoveryQuery> & DiscoveryRequest;
export declare function discovery(input: DiscoveryInput): Promise<{
    source: "live";
    items: {
        id: number;
        title: string;
        overview: string;
        year: string;
        artwork: string | null;
        poster: string | null;
        kind: "movie" | "tv";
        trailer: {
            key: string;
            name: string;
        } | null;
    }[];
}>;
export {};
