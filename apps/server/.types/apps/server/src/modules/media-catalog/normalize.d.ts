import { z } from "zod";
import type { MovieDetailsResponse as FilmResponse, MovieCreditsResponse as CreditsResponse, MovieVideosResponse as VideosResponse, MovieWatchProvidersResponse as ProvidersResponse, MovieReleaseDatesResponse } from "@homescreen/contracts/tmdb/v3.generated";
type CardInput = Pick<z.output<typeof FilmResponse>, "id" | "title" | "overview" | "release_date" | "backdrop_path" | "poster_path">;
export declare function image(path: string | null | undefined, size: "w780" | "w500" | "w185"): string | null;
export declare function card(input: CardInput): {
    id: number;
    title: string;
    overview: string;
    year: string;
    artwork: string | null;
    poster: string | null;
};
interface DetailInput {
    film: z.output<typeof FilmResponse>;
    credits: z.output<typeof CreditsResponse>;
    videos: z.output<typeof VideosResponse>;
    providers: z.output<typeof ProvidersResponse>;
    releases?: z.output<typeof MovieReleaseDatesResponse> | null;
    region: "US" | "GB" | "CA";
}
export declare function detail(input: DetailInput): {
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
export declare function trailersFor(videos: z.output<typeof VideosResponse>["results"]): {
    key: string | undefined;
    name: string;
}[];
interface ProviderInput {
    provider_id?: number | undefined;
    provider_name?: string | undefined;
    logo_path?: string | null | undefined;
}
export declare function providersFor(providers: ProviderInput[] | undefined): {
    id: number | undefined;
    name: string | undefined;
    logo: string | null;
}[];
export {};
