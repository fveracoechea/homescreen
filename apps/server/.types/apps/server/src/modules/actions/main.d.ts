import type { z } from "zod";
import { type ActionSettings } from "./config";
import { actionOutput } from "./schemas";
export type { ActionSettings } from "./config";
export interface ActionInput {
    settings: ActionSettings | undefined;
    request: Request;
    isCurrent: () => boolean;
}
export declare const Actions: {
    execute(input: ActionInput): Promise<z.output<typeof actionOutput>>;
    parseConfig(input: unknown): {
        origin: string;
        token: string;
        entity: "input_button.synthetic_primary";
        totalMs: number;
        bodyMs: number;
        ca?: string | undefined;
    };
};
