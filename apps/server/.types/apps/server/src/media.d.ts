export declare const mediaApp: import("hono/hono-base").HonoBase<{}, {
    "/media/discovery": {
        $get: {
            output: {
                error: string;
            };
            outputFormat: "json";
            status: 400;
            input: {
                query: {
                    section: string | string[];
                    category: "today" | "week";
                    region: "CA" | "GB" | "US";
                } | {
                    section: string | string[];
                    category: "popular" | "rent" | "streaming" | "theaters" | "tv";
                    region: "CA" | "GB" | "US";
                } | {
                    section: string | string[];
                    category: "rent" | "streaming" | "theaters" | "tv";
                    region: "CA" | "GB" | "US";
                };
            };
        } | {
            output: {
                source: "live";
                items: {
                    id: number;
                    title: string;
                    overview: string;
                    year: string;
                    artwork: string | null;
                    poster: string | null;
                    kind: "movie" | "tv";
                    trailer: {
                        key: string;
                        name: string;
                    } | null;
                }[];
            };
            outputFormat: "json";
            status: import("hono/utils/http-status").ContentfulStatusCode;
            input: {
                query: {
                    section: string | string[];
                    category: "today" | "week";
                    region: "CA" | "GB" | "US";
                } | {
                    section: string | string[];
                    category: "popular" | "rent" | "streaming" | "theaters" | "tv";
                    region: "CA" | "GB" | "US";
                } | {
                    section: string | string[];
                    category: "rent" | "streaming" | "theaters" | "tv";
                    region: "CA" | "GB" | "US";
                };
            };
        };
    };
} & {
    "/media/catalog": {
        $get: {
            output: {
                error: string;
            };
            outputFormat: "json";
            status: 400;
            input: {
                query: {
                    category: "popular" | "trending";
                };
            };
        } | {
            output: {
                source: "live";
                items: {
                    id: number;
                    title: string;
                    overview: string;
                    year: string;
                    artwork: string | null;
                    poster: string | null;
                }[];
            };
            outputFormat: "json";
            status: import("hono/utils/http-status").ContentfulStatusCode;
            input: {
                query: {
                    category: "popular" | "trending";
                };
            };
        };
    };
} & {
    "/media/movies/:id": {
        $get: {
            output: {
                error: string;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param: {
                    id: string;
                };
            } & {
                query: {
                    region: "CA" | "GB" | "US";
                };
            };
        } | {
            output: {
                error: string;
            };
            outputFormat: "json";
            status: 400;
            input: {
                param: {
                    id: string;
                };
            } & {
                query: {
                    region: "CA" | "GB" | "US";
                };
            };
        } | {
            output: {
                source: "live";
                film: {
                    id: number;
                    title: string;
                    overview: string;
                    year: string;
                    artwork: string | null;
                    poster: string | null;
                    runtime: number;
                    status: string;
                    tagline: string;
                    releaseDate: string;
                    budget: number | null;
                    originalLanguage: string | null;
                    rating: number | null;
                    votes: number | null;
                    genres: string[];
                    directors: string[];
                    languages: string[];
                    cast: {
                        id: number;
                        name: string;
                        character: string;
                        portrait: string | null;
                    }[];
                    trailers: {
                        key: string;
                        name: string;
                    }[];
                };
                region: "CA" | "GB" | "US";
                availability: {
                    link: string;
                    flatrate: {
                        id: number;
                        name: string;
                        logo: string | null;
                    }[];
                    rent: {
                        id: number;
                        name: string;
                        logo: string | null;
                    }[];
                    buy: {
                        id: number;
                        name: string;
                        logo: string | null;
                    }[];
                    free: {
                        id: number;
                        name: string;
                        logo: string | null;
                    }[];
                    ads: {
                        id: number;
                        name: string;
                        logo: string | null;
                    }[];
                } | null;
            };
            outputFormat: "json";
            status: import("hono/utils/http-status").ContentfulStatusCode;
            input: {
                param: {
                    id: string;
                };
            } & {
                query: {
                    region: "CA" | "GB" | "US";
                };
            };
        };
    };
}, "/media", "/media/movies/:id">;
export type MediaAppType = typeof mediaApp;
