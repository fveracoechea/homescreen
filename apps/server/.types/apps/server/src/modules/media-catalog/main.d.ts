import { z } from "zod";
import { CatalogQuery, DiscoveryQuery } from "@homescreen/contracts/media-catalog/schemas";
interface CatalogInput {
    category: z.input<typeof CatalogQuery>["category"];
    signal: AbortSignal;
}
interface FilmInput {
    id: string;
    region?: string;
    signal: AbortSignal;
}
export declare const MediaCatalog: {
    show(input: FilmInput): Promise<{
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
    }>;
    discovery(input: z.input<typeof DiscoveryQuery> & {
        signal: AbortSignal;
    }): Promise<{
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
    }>;
    catalog(input: CatalogInput): Promise<{
        source: "live";
        items: {
            id: number;
            title: string;
            overview: string;
            year: string;
            artwork: string | null;
            poster: string | null;
        }[];
    }>;
    film(input: FilmInput): Promise<{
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
    }>;
};
export {};
