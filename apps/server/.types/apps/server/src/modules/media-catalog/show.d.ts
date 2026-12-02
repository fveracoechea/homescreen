import { z } from "zod";
import { ShowOutput } from "@homescreen/contracts/media-catalog/schemas";
import type { TvSeriesDetailsResponse, TvSeriesAggregateCreditsResponse, TvSeriesVideosResponse, TvSeriesWatchProvidersResponse, TvSeriesContentRatingsResponse } from "@homescreen/contracts/tmdb/v3.generated";
interface ShowInput {
    show: z.output<typeof TvSeriesDetailsResponse>;
    credits: z.output<typeof TvSeriesAggregateCreditsResponse>;
    videos: z.output<typeof TvSeriesVideosResponse>;
    providers: z.output<typeof TvSeriesWatchProvidersResponse>;
    certifications: z.output<typeof TvSeriesContentRatingsResponse> | null;
    region: z.output<typeof ShowOutput>["region"];
}
export declare function showDetail(input: ShowInput): {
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
export {};
