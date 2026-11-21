import * as zod from "zod";

/**
 * Find movies using over 30 filters and sort options.
 * @summary Movie
 */
export const v3DiscoverMovieQueryIncludeAdultDefault = false;
export const v3DiscoverMovieQueryIncludeVideoDefault = false;
export const v3DiscoverMovieQueryLanguageDefault = `en-US`;
export const v3DiscoverMovieQueryPageDefault = 1;
export const v3DiscoverMovieQuerySortByDefault = `popularity.desc`;

export const V3DiscoverMovieQueryParams = zod.strictObject({
  certification: zod.string().optional().describe("use in conjunction with `region`"),
  "certification.gte": zod.string().optional().describe("use in conjunction with `region`"),
  "certification.lte": zod.string().optional().describe("use in conjunction with `region`"),
  certification_country: zod
    .string()
    .optional()
    .describe(
      "use in conjunction with the `certification`, `certification.gte` and `certification.lte` filters",
    ),
  include_adult: zod.boolean().default(v3DiscoverMovieQueryIncludeAdultDefault),
  include_video: zod.boolean().default(v3DiscoverMovieQueryIncludeVideoDefault),
  language: zod.string().default(v3DiscoverMovieQueryLanguageDefault),
  page: zod.int().default(v3DiscoverMovieQueryPageDefault),
  primary_release_year: zod.int().optional(),
  "primary_release_date.gte": zod.iso.date().optional(),
  "primary_release_date.lte": zod.iso.date().optional(),
  region: zod.string().optional(),
  "release_date.gte": zod.iso.date().optional(),
  "release_date.lte": zod.iso.date().optional(),
  sort_by: zod
    .enum([
      "original_title.asc",
      "original_title.desc",
      "popularity.asc",
      "popularity.desc",
      "revenue.asc",
      "revenue.desc",
      "primary_release_date.asc",
      "title.asc",
      "title.desc",
      "primary_release_date.desc",
      "vote_average.asc",
      "vote_average.desc",
      "vote_count.asc",
      "vote_count.desc",
    ])
    .default(v3DiscoverMovieQuerySortByDefault),
  "vote_average.gte": zod.number().optional(),
  "vote_average.lte": zod.number().optional(),
  "vote_count.gte": zod.number().optional(),
  "vote_count.lte": zod.number().optional(),
  watch_region: zod
    .string()
    .optional()
    .describe(
      "use in conjunction with `with_watch_monetization_types ` or `with_watch_providers `",
    ),
  with_cast: zod
    .string()
    .optional()
    .describe("can be a comma (`AND`) or pipe (`OR`) separated query"),
  with_companies: zod
    .string()
    .optional()
    .describe("can be a comma (`AND`) or pipe (`OR`) separated query"),
  with_crew: zod
    .string()
    .optional()
    .describe("can be a comma (`AND`) or pipe (`OR`) separated query"),
  with_genres: zod
    .string()
    .optional()
    .describe("can be a comma (`AND`) or pipe (`OR`) separated query"),
  with_keywords: zod
    .string()
    .optional()
    .describe("can be a comma (`AND`) or pipe (`OR`) separated query"),
  with_origin_country: zod.string().optional(),
  with_original_language: zod.string().optional(),
  with_people: zod
    .string()
    .optional()
    .describe("can be a comma (`AND`) or pipe (`OR`) separated query"),
  with_release_type: zod
    .string()
    .optional()
    .describe(
      "possible values are: [1, 2, 3, 4, 5, 6] can be a comma (`AND`) or pipe (`OR`) separated query, can be used in conjunction with `region`",
    ),
  "with_runtime.gte": zod.int().optional(),
  "with_runtime.lte": zod.int().optional(),
  with_watch_monetization_types: zod
    .string()
    .optional()
    .describe(
      "possible values are: [flatrate, free, ads, rent, buy] use in conjunction with `watch_region`, can be a comma (`AND`) or pipe (`OR`) separated query",
    ),
  with_watch_providers: zod
    .string()
    .optional()
    .describe(
      "use in conjunction with `watch_region`, can be a comma (`AND`) or pipe (`OR`) separated query",
    ),
  without_companies: zod.string().optional(),
  without_genres: zod.string().optional(),
  without_keywords: zod.string().optional(),
  without_watch_providers: zod.string().optional(),
  year: zod.int().optional(),
});

export const V3DiscoverMovieResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        original_language: zod.string().optional(),
        original_title: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        release_date: zod.string().optional(),
        title: zod.string().optional(),
        video: zod.boolean().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

// Generated by packages/tooling/src/media-api/generate.ts.
export const v3DiscoverMovie = {
  "@get/3/discover/movie": { output: V3DiscoverMovieResponse, query: V3DiscoverMovieQueryParams },
};
