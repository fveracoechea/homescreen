import type { Settings } from "./modules/config/main";
export declare function startServer(settings: Settings): Promise<{
    server: {
        url: URL;
        port: number;
        stop(_force?: boolean): Promise<void>;
    };
    replaceCredentials: (input: unknown) => void;
}>;
