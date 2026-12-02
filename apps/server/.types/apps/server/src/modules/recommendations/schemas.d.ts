import { z } from "zod";
export declare const recommendationRequest: z.ZodRecord<z.ZodString, z.ZodNever>;
export declare const recommendationOutput: z.ZodDiscriminatedUnion<[z.ZodObject<{
    availability: z.ZodLiteral<"available">;
    data: z.ZodObject<{
        page: z.ZodOptional<z.ZodInt>;
        total_pages: z.ZodOptional<z.ZodInt>;
        total_results: z.ZodOptional<z.ZodInt>;
        results: z.ZodOptional<z.ZodArray<z.ZodObject<{
            adult: z.ZodOptional<z.ZodBoolean>;
            backdrop_path: z.ZodOptional<z.ZodString>;
            id: z.ZodOptional<z.ZodInt>;
            title: z.ZodOptional<z.ZodString>;
            original_language: z.ZodOptional<z.ZodString>;
            original_title: z.ZodOptional<z.ZodString>;
            overview: z.ZodOptional<z.ZodString>;
            poster_path: z.ZodOptional<z.ZodString>;
            media_type: z.ZodOptional<z.ZodString>;
            genre_ids: z.ZodOptional<z.ZodArray<z.ZodInt>>;
            popularity: z.ZodOptional<z.ZodNumber>;
            release_date: z.ZodOptional<z.ZodString>;
            video: z.ZodOptional<z.ZodBoolean>;
            vote_average: z.ZodOptional<z.ZodNumber>;
            vote_count: z.ZodOptional<z.ZodInt>;
        }, z.core.$strict>>>;
    }, z.core.$strict>;
}, z.core.$strict>, z.ZodObject<{
    availability: z.ZodLiteral<"unavailable">;
}, z.core.$strict>], "availability">;
export declare const recommendationRoutes: {
    "@get/recommendations/movies": {
        query: z.ZodRecord<z.ZodString, z.ZodNever>;
        output: z.ZodDiscriminatedUnion<[z.ZodObject<{
            availability: z.ZodLiteral<"available">;
            data: z.ZodObject<{
                page: z.ZodOptional<z.ZodInt>;
                total_pages: z.ZodOptional<z.ZodInt>;
                total_results: z.ZodOptional<z.ZodInt>;
                results: z.ZodOptional<z.ZodArray<z.ZodObject<{
                    adult: z.ZodOptional<z.ZodBoolean>;
                    backdrop_path: z.ZodOptional<z.ZodString>;
                    id: z.ZodOptional<z.ZodInt>;
                    title: z.ZodOptional<z.ZodString>;
                    original_language: z.ZodOptional<z.ZodString>;
                    original_title: z.ZodOptional<z.ZodString>;
                    overview: z.ZodOptional<z.ZodString>;
                    poster_path: z.ZodOptional<z.ZodString>;
                    media_type: z.ZodOptional<z.ZodString>;
                    genre_ids: z.ZodOptional<z.ZodArray<z.ZodInt>>;
                    popularity: z.ZodOptional<z.ZodNumber>;
                    release_date: z.ZodOptional<z.ZodString>;
                    video: z.ZodOptional<z.ZodBoolean>;
                    vote_average: z.ZodOptional<z.ZodNumber>;
                    vote_count: z.ZodOptional<z.ZodInt>;
                }, z.core.$strict>>>;
            }, z.core.$strict>;
        }, z.core.$strict>, z.ZodObject<{
            availability: z.ZodLiteral<"unavailable">;
        }, z.core.$strict>], "availability">;
    };
};
