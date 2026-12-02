import type { ListenInput } from "./listener";
import type { AccessInput, AccessState } from "./state";
export type { AccessState } from "./state";
type AdmissionStatus = 200 | 204 | 401 | 403 | 404 | 405 | 413 | 431;
export declare const Access: {
    prepare(input: AccessInput): AccessState;
    admit(state: AccessState, request: Request): {
        status: AdmissionStatus;
        headers: Headers;
    };
    replaceCredentials(state: AccessState, input: unknown): void;
    listen(input: ListenInput): Promise<{
        url: URL;
        port: number;
        stop(_force?: boolean): Promise<void>;
    }>;
};
