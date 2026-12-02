import type { HostSettings } from "../config/main";
interface UpstreamInput {
    settings: HostSettings["upstream"];
    entity: string;
    signal?: AbortSignal | undefined;
}
export declare function readUpstream(input: UpstreamInput): Promise<{
    entity_id: string;
    state: string;
}>;
export {};
