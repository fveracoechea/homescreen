import type { HostSettings } from "../config/main";
export interface AccessInput extends Pick<HostSettings, "credentials" | "origins"> {
    readPaths?: readonly string[];
    actionPath?: "/actions/synthetic-press";
}
export interface AccessState {
    credentials: HostSettings["credentials"];
    readonly origins: ReadonlySet<string>;
    readonly readPaths: ReadonlySet<string>;
    readonly actionPath: AccessInput["actionPath"];
}
