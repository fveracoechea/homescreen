import type { Socket } from "node:net";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { HostSettings } from "../config/main";
export type RequestHandler = (request: IncomingMessage, response: ServerResponse) => Promise<void>;
interface TunnelInput {
    socket: Socket;
    settings: HostSettings;
    directory: string;
    dispatch: RequestHandler;
}
export declare function tunnel(input: TunnelInput): Promise<void>;
export {};
