export declare const mediaApp: import("hono/hono-base").HonoBase<{}, {
    "/media/weather": {
        $get: {
            output: {
                weather: {
                    temperatureF: number;
                    conditionCode: number;
                    isDay: boolean;
                    timeZone: string;
                    hourly: {
                        timestamp: number;
                        temperatureF: number;
                        humidityPercent: number | null;
                        conditionCode?: number | undefined;
                        isDay?: boolean | undefined;
                    }[];
                    nextDays: {
                        date: string;
                        highF: number;
                        lowF: number;
                        conditionCode: number;
                    }[];
                } | null;
            };
            outputFormat: "json";
            status: import("hono/utils/http-status").ContentfulStatusCode;
            input: {};
        } | {
            output: {
                error: string;
            };
            outputFormat: "json";
            status: 503;
            input: {};
        };
    };
} & {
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
    "/media/tv/:id": {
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
                show: {
                    id: number;
                    title: string;
                    overview: string;
                    year: string;
                    artwork: string | null;
                    poster: string | null;
                    originalTitle?: string | undefined;
                    productionCompanies?: string[] | undefined;
                    productionCountries?: string[] | undefined;
                    status: string;
                    tagline: string;
                    originalLanguage: string | null;
                    rating: number | null;
                    certification: string | null;
                    votes: number | null;
                    genres: string[];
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
                    firstAirDate: string;
                    creators: string[];
                    networks?: string[] | undefined;
                    runtimes: number[];
                    seasons: number | null;
                    episodes: number | null;
                    seasonSummaries: {
                        id: number;
                        number: number;
                        title: string;
                        airDate: string | null;
                        episodes: number | null;
                        overview: string;
                        poster: string | null;
                    }[];
                };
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
                    originalTitle?: string | undefined;
                    productionCompanies?: string[] | undefined;
                    productionCountries?: string[] | undefined;
                    status: string;
                    tagline: string;
                    originalLanguage: string | null;
                    rating: number | null;
                    certification: string | null;
                    votes: number | null;
                    genres: string[];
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
                    runtime: number;
                    releaseDate: string;
                    budget: number | null;
                    revenue?: number | null | undefined;
                    directors: string[];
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
