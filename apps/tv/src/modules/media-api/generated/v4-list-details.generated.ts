import * as zod from "zod";

/**
 * Retrieve a list by id.
 * @summary Details
 */
export const ListDetailsParams = zod.strictObject({
  list_id: zod.int(),
});

export const listDetailsQueryLanguageDefault = `en-US`;
export const listDetailsQueryPageDefault = 1;

export const ListDetailsQueryParams = zod.strictObject({
  language: zod.string().default(listDetailsQueryLanguageDefault),
  page: zod.int().default(listDetailsQueryPageDefault),
});

export const ListDetailsResponse = zod.object({
  average_rating: zod.number().optional(),
  backdrop_path: zod.string().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.string().optional(),
        id: zod.int().optional(),
        title: zod.string().optional(),
        original_language: zod.string().optional(),
        original_title: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.string().optional(),
        media_type: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        popularity: zod.number().optional(),
        release_date: zod.string().optional(),
        video: zod.boolean().optional(),
        vote_average: zod.int().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  comments: zod
    .object({
      "movie:617127": zod.unknown().optional(),
      "movie:986056": zod.unknown().optional(),
      "movie:822119": zod.unknown().optional(),
      "movie:533535": zod.unknown().optional(),
      "movie:609681": zod.unknown().optional(),
      "movie:447365": zod.unknown().optional(),
      "movie:640146": zod.unknown().optional(),
      "movie:505642": zod.unknown().optional(),
      "movie:616037": zod.unknown().optional(),
      "movie:453395": zod.unknown().optional(),
      "movie:634649": zod.unknown().optional(),
      "movie:524434": zod.unknown().optional(),
      "movie:566525": zod.unknown().optional(),
      "movie:497698": zod.unknown().optional(),
      "movie:429617": zod.unknown().optional(),
      "movie:299534": zod.unknown().optional(),
      "movie:299537": zod.unknown().optional(),
      "movie:363088": zod.unknown().optional(),
      "movie:299536": zod.unknown().optional(),
      "movie:284054": zod.unknown().optional(),
    })
    .optional(),
  created_by: zod
    .object({
      avatar_path: zod.string().optional(),
      gravatar_hash: zod.string().optional(),
      id: zod.string().optional(),
      name: zod.string().optional(),
      username: zod.string().optional(),
    })
    .optional(),
  description: zod.string().optional(),
  id: zod.int().optional(),
  iso_3166_1: zod.string().optional(),
  iso_639_1: zod.string().optional(),
  item_count: zod.int().optional(),
  name: zod.string().optional(),
  object_ids: zod.looseObject({}).optional(),
  page: zod.int().optional(),
  poster_path: zod.string().optional(),
  public: zod.boolean().optional(),
  revenue: zod.int().optional(),
  runtime: zod.int().optional(),
  sort_by: zod.string().optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});
