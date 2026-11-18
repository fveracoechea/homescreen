import * as zod from "zod";

/**
 * Get a users list of favourite movies.
 * @summary Favorite Movies
 */
export const accountFavoriteMoviesPathAccountObjectIdDefault = `<<account_object_id>>`;

export const AccountFavoriteMoviesParams = zod.strictObject({
  account_object_id: zod.string().default(accountFavoriteMoviesPathAccountObjectIdDefault),
});

export const accountFavoriteMoviesQueryPageDefault = 1;
export const accountFavoriteMoviesQueryLanguageDefault = `en-US`;
export const accountFavoriteMoviesQuerySortByDefault = `created_at.asc`;

export const AccountFavoriteMoviesQueryParams = zod.strictObject({
  page: zod.int().default(accountFavoriteMoviesQueryPageDefault),
  language: zod.string().default(accountFavoriteMoviesQueryLanguageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountFavoriteMoviesQuerySortByDefault),
});

export const AccountFavoriteMoviesResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        original_language: zod.string().optional(),
        original_title: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.string().optional(),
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
