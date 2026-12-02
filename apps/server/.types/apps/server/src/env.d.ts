export declare class EnvironmentValidationError extends Error {
    readonly _tag = "EnvironmentValidationError";
    readonly name = "EnvironmentValidationError";
}
export declare const Env: Readonly<{
    TMDB_API_ACCESS_TOKEN: string;
    ZIP_CODE?: string | undefined;
    MEDIA_HOST: string;
    MEDIA_PORT: number;
}>;
