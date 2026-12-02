import type { InferOptions } from "@better-fetch/fetch";
import type { TransportConfig } from "../http/main";
import { statusRoutes } from "@homescreen/contracts/home-status/schemas";
type StatusRoute = keyof typeof statusRoutes;
type StatusOptions = Pick<InferOptions<(typeof statusRoutes)[StatusRoute], StatusRoute>, "params" | "query" | "signal">;
export interface StatusReadInput {
    route: StatusRoute;
    options: StatusOptions;
}
export interface StatusClientInput extends TransportConfig {
    token: string;
}
export declare function createStatusClient(input: StatusClientInput): (input: StatusReadInput) => Promise<{
    availability: "available";
    state: string;
} | {
    availability: "unavailable";
}>;
export {};
