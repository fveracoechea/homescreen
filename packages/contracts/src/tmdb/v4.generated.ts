import * as zod from "zod";

/**
 * Get the custom lists that a user has created.
 * @summary Lists
 */
export const AccountListsParams = zod.strictObject({
  account_object_id: zod.string(),
});

export const accountListsQueryPageDefault = 1;

export const AccountListsQueryParams = zod.strictObject({
  page: zod.int().default(accountListsQueryPageDefault),
});

export const AccountListsResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        account_object_id: zod.string().optional(),
        adult: zod.int().optional(),
        average_rating: zod.number().optional(),
        created_at: zod.string().optional(),
        description: zod.string().optional(),
        featured: zod.int().optional(),
        id: zod.int().optional(),
        iso_3166_1: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        name: zod.string().optional(),
        number_of_items: zod.int().optional(),
        public: zod.int().optional(),
        revenue: zod.string().optional(),
        runtime: zod.int().optional(),
        sort_by: zod.int().optional(),
        updated_at: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users list of favourite movies.
 * @summary Favorite Movies
 */
export const AccountFavoriteMoviesParams = zod.strictObject({
  account_object_id: zod.string(),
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

/**
 * Get a users list of favourite TV shows.
 * @summary Favorite TV Shows
 */
export const AccountFavoriteTvParams = zod.strictObject({
  account_object_id: zod.string(),
});

export const accountFavoriteTvQueryPageDefault = 1;
export const accountFavoriteTvQueryLanguageDefault = `en-US`;
export const accountFavoriteTvQuerySortByDefault = `created_at.asc`;

export const AccountFavoriteTvQueryParams = zod.strictObject({
  page: zod.int().default(accountFavoriteTvQueryPageDefault),
  language: zod.string().default(accountFavoriteTvQueryLanguageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountFavoriteTvQuerySortByDefault),
});

export const AccountFavoriteTvResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        origin_country: zod.array(zod.string()).optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        first_air_date: zod.string().optional(),
        name: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users rated movies.
 * @summary Rated Movies
 */
export const AccountRatedMoviesParams = zod.strictObject({
  account_object_id: zod.string(),
});

export const accountRatedMoviesQueryPageDefault = 1;
export const accountRatedMoviesQueryLanguageDefault = `en-US`;
export const accountRatedMoviesQuerySortByDefault = `created_at.asc`;

export const AccountRatedMoviesQueryParams = zod.strictObject({
  page: zod.int().default(accountRatedMoviesQueryPageDefault),
  language: zod.string().default(accountRatedMoviesQueryLanguageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountRatedMoviesQuerySortByDefault),
});

export const AccountRatedMoviesResponse = zod.object({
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
        account_rating: zod
          .object({
            created_at: zod.string().optional(),
            value: zod.int().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users rated TV shows.
 * @summary Rated TV Shows
 */
export const AccountRatedTvParams = zod.strictObject({
  account_object_id: zod.string(),
});

export const accountRatedTvQueryPageDefault = 1;
export const accountRatedTvQueryLanguageDefault = `en-US`;
export const accountRatedTvQuerySortByDefault = `created_at.asc`;

export const AccountRatedTvQueryParams = zod.strictObject({
  page: zod.int().default(accountRatedTvQueryPageDefault),
  language: zod.string().default(accountRatedTvQueryLanguageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountRatedTvQuerySortByDefault),
});

export const AccountRatedTvResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        origin_country: zod.array(zod.string()).optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        first_air_date: zod.string().optional(),
        name: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        account_rating: zod
          .object({
            created_at: zod.string().optional(),
            value: zod.int().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users list of recommended movies.
 * @summary Recommended Movies
 */
export const AccountMovieRecommendationsParams = zod.strictObject({
  account_object_id: zod.string(),
});

export const accountMovieRecommendationsQueryPageDefault = 1;
export const accountMovieRecommendationsQueryLanguageDefault = `en-US`;

export const AccountMovieRecommendationsQueryParams = zod.strictObject({
  page: zod.int().default(accountMovieRecommendationsQueryPageDefault),
  language: zod.string().default(accountMovieRecommendationsQueryLanguageDefault),
});

export const AccountMovieRecommendationsResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        id: zod.int().optional(),
        title: zod.string().optional(),
        original_language: zod.string().optional(),
        original_title: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        media_type: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        popularity: zod.number().optional(),
        release_date: zod.string().optional(),
        video: zod.boolean().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users list of recommended TV shows.
 * @summary Recommended TV Shows
 */
export const AccountTvRecommendationsParams = zod.strictObject({
  account_object_id: zod.string(),
});

export const accountTvRecommendationsQueryPageDefault = 1;
export const accountTvRecommendationsQueryLanguageDefault = `en-US`;

export const AccountTvRecommendationsQueryParams = zod.strictObject({
  page: zod.int().default(accountTvRecommendationsQueryPageDefault),
  language: zod.string().default(accountTvRecommendationsQueryLanguageDefault),
});

export const AccountTvRecommendationsResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        media_type: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        popularity: zod.number().optional(),
        first_air_date: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        origin_country: zod.array(zod.string()).optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users movie watchlist.
 * @summary Watchlist Movies
 */
export const AccountMovieWatchlistParams = zod.strictObject({
  account_object_id: zod.string(),
});

export const accountMovieWatchlistQueryPageDefault = 1;
export const accountMovieWatchlistQueryLanguageDefault = `en-US`;
export const accountMovieWatchlistQuerySortByDefault = `created_at.asc`;

export const AccountMovieWatchlistQueryParams = zod.strictObject({
  page: zod.int().default(accountMovieWatchlistQueryPageDefault),
  language: zod.string().default(accountMovieWatchlistQueryLanguageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountMovieWatchlistQuerySortByDefault),
});

export const AccountMovieWatchlistResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        id: zod.int().optional(),
        title: zod.string().optional(),
        original_language: zod.string().optional(),
        original_title: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        media_type: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        popularity: zod.number().optional(),
        release_date: zod.string().optional(),
        video: zod.boolean().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users TV watchlist.
 * @summary Watchlist TV Shows
 */
export const AccountTvWatchlistParams = zod.strictObject({
  account_object_id: zod.string(),
});

export const accountTvWatchlistQueryPageDefault = 1;
export const accountTvWatchlistQueryLanguageDefault = `en-US`;
export const accountTvWatchlistQuerySortByDefault = `created_at.asc`;

export const AccountTvWatchlistQueryParams = zod.strictObject({
  page: zod.int().default(accountTvWatchlistQueryPageDefault),
  language: zod.string().default(accountTvWatchlistQueryLanguageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountTvWatchlistQuerySortByDefault),
});

export const AccountTvWatchlistResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        media_type: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        popularity: zod.number().optional(),
        first_air_date: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        origin_country: zod.array(zod.string()).optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * @summary Create Access Token
 */
export const AuthCreateAccessTokenBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const AuthCreateAccessTokenResponse = zod.object({
  account_id: zod.string().optional(),
  access_token: zod.string().optional(),
  success: zod.boolean().optional(),
  status_message: zod.string().optional(),
  status_code: zod.int().optional(),
});

/**
 * Log out of a session.
 * @summary Logout
 */
export const AuthLogoutBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const AuthLogoutResponse = zod.object({
  status_message: zod.string().optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});

/**
 * @summary Create Request Token
 */
export const AuthCreateRequestTokenBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const AuthCreateRequestTokenResponse = zod.object({
  status_message: zod.string().optional(),
  request_token: zod.string().optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});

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
  backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        id: zod.int().optional(),
        title: zod.string().optional(),
        original_language: zod.string().optional(),
        original_title: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        media_type: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        popularity: zod.number().optional(),
        release_date: zod.string().optional(),
        video: zod.boolean().optional(),
        vote_average: zod.number().optional(),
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
  poster_path: zod.union([zod.string(), zod.null()]).optional(),
  public: zod.boolean().optional(),
  revenue: zod.int().optional(),
  runtime: zod.int().optional(),
  sort_by: zod.string().optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Update the details of a list.
 * @summary Update
 */
export const ListUpdateParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListUpdateBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const ListUpdateResponse = zod.object({
  status_message: zod.string().optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});

/**
 * Add items to a list.
 * @summary Add Items
 */
export const ListAddItemsParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListAddItemsBody = zod.strictObject({
  items: zod
    .array(
      zod.strictObject({
        media_type: zod.string().optional(),
        media_id: zod.int().optional(),
      }),
    )
    .optional(),
});

export const ListAddItemsResponse = zod.object({
  status_message: zod.string().optional(),
  results: zod
    .array(
      zod.object({
        media_type: zod.string().optional(),
        media_id: zod.int().optional(),
        success: zod.boolean().optional(),
      }),
    )
    .optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});

/**
 * Remove items from a list
 * @summary Remove Items
 */
export const ListRemoveItemsParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListRemoveItemsBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const ListRemoveItemsResponse = zod.object({
  status_message: zod.string().optional(),
  results: zod
    .array(
      zod.object({
        media_type: zod.string().optional(),
        media_id: zod.int().optional(),
        success: zod.boolean().optional(),
      }),
    )
    .optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});

/**
 * Update an individual item on a list
 * @summary Update Items
 */
export const ListUpdateItemsParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListUpdateItemsBody = zod.strictObject({
  items: zod
    .array(
      zod.strictObject({
        media_type: zod.string().optional(),
        media_id: zod.int().optional(),
        comment: zod.string().optional(),
      }),
    )
    .optional(),
});

export const ListUpdateItemsResponse = zod.object({
  status_message: zod.string().optional(),
  results: zod
    .array(
      zod.object({
        media_type: zod.string().optional(),
        media_id: zod.int().optional(),
        success: zod.boolean().optional(),
      }),
    )
    .optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});

/**
 * Clear all of the items on a list.
 * @summary Clear
 */
export const ListClearParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListClearResponse = zod.object({
  items_deleted: zod.int().optional(),
  status_message: zod.string().optional(),
  id: zod.int().optional(),
  status_code: zod.int().optional(),
  success: zod.boolean().optional(),
});

/**
 * Create a new list.
 * @summary Create
 */
export const ListCreateBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const ListCreateResponse = zod.object({
  status_message: zod.string().optional(),
  id: zod.int().optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});

/**
 * Delete a list.
 * @summary Delete
 */
export const ListDeleteParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListDeleteResponse = zod.object({
  status_message: zod.string().optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});

/**
 * Check if an item is on a list.
 * @summary Item Status
 */
export const ListItemStatusParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListItemStatusQueryParams = zod.strictObject({
  media_id: zod.int(),
  media_type: zod.enum(["", "movie", "tv"]),
});

export const ListItemStatusResponse = zod.object({
  media_type: zod.string().optional(),
  success: zod.boolean().optional(),
  status_message: zod.string().optional(),
  id: zod.int().optional(),
  media_id: zod.int().optional(),
  status_code: zod.int().optional(),
});

/**
 * @summary Getting Started
 */
export const GettingStartedResponse = zod.void();
