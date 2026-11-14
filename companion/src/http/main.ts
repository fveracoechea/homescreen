import { transport } from "./transport";

export type { TransportConfig } from "./transport";

export const Http = { createTransport: transport.create };
