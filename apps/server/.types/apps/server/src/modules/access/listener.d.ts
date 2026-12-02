import type { HostSettings } from "../config/main";
import type { RequestHandler } from "./tunnel";
export interface ListenInput {
    settings: HostSettings;
    dispatch: RequestHandler;
}
export declare function listen(input: ListenInput): Promise<{
    url: URL;
    port: number;
    stop(_force?: boolean): Promise<void>;
}>;
