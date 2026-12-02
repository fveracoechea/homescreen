import type { IncomingMessage, ServerResponse } from "node:http";
interface DispatchInput {
    fetch: (request: Request) => Response | Promise<Response>;
    incoming: IncomingMessage;
    outgoing: ServerResponse;
}
export declare function dispatch(input: DispatchInput): Promise<void>;
export {};
