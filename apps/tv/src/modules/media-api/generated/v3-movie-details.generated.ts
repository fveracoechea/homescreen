import * as zod from "zod";

/**
 * Get the top level details of a movie by ID.
 * @summary Details
 */
export const MovieDetailsParams = zod.strictObject({
  movie_id: zod.int(),
});

export const movieDetailsQueryLanguageDefault = `en-US`;

export const MovieDetailsQueryParams = zod.strictObject({
  append_to_response: zod
    .string()
    .optional()
    .describe("comma separated list of endpoints within this namespace, 20 items max"),
  language: zod.string().default(movieDetailsQueryLanguageDefault),
});

export const MovieDetailsResponse = zod.object({
  adult: zod.boolean().optional(),
  backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
  belongs_to_collection: zod
    .union([
      zod.object({
        id: zod.int().optional(),
        name: zod.string().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
      }),
      zod.null(),
    ])
    .optional(),
  budget: zod.int().optional(),
  genres: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        name: zod.string().optional(),
      }),
    )
    .optional(),
  homepage: zod.union([zod.string(), zod.null()]).optional(),
  id: zod.int().optional(),
  imdb_id: zod.union([zod.string(), zod.null()]).optional(),
  origin_country: zod.array(zod.string()).optional(),
  original_language: zod.string().optional(),
  original_title: zod.string().optional(),
  overview: zod.string().optional(),
  popularity: zod.number().optional(),
  poster_path: zod.union([zod.string(), zod.null()]).optional(),
  production_companies: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        logo_path: zod.union([zod.string(), zod.null()]).optional(),
        name: zod.string().optional(),
        origin_country: zod.string().optional(),
      }),
    )
    .optional(),
  production_countries: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        name: zod.string().optional(),
      }),
    )
    .optional(),
  release_date: zod.string().optional(),
  revenue: zod.int().optional(),
  runtime: zod.int().optional(),
  spoken_languages: zod
    .array(
      zod.object({
        english_name: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        name: zod.string().optional(),
      }),
    )
    .optional(),
  status: zod.string().optional(),
  tagline: zod.string().optional(),
  title: zod.string().optional(),
  video: zod.boolean().optional(),
  vote_average: zod.number().optional(),
  vote_count: zod.int().optional(),
});
