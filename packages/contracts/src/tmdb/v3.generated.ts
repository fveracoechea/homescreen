import * as zod from "zod";

/**
 * Test your API Key to see if it's valid.
 * @summary Validate Key
 */
export const AuthenticationValidateKeyResponse = zod.object({
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Get the public details of an account on TMDB.
 * @summary Details
 */
export const AccountDetailsParams = zod.strictObject({
  account_id: zod.int(),
});

export const AccountDetailsQueryParams = zod.strictObject({
  session_id: zod.string().optional(),
});

export const AccountDetailsResponse = zod.object({
  avatar: zod
    .object({
      gravatar: zod
        .object({
          hash: zod.string().optional(),
        })
        .optional(),
      tmdb: zod
        .object({
          avatar_path: zod.string().optional(),
        })
        .optional(),
    })
    .optional(),
  id: zod.int().optional(),
  iso_639_1: zod.string().optional(),
  iso_3166_1: zod.string().optional(),
  name: zod.string().optional(),
  include_adult: zod.boolean().optional(),
  username: zod.string().optional(),
});

/**
 * Mark a movie or TV show as a favourite.
 * @summary Add Favorite
 */
export const AccountAddFavoriteParams = zod.strictObject({
  account_id: zod.int(),
});

export const AccountAddFavoriteQueryParams = zod.strictObject({
  session_id: zod.string().optional(),
});

export const AccountAddFavoriteBody = zod.strictObject({
  media_type: zod.string().optional(),
  media_id: zod.int().optional(),
  favorite: zod.boolean().optional(),
});

export const AccountAddFavoriteResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Add a movie or TV show to your watchlist.
 * @summary Add To Watchlist
 */
export const AccountAddToWatchlistParams = zod.strictObject({
  account_id: zod.int(),
});

export const AccountAddToWatchlistQueryParams = zod.strictObject({
  session_id: zod.string().optional(),
});

export const AccountAddToWatchlistBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const AccountAddToWatchlistResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Get a users list of favourite movies.
 * @summary Favorite Movies
 */
export const AccountGetFavoritesParams = zod.strictObject({
  account_id: zod.int(),
});

export const accountGetFavoritesQueryLanguageDefault = `en-US`;
export const accountGetFavoritesQueryPageDefault = 1;
export const accountGetFavoritesQuerySortByDefault = `created_at.asc`;

export const AccountGetFavoritesQueryParams = zod.strictObject({
  language: zod.string().default(accountGetFavoritesQueryLanguageDefault),
  page: zod.int().default(accountGetFavoritesQueryPageDefault),
  session_id: zod.string().optional(),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountGetFavoritesQuerySortByDefault),
});

export const AccountGetFavoritesResponse = zod.object({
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
 * @summary Favorite TV
 */
export const AccountFavoriteTvParams = zod.strictObject({
  account_id: zod.int(),
});

export const accountFavoriteTvQueryLanguageDefault = `en-US`;
export const accountFavoriteTvQueryPageDefault = 1;
export const accountFavoriteTvQuerySortByDefault = `created_at.asc`;

export const AccountFavoriteTvQueryParams = zod.strictObject({
  language: zod.string().default(accountFavoriteTvQueryLanguageDefault),
  page: zod.int().default(accountFavoriteTvQueryPageDefault),
  session_id: zod.string().optional(),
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
 * Get a users list of custom lists.
 * @summary Lists
 */
export const AccountListsParams = zod.strictObject({
  account_id: zod.int(),
});

export const accountListsQueryPageDefault = 1;

export const AccountListsQueryParams = zod.strictObject({
  page: zod.int().default(accountListsQueryPageDefault),
  session_id: zod.string().optional(),
});

export const AccountListsResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        description: zod.string().optional(),
        favorite_count: zod.int().optional(),
        id: zod.int().optional(),
        item_count: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        list_type: zod.string().optional(),
        name: zod.string().optional(),
        poster_path: zod.union([zod.unknown(), zod.null()]).optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users list of rated movies.
 * @summary Rated Movies
 */
export const AccountRatedMoviesParams = zod.strictObject({
  account_id: zod.int(),
});

export const accountRatedMoviesQueryLanguageDefault = `en-US`;
export const accountRatedMoviesQueryPageDefault = 1;
export const accountRatedMoviesQuerySortByDefault = `created_at.asc`;

export const AccountRatedMoviesQueryParams = zod.strictObject({
  language: zod.string().default(accountRatedMoviesQueryLanguageDefault),
  page: zod.int().default(accountRatedMoviesQueryPageDefault),
  session_id: zod.string().optional(),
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
        rating: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users list of rated TV shows.
 * @summary Rated TV
 */
export const AccountRatedTvParams = zod.strictObject({
  account_id: zod.int(),
});

export const accountRatedTvQueryLanguageDefault = `en-US`;
export const accountRatedTvQueryPageDefault = 1;
export const accountRatedTvQuerySortByDefault = `created_at.asc`;

export const AccountRatedTvQueryParams = zod.strictObject({
  language: zod.string().default(accountRatedTvQueryLanguageDefault),
  page: zod.int().default(accountRatedTvQueryPageDefault),
  session_id: zod.string().optional(),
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
        rating: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a users list of rated TV episodes.
 * @summary Rated TV Episodes
 */
export const AccountRatedTvEpisodesParams = zod.strictObject({
  account_id: zod.int(),
});

export const accountRatedTvEpisodesQueryLanguageDefault = `en-US`;
export const accountRatedTvEpisodesQueryPageDefault = 1;
export const accountRatedTvEpisodesQuerySortByDefault = `created_at.asc`;

export const AccountRatedTvEpisodesQueryParams = zod.strictObject({
  language: zod.string().default(accountRatedTvEpisodesQueryLanguageDefault),
  page: zod.int().default(accountRatedTvEpisodesQueryPageDefault),
  session_id: zod.string().optional(),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountRatedTvEpisodesQuerySortByDefault),
});

export const AccountRatedTvEpisodesResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        air_date: zod.string().optional(),
        episode_number: zod.int().optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        overview: zod.string().optional(),
        production_code: zod.string().optional(),
        runtime: zod.int().optional(),
        season_number: zod.int().optional(),
        show_id: zod.int().optional(),
        still_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        rating: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a list of movies added to a users watchlist.
 * @summary Watchlist Movies
 */
export const AccountWatchlistMoviesParams = zod.strictObject({
  account_id: zod.int(),
});

export const accountWatchlistMoviesQueryLanguageDefault = `en-US`;
export const accountWatchlistMoviesQueryPageDefault = 1;
export const accountWatchlistMoviesQuerySortByDefault = `created_at.asc`;

export const AccountWatchlistMoviesQueryParams = zod.strictObject({
  language: zod.string().default(accountWatchlistMoviesQueryLanguageDefault),
  page: zod.int().default(accountWatchlistMoviesQueryPageDefault),
  session_id: zod.string().optional(),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountWatchlistMoviesQuerySortByDefault),
});

export const AccountWatchlistMoviesResponse = zod.object({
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
 * Get a list of TV shows added to a users watchlist.
 * @summary Watchlist TV
 */
export const AccountWatchlistTvParams = zod.strictObject({
  account_id: zod.int(),
});

export const accountWatchlistTvQueryLanguageDefault = `en-US`;
export const accountWatchlistTvQueryPageDefault = 1;
export const accountWatchlistTvQuerySortByDefault = `created_at.asc`;

export const AccountWatchlistTvQueryParams = zod.strictObject({
  language: zod.string().default(accountWatchlistTvQueryLanguageDefault),
  page: zod.int().default(accountWatchlistTvQueryPageDefault),
  session_id: zod.string().optional(),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(accountWatchlistTvQuerySortByDefault),
});

export const AccountWatchlistTvResponse = zod.object({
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
 * @summary Create Guest Session
 */
export const AuthenticationCreateGuestSessionResponse = zod.object({
  success: zod.boolean().optional(),
  guest_session_id: zod.string().optional(),
  expires_at: zod.string().optional(),
});

/**
 * @summary Create Request Token
 */
export const AuthenticationCreateRequestTokenResponse = zod.object({
  success: zod.boolean().optional(),
  expires_at: zod.string().optional(),
  request_token: zod.string().optional(),
});

/**
 * @summary Create Session
 */
export const AuthenticationCreateSessionBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const AuthenticationCreateSessionResponse = zod.object({
  success: zod.boolean().optional(),
  session_id: zod.string().optional(),
});

/**
 * @summary Create Session (from v4 token)
 */
export const AuthenticationCreateSessionFromV4TokenBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const AuthenticationCreateSessionFromV4TokenResponse = zod.object({
  success: zod.boolean().optional(),
  session_id: zod.string().optional(),
});

/**
 * This method allows an application to validate a request token by entering a username and password.
 * @summary Create Session (with login)
 */
export const AuthenticationCreateSessionFromLoginBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const AuthenticationCreateSessionFromLoginResponse = zod.object({
  success: zod.boolean().optional(),
  expires_at: zod.string().optional(),
  request_token: zod.string().optional(),
});

/**
 * @summary Delete Session
 */
export const AuthenticationDeleteSessionBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const AuthenticationDeleteSessionResponse = zod.object({
  success: zod.boolean().optional(),
});

/**
 * Get an up to date list of the officially supported movie certifications on TMDB.
 * @summary Movie Certifications
 */
export const CertificationMovieListResponse = zod.object({
  certifications: zod
    .object({
      AU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      BG: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      BR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      CA: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      "CA-QC": zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      DE: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      DK: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ES: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      FI: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      FR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      GB: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      HU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IN: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      LT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MY: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NL: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NO: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NZ: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PH: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      RU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SE: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      US: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      KR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SK: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TH: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MX: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ID: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      AR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      GR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TW: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ZA: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SG: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IE: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      JP: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      VI: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      CH: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IL: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      HK: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MO: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      LV: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      LU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
});

/**
 * @summary TV Certifications
 */
export const CertificationsTvListResponse = zod.object({
  certifications: zod
    .object({
      AU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      BR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      CA: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      "CA-QC": zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      DE: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ES: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      FR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      GB: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      HU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      KR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      LT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NL: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PH: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      RU: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SK: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TH: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      US: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IT: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      FI: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MY: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NZ: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      NO: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      BG: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MX: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IN: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      DK: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SE: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ID: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      AR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PL: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      MA: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      GR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      IL: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      TW: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      ZA: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      SG: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      PR: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
      VI: zod
        .array(
          zod.object({
            certification: zod.string().optional(),
            meaning: zod.string().optional(),
            order: zod.int().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
});

/**
 * Get a list of all of the movie ids that have been changed in the past 24 hours.
 * @summary Movie List
 */
export const changesMovieListQueryPageDefault = 1;

export const ChangesMovieListQueryParams = zod.strictObject({
  end_date: zod.iso.date().optional(),
  page: zod.int().default(changesMovieListQueryPageDefault),
  start_date: zod.iso.date().optional(),
});

export const ChangesMovieListResponse = zod.object({
  results: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        adult: zod.boolean().optional(),
      }),
    )
    .optional(),
  page: zod.int().optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * @summary People List
 */
export const changesPeopleListQueryPageDefault = 1;

export const ChangesPeopleListQueryParams = zod.strictObject({
  end_date: zod.iso.date().optional(),
  page: zod.int().default(changesPeopleListQueryPageDefault),
  start_date: zod.iso.date().optional(),
});

export const ChangesPeopleListResponse = zod.object({
  results: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        adult: zod.boolean().optional(),
      }),
    )
    .optional(),
  page: zod.int().optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * @summary TV List
 */
export const changesTvListQueryPageDefault = 1;

export const ChangesTvListQueryParams = zod.strictObject({
  end_date: zod.iso.date().optional(),
  page: zod.int().default(changesTvListQueryPageDefault),
  start_date: zod.iso.date().optional(),
});

export const ChangesTvListResponse = zod.object({
  results: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        adult: zod.boolean().optional(),
      }),
    )
    .optional(),
  page: zod.int().optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get collection details by ID.
 * @summary Details
 */
export const CollectionDetailsParams = zod.strictObject({
  collection_id: zod.int(),
});

export const collectionDetailsQueryLanguageDefault = `en-US`;

export const CollectionDetailsQueryParams = zod.strictObject({
  language: zod.string().default(collectionDetailsQueryLanguageDefault),
});

export const CollectionDetailsResponse = zod.object({
  id: zod.int().optional(),
  name: zod.string().optional(),
  original_language: zod.string().optional(),
  original_name: zod.string().optional(),
  overview: zod.string().optional(),
  poster_path: zod.union([zod.string(), zod.null()]).optional(),
  backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
  parts: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        media_type: zod.string().optional(),
        original_language: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        popularity: zod.number().optional(),
        release_date: zod.string().optional(),
        video: zod.boolean().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the images that belong to a collection.
 * @summary Images
 */
export const CollectionImagesParams = zod.strictObject({
  collection_id: zod.int(),
});

export const CollectionImagesQueryParams = zod.strictObject({
  include_image_language: zod
    .string()
    .optional()
    .describe(
      "specify a comma separated list of ISO-639-1 values to query, for example: `en-US,null`",
    ),
  language: zod.string().optional(),
});

export const CollectionImagesResponse = zod.object({
  id: zod.int().optional(),
  backdrops: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.unknown().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
  posters: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * @summary Translations
 */
export const CollectionTranslationsParams = zod.strictObject({
  collection_id: zod.int(),
});

export const CollectionTranslationsResponse = zod.object({
  id: zod.int().optional(),
  translations: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        name: zod.string().optional(),
        english_name: zod.string().optional(),
        data: zod
          .object({
            title: zod.string().optional(),
            overview: zod.string().optional(),
            homepage: zod.union([zod.string(), zod.null()]).optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Get the company details by ID.
 * @summary Details
 */
export const CompanyDetailsParams = zod.strictObject({
  company_id: zod.int(),
});

export const CompanyDetailsResponse = zod.object({
  description: zod.string().optional(),
  headquarters: zod.string().optional(),
  homepage: zod.union([zod.string(), zod.null()]).optional(),
  id: zod.int().optional(),
  logo_path: zod.union([zod.string(), zod.null()]).optional(),
  name: zod.string().optional(),
  origin_country: zod.string().optional(),
  parent_company: zod.unknown().optional(),
});

/**
 * Get the company details by ID.
 * @summary Alternative Names
 */
export const CompanyAlternativeNamesParams = zod.strictObject({
  company_id: zod.int(),
});

export const CompanyAlternativeNamesResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        name: zod.string().optional(),
        type: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the company logos by id.
 * @summary Images
 */
export const CompanyImagesParams = zod.strictObject({
  company_id: zod.int(),
});

export const CompanyImagesResponse = zod.object({
  id: zod.int().optional(),
  logos: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        file_path: zod.string().optional(),
        height: zod.int().optional(),
        id: zod.string().optional(),
        file_type: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Query the API configuration details.
 * @summary Details
 */
export const ConfigurationDetailsResponse = zod.object({
  images: zod
    .object({
      base_url: zod.string().optional(),
      secure_base_url: zod.string().optional(),
      backdrop_sizes: zod.array(zod.string()).optional(),
      logo_sizes: zod.array(zod.string()).optional(),
      poster_sizes: zod.array(zod.string()).optional(),
      profile_sizes: zod.array(zod.string()).optional(),
      still_sizes: zod.array(zod.string()).optional(),
    })
    .optional(),
  change_keys: zod.array(zod.string()).optional(),
});

/**
 * Get the list of countries (ISO 3166-1 tags) used throughout TMDB.
 * @summary Countries
 */
export const configurationCountriesQueryLanguageDefault = `en-US`;

export const ConfigurationCountriesQueryParams = zod.strictObject({
  language: zod.string().default(configurationCountriesQueryLanguageDefault),
});

export const ConfigurationCountriesResponseItem = zod.object({
  iso_3166_1: zod.string().optional(),
  english_name: zod.string().optional(),
  native_name: zod.string().optional(),
});
export const ConfigurationCountriesResponse = zod.array(ConfigurationCountriesResponseItem);

/**
 * Get the list of the jobs and departments we use on TMDB.
 * @summary Jobs
 */
export const ConfigurationJobsResponseItem = zod.object({
  department: zod.string().optional(),
  jobs: zod.array(zod.string()).optional(),
});
export const ConfigurationJobsResponse = zod.array(ConfigurationJobsResponseItem);

/**
 * Get the list of languages (ISO 639-1 tags) used throughout TMDB.
 * @summary Languages
 */
export const ConfigurationLanguagesResponseItem = zod.object({
  iso_639_1: zod.string().optional(),
  english_name: zod.string().optional(),
  name: zod.string().optional(),
});
export const ConfigurationLanguagesResponse = zod.array(ConfigurationLanguagesResponseItem);

/**
 * Get a list of the officially supported translations on TMDB.
 * @summary Primary Translations
 */
export const ConfigurationPrimaryTranslationsResponseItem = zod.string();
export const ConfigurationPrimaryTranslationsResponse = zod.array(
  ConfigurationPrimaryTranslationsResponseItem,
);

/**
 * Get the list of timezones used throughout TMDB.
 * @summary Timezones
 */
export const ConfigurationTimezonesResponseItem = zod.object({
  iso_3166_1: zod.string().optional(),
  zones: zod.array(zod.string()).optional(),
});
export const ConfigurationTimezonesResponse = zod.array(ConfigurationTimezonesResponseItem);

/**
 * Get a movie or TV credit details by ID.
 * @summary Details
 */
export const CreditDetailsParams = zod.strictObject({
  credit_id: zod.string(),
});

export const creditDetailsQueryLanguageDefault = `en-US`;

export const CreditDetailsQueryParams = zod.strictObject({
  language: zod.string().default(creditDetailsQueryLanguageDefault),
});

export const CreditDetailsResponse = zod.object({
  credit_type: zod.string().optional(),
  department: zod.string().optional(),
  job: zod.string().optional(),
  media: zod
    .object({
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
      character: zod.string().optional(),
      episodes: zod.array(zod.unknown()).optional(),
      seasons: zod
        .array(
          zod.object({
            air_date: zod.string().optional(),
            episode_count: zod.int().optional(),
            id: zod.int().optional(),
            name: zod.string().optional(),
            overview: zod.string().optional(),
            poster_path: zod.union([zod.string(), zod.null()]).optional(),
            season_number: zod.int().optional(),
            show_id: zod.int().optional(),
          }),
        )
        .optional(),
    })
    .optional(),
  media_type: zod.string().optional(),
  id: zod.string().optional(),
  person: zod
    .object({
      adult: zod.boolean().optional(),
      id: zod.int().optional(),
      name: zod.string().optional(),
      original_name: zod.string().optional(),
      media_type: zod.string().optional(),
      popularity: zod.number().optional(),
      gender: zod.int().optional(),
      known_for_department: zod.string().optional(),
      profile_path: zod.union([zod.string(), zod.null()]).optional(),
    })
    .optional(),
});

/**
 * Find movies using over 30 filters and sort options.
 * @summary Movie
 */
export const discoverMovieQueryIncludeAdultDefault = false;
export const discoverMovieQueryIncludeVideoDefault = false;
export const discoverMovieQueryLanguageDefault = `en-US`;
export const discoverMovieQueryPageDefault = 1;
export const discoverMovieQuerySortByDefault = `popularity.desc`;

export const DiscoverMovieQueryParams = zod.strictObject({
  certification: zod.string().optional().describe("use in conjunction with `region`"),
  "certification.gte": zod.string().optional().describe("use in conjunction with `region`"),
  "certification.lte": zod.string().optional().describe("use in conjunction with `region`"),
  certification_country: zod
    .string()
    .optional()
    .describe(
      "use in conjunction with the `certification`, `certification.gte` and `certification.lte` filters",
    ),
  include_adult: zod.boolean().default(discoverMovieQueryIncludeAdultDefault),
  include_video: zod.boolean().default(discoverMovieQueryIncludeVideoDefault),
  language: zod.string().default(discoverMovieQueryLanguageDefault),
  page: zod.int().default(discoverMovieQueryPageDefault),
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
    .default(discoverMovieQuerySortByDefault),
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

export const DiscoverMovieResponse = zod.object({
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
 * Find TV shows using over 30 filters and sort options.
 * @summary TV
 */
export const discoverTvQueryIncludeAdultDefault = false;
export const discoverTvQueryIncludeNullFirstAirDatesDefault = false;
export const discoverTvQueryLanguageDefault = `en-US`;
export const discoverTvQueryPageDefault = 1;
export const discoverTvQuerySortByDefault = `popularity.desc`;

export const DiscoverTvQueryParams = zod.strictObject({
  "air_date.gte": zod.iso.date().optional(),
  "air_date.lte": zod.iso.date().optional(),
  first_air_date_year: zod.int().optional(),
  "first_air_date.gte": zod.iso.date().optional(),
  "first_air_date.lte": zod.iso.date().optional(),
  include_adult: zod.boolean().default(discoverTvQueryIncludeAdultDefault),
  include_null_first_air_dates: zod
    .boolean()
    .default(discoverTvQueryIncludeNullFirstAirDatesDefault),
  language: zod.string().default(discoverTvQueryLanguageDefault),
  page: zod.int().default(discoverTvQueryPageDefault),
  screened_theatrically: zod.boolean().optional(),
  sort_by: zod
    .enum([
      "first_air_date.asc",
      "first_air_date.desc",
      "name.asc",
      "name.desc",
      "original_name.asc",
      "original_name.desc",
      "popularity.asc",
      "popularity.desc",
      "vote_average.asc",
      "vote_average.desc",
      "vote_count.asc",
      "vote_count.desc",
    ])
    .default(discoverTvQuerySortByDefault),
  timezone: zod.string().optional(),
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
  with_companies: zod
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
  with_networks: zod.int().optional(),
  with_origin_country: zod.string().optional(),
  with_original_language: zod.string().optional(),
  "with_runtime.gte": zod.int().optional(),
  "with_runtime.lte": zod.int().optional(),
  with_status: zod
    .string()
    .optional()
    .describe(
      "possible values are: [0, 1, 2, 3, 4, 5], can be a comma (`AND`) or pipe (`OR`) separated query",
    ),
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
  with_type: zod
    .string()
    .optional()
    .describe(
      "possible values are: [0, 1, 2, 3, 4, 5, 6], can be a comma (`AND`) or pipe (`OR`) separated query",
    ),
});

export const DiscoverTvResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        first_air_date: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        origin_country: zod.array(zod.string()).optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Find data by external ID's.
 * @summary Find By ID
 */
export const FindByIdParams = zod.strictObject({
  external_id: zod.string(),
});

export const findByIdQueryLanguageDefault = `en-US`;

export const FindByIdQueryParams = zod.strictObject({
  external_source: zod.enum([
    "imdb_id",
    "facebook_id",
    "instagram_id",
    "tvdb_id",
    "tiktok_id",
    "twitter_id",
    "wikidata_id",
    "youtube_id",
  ]),
  language: zod.string().default(findByIdQueryLanguageDefault),
});

export const FindByIdResponse = zod.object({
  movie_results: zod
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
  person_results: zod.array(zod.unknown()).optional(),
  tv_results: zod.array(zod.unknown()).optional(),
  tv_episode_results: zod.array(zod.unknown()).optional(),
  tv_season_results: zod.array(zod.unknown()).optional(),
});

/**
 * Get the list of official genres for movies.
 * @summary Movie List
 */
export const genreMovieListQueryLanguageDefault = `en`;

export const GenreMovieListQueryParams = zod.strictObject({
  language: zod.string().default(genreMovieListQueryLanguageDefault),
});

export const GenreMovieListResponse = zod.object({
  genres: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        name: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the list of official genres for TV shows.
 * @summary TV List
 */
export const genreTvListQueryLanguageDefault = `en`;

export const GenreTvListQueryParams = zod.strictObject({
  language: zod.string().default(genreTvListQueryLanguageDefault),
});

export const GenreTvListResponse = zod.object({
  genres: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        name: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the rated movies for a guest session.
 * @summary Rated Movies
 */
export const GuestSessionRatedMoviesParams = zod.strictObject({
  guest_session_id: zod.string(),
});

export const guestSessionRatedMoviesQueryLanguageDefault = `en-US`;
export const guestSessionRatedMoviesQueryPageDefault = 1;
export const guestSessionRatedMoviesQuerySortByDefault = `created_at.asc`;

export const GuestSessionRatedMoviesQueryParams = zod.strictObject({
  language: zod.string().default(guestSessionRatedMoviesQueryLanguageDefault),
  page: zod.int().default(guestSessionRatedMoviesQueryPageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(guestSessionRatedMoviesQuerySortByDefault),
});

export const GuestSessionRatedMoviesResponse = zod.object({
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
        rating: zod.number().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the rated TV shows for a guest session.
 * @summary Rated TV
 */
export const GuestSessionRatedTvParams = zod.strictObject({
  guest_session_id: zod.string(),
});

export const guestSessionRatedTvQueryLanguageDefault = `en-US`;
export const guestSessionRatedTvQueryPageDefault = 1;
export const guestSessionRatedTvQuerySortByDefault = `created_at.asc`;

export const GuestSessionRatedTvQueryParams = zod.strictObject({
  language: zod.string().default(guestSessionRatedTvQueryLanguageDefault),
  page: zod.int().default(guestSessionRatedTvQueryPageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(guestSessionRatedTvQuerySortByDefault),
});

export const GuestSessionRatedTvResponse = zod.object({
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
        rating: zod.number().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the rated TV episodes for a guest session.
 * @summary Rated TV Episodes
 */
export const GuestSessionRatedTvEpisodesParams = zod.strictObject({
  guest_session_id: zod.string(),
});

export const guestSessionRatedTvEpisodesQueryLanguageDefault = `en-US`;
export const guestSessionRatedTvEpisodesQueryPageDefault = 1;
export const guestSessionRatedTvEpisodesQuerySortByDefault = `created_at.asc`;

export const GuestSessionRatedTvEpisodesQueryParams = zod.strictObject({
  language: zod.string().default(guestSessionRatedTvEpisodesQueryLanguageDefault),
  page: zod.int().default(guestSessionRatedTvEpisodesQueryPageDefault),
  sort_by: zod
    .enum(["created_at.asc", "created_at.desc"])
    .default(guestSessionRatedTvEpisodesQuerySortByDefault),
});

export const GuestSessionRatedTvEpisodesResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        air_date: zod.string().optional(),
        episode_number: zod.int().optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        overview: zod.string().optional(),
        production_code: zod.string().optional(),
        runtime: zod.int().optional(),
        season_number: zod.int().optional(),
        show_id: zod.int().optional(),
        still_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        rating: zod.number().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * @summary Details
 */
export const KeywordDetailsParams = zod.strictObject({
  keyword_id: zod.int(),
});

export const KeywordDetailsResponse = zod.object({
  id: zod.int().optional(),
  name: zod.string().optional(),
});

/**
 * @summary Movies
 */
export const KeywordMoviesParams = zod.strictObject({
  keyword_id: zod.string(),
});

export const keywordMoviesQueryIncludeAdultDefault = false;
export const keywordMoviesQueryLanguageDefault = `en-US`;
export const keywordMoviesQueryPageDefault = 1;

export const KeywordMoviesQueryParams = zod.strictObject({
  include_adult: zod.boolean().default(keywordMoviesQueryIncludeAdultDefault),
  language: zod.string().default(keywordMoviesQueryLanguageDefault),
  page: zod.int().default(keywordMoviesQueryPageDefault),
});

export const KeywordMoviesResponse = zod.object({
  id: zod.int().optional(),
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
 * Add a movie to a list.
 * @summary Add Movie
 */
export const ListAddMovieParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListAddMovieQueryParams = zod.strictObject({
  session_id: zod.string(),
});

export const ListAddMovieBody = zod.strictObject({
  RAW_BODY: zod.string().optional(),
});

export const ListAddMovieResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Use this method to check if an item has already been added to the list.
 * @summary Check Item Status
 */
export const ListCheckItemStatusParams = zod.strictObject({
  list_id: zod.int(),
});

export const listCheckItemStatusQueryLanguageDefault = `en-US`;

export const ListCheckItemStatusQueryParams = zod.strictObject({
  language: zod.string().default(listCheckItemStatusQueryLanguageDefault),
  movie_id: zod.int().optional(),
});

export const ListCheckItemStatusResponse = zod.object({
  id: zod.int().optional(),
  item_present: zod.boolean().optional(),
});

/**
 * Clear all items from a list.
 * @summary Clear
 */
export const ListClearParams = zod.strictObject({
  list_id: zod.int(),
});

export const listClearQueryConfirmDefault = false;

export const ListClearQueryParams = zod.strictObject({
  session_id: zod.string(),
  confirm: zod.boolean().default(listClearQueryConfirmDefault),
});

export const ListClearResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * @summary Create
 */
export const ListCreateQueryParams = zod.strictObject({
  session_id: zod.string(),
});

export const ListCreateBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const ListCreateResponse = zod.object({
  status_message: zod.string().optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
  list_id: zod.int().optional(),
});

/**
 * Delete a list.
 * @summary Delete
 */
export const ListDeleteParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListDeleteQueryParams = zod.strictObject({
  session_id: zod.string(),
});

export const ListDeleteResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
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
  created_by: zod.string().optional(),
  description: zod.string().optional(),
  favorite_count: zod.int().optional(),
  id: zod.string().optional(),
  items: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        media_type: zod.string().optional(),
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
  item_count: zod.int().optional(),
  iso_639_1: zod.string().optional(),
  name: zod.string().optional(),
  poster_path: zod.union([zod.string(), zod.null()]).optional(),
});

/**
 * Remove a movie from a list.
 * @summary Remove Movie
 */
export const ListRemoveMovieParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListRemoveMovieQueryParams = zod.strictObject({
  session_id: zod.string(),
});

export const ListRemoveMovieBody = zod.strictObject({
  RAW_BODY: zod.string(),
});

export const ListRemoveMovieResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Get a list of movies that are currently in theatres.
 * @summary Now Playing
 */
export const movieNowPlayingListQueryLanguageDefault = `en-US`;
export const movieNowPlayingListQueryPageDefault = 1;

export const MovieNowPlayingListQueryParams = zod.strictObject({
  language: zod.string().default(movieNowPlayingListQueryLanguageDefault),
  page: zod.int().default(movieNowPlayingListQueryPageDefault),
  region: zod.string().optional().describe("ISO-3166-1 code"),
});

export const MovieNowPlayingListResponse = zod.object({
  dates: zod
    .object({
      maximum: zod.string().optional(),
      minimum: zod.string().optional(),
    })
    .optional(),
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
 * Get a list of movies ordered by popularity.
 * @summary Popular
 */
export const moviePopularListQueryLanguageDefault = `en-US`;
export const moviePopularListQueryPageDefault = 1;

export const MoviePopularListQueryParams = zod.strictObject({
  language: zod.string().default(moviePopularListQueryLanguageDefault),
  page: zod.int().default(moviePopularListQueryPageDefault),
  region: zod.string().optional().describe("ISO-3166-1 code"),
});

export const MoviePopularListResponse = zod.object({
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
 * Get a list of movies ordered by rating.
 * @summary Top Rated
 */
export const movieTopRatedListQueryLanguageDefault = `en-US`;
export const movieTopRatedListQueryPageDefault = 1;

export const MovieTopRatedListQueryParams = zod.strictObject({
  language: zod.string().default(movieTopRatedListQueryLanguageDefault),
  page: zod.int().default(movieTopRatedListQueryPageDefault),
  region: zod.string().optional().describe("ISO-3166-1 code"),
});

export const MovieTopRatedListResponse = zod.object({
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
 * Get a list of movies that are being released soon.
 * @summary Upcoming
 */
export const movieUpcomingListQueryLanguageDefault = `en-US`;
export const movieUpcomingListQueryPageDefault = 1;

export const MovieUpcomingListQueryParams = zod.strictObject({
  language: zod.string().default(movieUpcomingListQueryLanguageDefault),
  page: zod.int().default(movieUpcomingListQueryPageDefault),
  region: zod.string().optional().describe("ISO-3166-1 code"),
});

export const MovieUpcomingListResponse = zod.object({
  dates: zod
    .object({
      maximum: zod.string().optional(),
      minimum: zod.string().optional(),
    })
    .optional(),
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

/**
 * Get the rating, watchlist and favourite status of an account.
 * @summary Account States
 */
export const MovieAccountStatesParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieAccountStatesQueryParams = zod.strictObject({
  session_id: zod.string().optional(),
  guest_session_id: zod.string().optional(),
});

export const MovieAccountStatesResponse = zod.object({
  id: zod.int().optional(),
  favorite: zod.boolean().optional(),
  rated: zod
    .object({
      value: zod.int().optional(),
    })
    .optional(),
  watchlist: zod.boolean().optional(),
});

/**
 * Get the alternative titles for a movie.
 * @summary Alternative Titles
 */
export const MovieAlternativeTitlesParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieAlternativeTitlesQueryParams = zod.strictObject({
  country: zod.string().optional().describe("specify a ISO-3166-1 value to filter the results"),
});

export const MovieAlternativeTitlesResponse = zod.object({
  id: zod.int().optional(),
  titles: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        title: zod.string().optional(),
        type: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the recent changes for a movie.
 * @summary Changes
 */
export const MovieChangesParams = zod.strictObject({
  movie_id: zod.int(),
});

export const movieChangesQueryPageDefault = 1;

export const MovieChangesQueryParams = zod.strictObject({
  end_date: zod.iso.date().optional(),
  page: zod.int().default(movieChangesQueryPageDefault),
  start_date: zod.iso.date().optional(),
});

export const MovieChangesResponse = zod.object({
  changes: zod
    .array(
      zod.object({
        key: zod.string().optional(),
        items: zod
          .array(
            zod.object({
              id: zod.string().optional(),
              action: zod.string().optional(),
              time: zod.string().optional(),
              iso_639_1: zod.string().optional(),
              iso_3166_1: zod.string().optional(),
              value: zod
                .object({
                  poster: zod
                    .object({
                      file_path: zod.string().optional(),
                    })
                    .optional(),
                })
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * @summary Credits
 */
export const MovieCreditsParams = zod.strictObject({
  movie_id: zod.int(),
});

export const movieCreditsQueryLanguageDefault = `en-US`;

export const MovieCreditsQueryParams = zod.strictObject({
  language: zod.string().default(movieCreditsQueryLanguageDefault),
});

export const MovieCreditsResponse = zod.object({
  id: zod.int().optional(),
  cast: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        cast_id: zod.int().optional(),
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        order: zod.int().optional(),
      }),
    )
    .optional(),
  crew: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        credit_id: zod.string().optional(),
        department: zod.string().optional(),
        job: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * @summary External IDs
 */
export const MovieExternalIdsParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieExternalIdsResponse = zod.object({
  id: zod.int().optional(),
  imdb_id: zod.union([zod.string(), zod.null()]).optional(),
  wikidata_id: zod.unknown().optional(),
  facebook_id: zod.string().optional(),
  instagram_id: zod.unknown().optional(),
  twitter_id: zod.unknown().optional(),
});

/**
 * Get the images that belong to a movie.
 * @summary Images
 */
export const MovieImagesParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieImagesQueryParams = zod.strictObject({
  include_image_language: zod
    .string()
    .optional()
    .describe(
      "specify a comma separated list of ISO-639-1 values to query, for example: `en-US,null`",
    ),
  language: zod.string().optional(),
});

export const MovieImagesResponse = zod.object({
  backdrops: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.unknown().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
  logos: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
  posters: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * @summary Keywords
 */
export const MovieKeywordsParams = zod.strictObject({
  movie_id: zod.string(),
});

export const MovieKeywordsResponse = zod.object({
  id: zod.int().optional(),
  keywords: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        name: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the newest movie ID.
 * @summary Latest
 */
export const MovieLatestIdResponse = zod.object({
  adult: zod.boolean().optional(),
  backdrop_path: zod.union([zod.unknown(), zod.null()]).optional(),
  belongs_to_collection: zod.union([zod.unknown(), zod.null()]).optional(),
  budget: zod.int().optional(),
  genres: zod.array(zod.unknown()).optional(),
  homepage: zod.union([zod.string(), zod.null()]).optional(),
  id: zod.int().optional(),
  imdb_id: zod.union([zod.unknown(), zod.null()]).optional(),
  original_language: zod.string().optional(),
  original_title: zod.string().optional(),
  overview: zod.string().optional(),
  popularity: zod.int().optional(),
  poster_path: zod.union([zod.unknown(), zod.null()]).optional(),
  production_companies: zod.array(zod.unknown()).optional(),
  production_countries: zod.array(zod.unknown()).optional(),
  release_date: zod.string().optional(),
  revenue: zod.int().optional(),
  runtime: zod.int().optional(),
  spoken_languages: zod.array(zod.unknown()).optional(),
  status: zod.string().optional(),
  tagline: zod.string().optional(),
  title: zod.string().optional(),
  video: zod.boolean().optional(),
  vote_average: zod.number().optional(),
  vote_count: zod.int().optional(),
});

/**
 * Get the lists that a movie has been added to.
 * @summary Lists
 */
export const MovieListsParams = zod.strictObject({
  movie_id: zod.int(),
});

export const movieListsQueryLanguageDefault = `en-US`;
export const movieListsQueryPageDefault = 1;

export const MovieListsQueryParams = zod.strictObject({
  language: zod.string().default(movieListsQueryLanguageDefault),
  page: zod.int().default(movieListsQueryPageDefault),
});

export const MovieListsResponse = zod.object({
  id: zod.int().optional(),
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        description: zod.string().optional(),
        favorite_count: zod.int().optional(),
        id: zod.int().optional(),
        item_count: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        list_type: zod.string().optional(),
        name: zod.string().optional(),
        poster_path: zod.union([zod.unknown(), zod.null()]).optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * @summary Recommendations
 */
export const MovieRecommendationsParams = zod.strictObject({
  movie_id: zod.int(),
});

export const movieRecommendationsQueryLanguageDefault = `en-US`;
export const movieRecommendationsQueryPageDefault = 1;

export const MovieRecommendationsQueryParams = zod.strictObject({
  language: zod.string().default(movieRecommendationsQueryLanguageDefault),
  page: zod.int().default(movieRecommendationsQueryPageDefault),
});

export const MovieRecommendationsResponse = zod.looseObject({});

/**
 * Get the release dates and certifications for a movie.
 * @summary Release Dates
 */
export const MovieReleaseDatesParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieReleaseDatesResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        release_dates: zod
          .array(
            zod.object({
              certification: zod.string().optional(),
              descriptors: zod.array(zod.unknown()).optional(),
              iso_639_1: zod.string().optional(),
              note: zod.string().optional(),
              release_date: zod.string().optional(),
              type: zod.int().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Get the user reviews for a movie.
 * @summary Reviews
 */
export const MovieReviewsParams = zod.strictObject({
  movie_id: zod.int(),
});

export const movieReviewsQueryLanguageDefault = `en-US`;
export const movieReviewsQueryPageDefault = 1;

export const MovieReviewsQueryParams = zod.strictObject({
  language: zod.string().default(movieReviewsQueryLanguageDefault),
  page: zod.int().default(movieReviewsQueryPageDefault),
});

export const MovieReviewsResponse = zod.object({
  id: zod.int().optional(),
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        author: zod.string().optional(),
        author_details: zod
          .object({
            name: zod.string().optional(),
            username: zod.string().optional(),
            avatar_path: zod.string().optional(),
            rating: zod.unknown().optional(),
          })
          .optional(),
        content: zod.string().optional(),
        created_at: zod.string().optional(),
        id: zod.string().optional(),
        updated_at: zod.string().optional(),
        url: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the similar movies based on genres and keywords.
 * @summary Similar
 */
export const MovieSimilarParams = zod.strictObject({
  movie_id: zod.int(),
});

export const movieSimilarQueryLanguageDefault = `en-US`;
export const movieSimilarQueryPageDefault = 1;

export const MovieSimilarQueryParams = zod.strictObject({
  language: zod.string().default(movieSimilarQueryLanguageDefault),
  page: zod.int().default(movieSimilarQueryPageDefault),
});

export const MovieSimilarResponse = zod.object({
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
 * Get the translations for a movie.
 * @summary Translations
 */
export const MovieTranslationsParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieTranslationsResponse = zod.object({
  id: zod.int().optional(),
  translations: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        name: zod.string().optional(),
        english_name: zod.string().optional(),
        data: zod
          .object({
            homepage: zod.union([zod.string(), zod.null()]).optional(),
            overview: zod.string().optional(),
            runtime: zod.int().optional(),
            tagline: zod.string().optional(),
            title: zod.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * @summary Videos
 */
export const MovieVideosParams = zod.strictObject({
  movie_id: zod.int(),
});

export const movieVideosQueryLanguageDefault = `en-US`;

export const MovieVideosQueryParams = zod.strictObject({
  language: zod.string().default(movieVideosQueryLanguageDefault),
});

export const MovieVideosResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        iso_639_1: zod.string().optional(),
        iso_3166_1: zod.string().optional(),
        name: zod.string().optional(),
        key: zod.string().optional(),
        site: zod.string().optional(),
        size: zod.int().optional(),
        type: zod.string().optional(),
        official: zod.boolean().optional(),
        published_at: zod.string().optional(),
        id: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the list of streaming providers we have for a movie.
 * @summary Watch Providers
 */
export const MovieWatchProvidersParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieWatchProvidersResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .record(
      zod.string(),
      zod.object({
        link: zod.string().optional(),
        flatrate: zod
          .array(
            zod.object({
              logo_path: zod.union([zod.string(), zod.null()]).optional(),
              provider_id: zod.int().optional(),
              provider_name: zod.string().optional(),
              display_priority: zod.int().optional(),
            }),
          )
          .optional(),
        rent: zod
          .array(
            zod.object({
              logo_path: zod.union([zod.string(), zod.null()]).optional(),
              provider_id: zod.int().optional(),
              provider_name: zod.string().optional(),
              display_priority: zod.int().optional(),
            }),
          )
          .optional(),
        buy: zod
          .array(
            zod.object({
              logo_path: zod.union([zod.string(), zod.null()]).optional(),
              provider_id: zod.int().optional(),
              provider_name: zod.string().optional(),
              display_priority: zod.int().optional(),
            }),
          )
          .optional(),
        ads: zod
          .array(
            zod.object({
              logo_path: zod.union([zod.string(), zod.null()]).optional(),
              provider_id: zod.int().optional(),
              provider_name: zod.string().optional(),
              display_priority: zod.int().optional(),
            }),
          )
          .optional(),
        free: zod
          .array(
            zod.object({
              logo_path: zod.union([zod.string(), zod.null()]).optional(),
              provider_id: zod.int().optional(),
              provider_name: zod.string().optional(),
              display_priority: zod.int().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Rate a movie and save it to your rated list.
 * @summary Add Rating
 */
export const MovieAddRatingParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieAddRatingQueryParams = zod.strictObject({
  guest_session_id: zod.string().optional(),
  session_id: zod.string().optional(),
});

export const movieAddRatingHeaderContentTypeDefault = `application/json;charset=utf-8`;

export const MovieAddRatingHeader = zod.object({
  "content-type": zod.string().default(movieAddRatingHeaderContentTypeDefault),
});

export const MovieAddRatingBody = zod.strictObject({
  value: zod.number().optional(),
});

export const MovieAddRatingResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Delete a user rating.
 * @summary Delete Rating
 */
export const MovieDeleteRatingParams = zod.strictObject({
  movie_id: zod.int(),
});

export const MovieDeleteRatingQueryParams = zod.strictObject({
  guest_session_id: zod.string().optional(),
  session_id: zod.string().optional(),
});

export const movieDeleteRatingHeaderContentTypeDefault = `application/json;charset=utf-8`;

export const MovieDeleteRatingHeader = zod.object({
  "content-type": zod.string().default(movieDeleteRatingHeaderContentTypeDefault),
});

export const MovieDeleteRatingResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * @summary Details
 */
export const NetworkDetailsParams = zod.strictObject({
  network_id: zod.int(),
});

export const NetworkDetailsResponse = zod.object({
  headquarters: zod.string().optional(),
  homepage: zod.union([zod.string(), zod.null()]).optional(),
  id: zod.int().optional(),
  logo_path: zod.union([zod.string(), zod.null()]).optional(),
  name: zod.string().optional(),
  origin_country: zod.string().optional(),
});

/**
 * Get the alternative names of a network.
 * @summary Alternative Names
 */
export const DetailsCopyParams = zod.strictObject({
  network_id: zod.int(),
});

export const DetailsCopyResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        name: zod.string().optional(),
        type: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the TV network logos by id.
 * @summary Images
 */
export const AlternativeNamesCopyParams = zod.strictObject({
  network_id: zod.int(),
});

export const AlternativeNamesCopyResponse = zod.object({
  id: zod.int().optional(),
  logos: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        file_path: zod.string().optional(),
        height: zod.int().optional(),
        id: zod.string().optional(),
        file_type: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get a list of people ordered by popularity.
 * @summary Popular
 */
export const personPopularListQueryLanguageDefault = `en-US`;
export const personPopularListQueryPageDefault = 1;

export const PersonPopularListQueryParams = zod.strictObject({
  language: zod.string().default(personPopularListQueryLanguageDefault),
  page: zod.int().default(personPopularListQueryPageDefault),
});

export const PersonPopularListResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for: zod
          .array(
            zod.object({
              adult: zod.boolean().optional(),
              backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
              genre_ids: zod.array(zod.int()).optional(),
              id: zod.int().optional(),
              media_type: zod.string().optional(),
              original_language: zod.string().optional(),
              original_title: zod.string().optional(),
              overview: zod.string().optional(),
              poster_path: zod.union([zod.string(), zod.null()]).optional(),
              release_date: zod.string().optional(),
              title: zod.string().optional(),
              video: zod.boolean().optional(),
              vote_average: zod.number().optional(),
              vote_count: zod.int().optional(),
            }),
          )
          .optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Query the top level details of a person.
 * @summary Details
 */
export const PersonDetailsParams = zod.strictObject({
  person_id: zod.int(),
});

export const personDetailsQueryLanguageDefault = `en-US`;

export const PersonDetailsQueryParams = zod.strictObject({
  append_to_response: zod
    .string()
    .optional()
    .describe("comma separated list of endpoints within this namespace, 20 items max"),
  language: zod.string().default(personDetailsQueryLanguageDefault),
});

export const PersonDetailsResponse = zod.object({
  adult: zod.boolean().optional(),
  also_known_as: zod.array(zod.string()).optional(),
  biography: zod.string().optional(),
  birthday: zod.string().optional(),
  deathday: zod.unknown().optional(),
  gender: zod.int().optional(),
  homepage: zod.union([zod.unknown(), zod.null()]).optional(),
  id: zod.int().optional(),
  imdb_id: zod.union([zod.string(), zod.null()]).optional(),
  known_for_department: zod.string().optional(),
  name: zod.string().optional(),
  place_of_birth: zod.string().optional(),
  popularity: zod.number().optional(),
  profile_path: zod.union([zod.string(), zod.null()]).optional(),
});

/**
 * Get the recent changes for a person.
 * @summary Changes
 */
export const PersonChangesParams = zod.strictObject({
  person_id: zod.int(),
});

export const personChangesQueryPageDefault = 1;

export const PersonChangesQueryParams = zod.strictObject({
  end_date: zod.iso.date().optional(),
  page: zod.int().default(personChangesQueryPageDefault),
  start_date: zod.iso.date().optional(),
});

export const PersonChangesResponse = zod.object({
  changes: zod
    .array(
      zod.object({
        key: zod.string().optional(),
        items: zod
          .array(
            zod.object({
              id: zod.string().optional(),
              action: zod.string().optional(),
              time: zod.string().optional(),
              iso_639_1: zod.string().optional(),
              iso_3166_1: zod.string().optional(),
              value: zod.string().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Get the combined movie and TV credits that belong to a person.
 * @summary Combined Credits
 */
export const PersonCombinedCreditsParams = zod.strictObject({
  person_id: zod.string(),
});

export const personCombinedCreditsQueryLanguageDefault = `en-US`;

export const PersonCombinedCreditsQueryParams = zod.strictObject({
  language: zod.string().default(personCombinedCreditsQueryLanguageDefault),
});

export const PersonCombinedCreditsResponse = zod.object({
  cast: zod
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
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        order: zod.int().optional(),
        media_type: zod.string().optional(),
      }),
    )
    .optional(),
  crew: zod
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
        credit_id: zod.string().optional(),
        department: zod.string().optional(),
        job: zod.string().optional(),
        media_type: zod.string().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get the external ID's that belong to a person.
 * @summary External IDs
 */
export const PersonExternalIdsParams = zod.strictObject({
  person_id: zod.int(),
});

export const PersonExternalIdsResponse = zod.object({
  id: zod.int().optional(),
  freebase_mid: zod.string().optional(),
  freebase_id: zod.string().optional(),
  imdb_id: zod.union([zod.string(), zod.null()]).optional(),
  tvrage_id: zod.int().optional(),
  wikidata_id: zod.string().optional(),
  facebook_id: zod.string().optional(),
  instagram_id: zod.string().optional(),
  tiktok_id: zod.string().optional(),
  twitter_id: zod.string().optional(),
  youtube_id: zod.unknown().optional(),
});

/**
 * Get the profile images that belong to a person.
 * @summary Images
 */
export const PersonImagesParams = zod.strictObject({
  person_id: zod.int(),
});

export const PersonImagesResponse = zod.object({
  id: zod.int().optional(),
  profiles: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.unknown().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the newest created person. This is a live response and will continuously change.
 * @summary Latest
 */
export const PersonLatestIdResponse = zod.object({
  adult: zod.boolean().optional(),
  also_known_as: zod.array(zod.unknown()).optional(),
  biography: zod.string().optional(),
  birthday: zod.unknown().optional(),
  deathday: zod.unknown().optional(),
  gender: zod.int().optional(),
  homepage: zod.union([zod.unknown(), zod.null()]).optional(),
  id: zod.int().optional(),
  imdb_id: zod.union([zod.unknown(), zod.null()]).optional(),
  known_for_department: zod.unknown().optional(),
  name: zod.string().optional(),
  place_of_birth: zod.unknown().optional(),
  popularity: zod.int().optional(),
  profile_path: zod.union([zod.unknown(), zod.null()]).optional(),
});

/**
 * Get the movie credits for a person.
 * @summary Movie Credits
 */
export const PersonMovieCreditsParams = zod.strictObject({
  person_id: zod.int(),
});

export const personMovieCreditsQueryLanguageDefault = `en-US`;

export const PersonMovieCreditsQueryParams = zod.strictObject({
  language: zod.string().default(personMovieCreditsQueryLanguageDefault),
});

export const PersonMovieCreditsResponse = zod.object({
  cast: zod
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
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        order: zod.int().optional(),
      }),
    )
    .optional(),
  crew: zod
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
        credit_id: zod.string().optional(),
        department: zod.string().optional(),
        job: zod.string().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get the TV credits that belong to a person.
 * @summary TV Credits
 */
export const PersonTvCreditsParams = zod.strictObject({
  person_id: zod.int(),
});

export const personTvCreditsQueryLanguageDefault = `en-US`;

export const PersonTvCreditsQueryParams = zod.strictObject({
  language: zod.string().default(personTvCreditsQueryLanguageDefault),
});

export const PersonTvCreditsResponse = zod.object({
  cast: zod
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
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        episode_count: zod.int().optional(),
      }),
    )
    .optional(),
  crew: zod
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
        credit_id: zod.string().optional(),
        department: zod.string().optional(),
        episode_count: zod.int().optional(),
        job: zod.string().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get the tagged images for a person.
 * @summary Tagged Images
 */
export const PersonTaggedImagesParams = zod.strictObject({
  person_id: zod.int(),
});

export const personTaggedImagesQueryPageDefault = 1;

export const PersonTaggedImagesQueryParams = zod.strictObject({
  page: zod.int().default(personTaggedImagesQueryPageDefault),
});

export const PersonTaggedImagesResponse = zod.object({
  id: zod.int().optional(),
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        file_path: zod.string().optional(),
        height: zod.int().optional(),
        id: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
        image_type: zod.string().optional(),
        media: zod
          .object({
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
          })
          .optional(),
        media_type: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the translations that belong to a person.
 * @summary Translations
 */
export const TranslationsParams = zod.strictObject({
  person_id: zod.int(),
});

export const TranslationsResponse = zod.object({
  id: zod.int().optional(),
  translations: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        name: zod.string().optional(),
        english_name: zod.string().optional(),
        data: zod
          .object({
            biography: zod.string().optional(),
            name: zod.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Retrieve the details of a movie or TV show review.
 * @summary Details
 */
export const ReviewDetailsParams = zod.strictObject({
  review_id: zod.string(),
});

export const ReviewDetailsResponse = zod.object({
  id: zod.string().optional(),
  author: zod.string().optional(),
  author_details: zod
    .object({
      name: zod.string().optional(),
      username: zod.string().optional(),
      avatar_path: zod.string().optional(),
      rating: zod.int().optional(),
    })
    .optional(),
  content: zod.string().optional(),
  created_at: zod.string().optional(),
  iso_639_1: zod.string().optional(),
  media_id: zod.int().optional(),
  media_title: zod.string().optional(),
  media_type: zod.string().optional(),
  updated_at: zod.string().optional(),
  url: zod.string().optional(),
});

/**
 * Search for collections by their original, translated and alternative names.
 * @summary Collection
 */
export const searchCollectionQueryIncludeAdultDefault = false;
export const searchCollectionQueryLanguageDefault = `en-US`;
export const searchCollectionQueryPageDefault = 1;

export const SearchCollectionQueryParams = zod.strictObject({
  query: zod.string(),
  include_adult: zod.boolean().default(searchCollectionQueryIncludeAdultDefault),
  language: zod.string().default(searchCollectionQueryLanguageDefault),
  page: zod.int().default(searchCollectionQueryPageDefault),
  region: zod.string().optional(),
});

export const SearchCollectionResponse = zod.object({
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
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Search for companies by their original and alternative names.
 * @summary Company
 */
export const searchCompanyQueryPageDefault = 1;

export const SearchCompanyQueryParams = zod.strictObject({
  query: zod.string(),
  page: zod.int().default(searchCompanyQueryPageDefault),
});

export const SearchCompanyResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        logo_path: zod.union([zod.string(), zod.null()]).optional(),
        name: zod.string().optional(),
        origin_country: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Search for keywords by their name.
 * @summary Keyword
 */
export const searchKeywordQueryPageDefault = 1;

export const SearchKeywordQueryParams = zod.strictObject({
  query: zod.string(),
  page: zod.int().default(searchKeywordQueryPageDefault),
});

export const SearchKeywordResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        name: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Search for movies by their original, translated and alternative titles.
 * @summary Movie
 */
export const searchMovieQueryIncludeAdultDefault = false;
export const searchMovieQueryLanguageDefault = `en-US`;
export const searchMovieQueryPageDefault = 1;

export const SearchMovieQueryParams = zod.strictObject({
  query: zod.string(),
  include_adult: zod.boolean().default(searchMovieQueryIncludeAdultDefault),
  language: zod.string().default(searchMovieQueryLanguageDefault),
  primary_release_year: zod.string().optional(),
  page: zod.int().default(searchMovieQueryPageDefault),
  region: zod.string().optional(),
  year: zod.string().optional(),
});

export const SearchMovieResponse = zod.object({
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
 * Use multi search when you want to search for movies, TV shows and people in a single request.
 * @summary Multi
 */
export const searchMultiQueryIncludeAdultDefault = false;
export const searchMultiQueryLanguageDefault = `en-US`;
export const searchMultiQueryPageDefault = 1;

export const SearchMultiQueryParams = zod.strictObject({
  query: zod.string(),
  include_adult: zod.boolean().default(searchMultiQueryIncludeAdultDefault),
  language: zod.string().default(searchMultiQueryLanguageDefault),
  page: zod.int().default(searchMultiQueryPageDefault),
});

export const SearchMultiResponse = zod.object({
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
        name: zod.string().optional(),
        original_name: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Search for people by their name and also known as names.
 * @summary Person
 */
export const searchPersonQueryIncludeAdultDefault = false;
export const searchPersonQueryLanguageDefault = `en-US`;
export const searchPersonQueryPageDefault = 1;

export const SearchPersonQueryParams = zod.strictObject({
  query: zod.string(),
  include_adult: zod.boolean().default(searchPersonQueryIncludeAdultDefault),
  language: zod.string().default(searchPersonQueryLanguageDefault),
  page: zod.int().default(searchPersonQueryPageDefault),
});

export const SearchPersonResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        known_for: zod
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
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Search for TV shows by their original, translated and also known as names.
 * @summary TV
 */
export const searchTvQueryIncludeAdultDefault = false;
export const searchTvQueryLanguageDefault = `en-US`;
export const searchTvQueryPageDefault = 1;

export const SearchTvQueryParams = zod.strictObject({
  query: zod.string(),
  first_air_date_year: zod
    .int()
    .optional()
    .describe("Search only the first air date. Valid values are: 1000..9999"),
  include_adult: zod.boolean().default(searchTvQueryIncludeAdultDefault),
  language: zod.string().default(searchTvQueryLanguageDefault),
  page: zod.int().default(searchTvQueryPageDefault),
  year: zod
    .int()
    .optional()
    .describe("Search the first air date and all episode air dates. Valid values are: 1000..9999"),
});

export const SearchTvResponse = zod.object({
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
 * Get the trending movies, TV shows and people.
 * @summary All
 */
export const TrendingAllParams = zod.strictObject({
  time_window: zod.enum(["day", "week"]),
});

export const trendingAllQueryLanguageDefault = `en-US`;

export const TrendingAllQueryParams = zod.strictObject({
  language: zod
    .string()
    .default(trendingAllQueryLanguageDefault)
    .describe("`ISO-639-1`-`ISO-3166-1` code"),
});

export const TrendingAllResponse = zod.object({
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
        name: zod.string().optional(),
        first_air_date: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the trending movies on TMDB.
 * @summary Movies
 */
export const TrendingMoviesParams = zod.strictObject({
  time_window: zod.enum(["day", "week"]),
});

export const trendingMoviesQueryLanguageDefault = `en-US`;

export const TrendingMoviesQueryParams = zod.strictObject({
  language: zod
    .string()
    .default(trendingMoviesQueryLanguageDefault)
    .describe("`ISO-639-1`-`ISO-3166-1` code"),
});

export const TrendingMoviesResponse = zod.object({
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
        name: zod.string().optional(),
        first_air_date: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the trending people on TMDB.
 * @summary People
 */
export const TrendingPeopleParams = zod.strictObject({
  time_window: zod.enum(["day", "week"]),
});

export const trendingPeopleQueryLanguageDefault = `en-US`;

export const TrendingPeopleQueryParams = zod.strictObject({
  language: zod
    .string()
    .default(trendingPeopleQueryLanguageDefault)
    .describe("`ISO-639-1`-`ISO-3166-1` code"),
});

export const TrendingPeopleResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        media_type: zod.string().optional(),
        popularity: zod.number().optional(),
        gender: zod.int().optional(),
        known_for_department: zod.string().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        known_for: zod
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
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the trending TV shows on TMDB.
 * @summary TV
 */
export const TrendingTvParams = zod.strictObject({
  time_window: zod.enum(["day", "week"]),
});

export const trendingTvQueryLanguageDefault = `en-US`;

export const TrendingTvQueryParams = zod.strictObject({
  language: zod
    .string()
    .default(trendingTvQueryLanguageDefault)
    .describe("`ISO-639-1`-`ISO-3166-1` code"),
});

export const TrendingTvResponse = zod.object({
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
 * Get a list of TV shows airing today.
 * @summary Airing Today
 */
export const tvSeriesAiringTodayListQueryLanguageDefault = `en-US`;
export const tvSeriesAiringTodayListQueryPageDefault = 1;

export const TvSeriesAiringTodayListQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesAiringTodayListQueryLanguageDefault),
  page: zod.int().default(tvSeriesAiringTodayListQueryPageDefault),
  timezone: zod.string().optional(),
});

export const TvSeriesAiringTodayListResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        first_air_date: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        origin_country: zod.array(zod.string()).optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a list of TV shows that air in the next 7 days.
 * @summary On The Air
 */
export const tvSeriesOnTheAirListQueryLanguageDefault = `en-US`;
export const tvSeriesOnTheAirListQueryPageDefault = 1;

export const TvSeriesOnTheAirListQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesOnTheAirListQueryLanguageDefault),
  page: zod.int().default(tvSeriesOnTheAirListQueryPageDefault),
  timezone: zod.string().optional(),
});

export const TvSeriesOnTheAirListResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        first_air_date: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        origin_country: zod.array(zod.string()).optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        adult: zod.boolean().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a list of TV shows ordered by popularity.
 * @summary Popular
 */
export const tvSeriesPopularListQueryLanguageDefault = `en-US`;
export const tvSeriesPopularListQueryPageDefault = 1;

export const TvSeriesPopularListQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesPopularListQueryLanguageDefault),
  page: zod.int().default(tvSeriesPopularListQueryPageDefault),
});

export const TvSeriesPopularListResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        first_air_date: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        origin_country: zod.array(zod.string()).optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get a list of TV shows ordered by rating.
 * @summary Top Rated
 */
export const tvSeriesTopRatedListQueryLanguageDefault = `en-US`;
export const tvSeriesTopRatedListQueryPageDefault = 1;

export const TvSeriesTopRatedListQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesTopRatedListQueryLanguageDefault),
  page: zod.int().default(tvSeriesTopRatedListQueryPageDefault),
});

export const TvSeriesTopRatedListResponse = zod.object({
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
        first_air_date: zod.string().optional(),
        genre_ids: zod.array(zod.int()).optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        origin_country: zod.array(zod.string()).optional(),
        original_language: zod.string().optional(),
        original_name: zod.string().optional(),
        overview: zod.string().optional(),
        popularity: zod.number().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the details of a TV show.
 * @summary Details
 */
export const TvSeriesDetailsParams = zod.strictObject({
  series_id: zod.int(),
});

export const tvSeriesDetailsQueryLanguageDefault = `en-US`;

export const TvSeriesDetailsQueryParams = zod.strictObject({
  append_to_response: zod
    .string()
    .optional()
    .describe("comma separated list of endpoints within this namespace, 20 items max"),
  language: zod.string().default(tvSeriesDetailsQueryLanguageDefault),
});

export const TvSeriesDetailsResponse = zod.object({
  adult: zod.boolean().optional(),
  backdrop_path: zod.union([zod.string(), zod.null()]).optional(),
  created_by: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        credit_id: zod.string().optional(),
        name: zod.string().optional(),
        gender: zod.int().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
      }),
    )
    .optional(),
  episode_run_time: zod.array(zod.int()).optional(),
  first_air_date: zod.string().optional(),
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
  in_production: zod.boolean().optional(),
  languages: zod.array(zod.string()).optional(),
  last_air_date: zod.string().optional(),
  last_episode_to_air: zod
    .object({
      id: zod.int().optional(),
      name: zod.string().optional(),
      overview: zod.string().optional(),
      vote_average: zod.number().optional(),
      vote_count: zod.int().optional(),
      air_date: zod.string().optional(),
      episode_number: zod.int().optional(),
      production_code: zod.string().optional(),
      runtime: zod.int().optional(),
      season_number: zod.int().optional(),
      show_id: zod.int().optional(),
      still_path: zod.string().optional(),
    })
    .optional(),
  name: zod.string().optional(),
  next_episode_to_air: zod.unknown().optional(),
  networks: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        logo_path: zod.union([zod.string(), zod.null()]).optional(),
        name: zod.string().optional(),
        origin_country: zod.string().optional(),
      }),
    )
    .optional(),
  number_of_episodes: zod.int().optional(),
  number_of_seasons: zod.int().optional(),
  origin_country: zod.array(zod.string()).optional(),
  original_language: zod.string().optional(),
  original_name: zod.string().optional(),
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
  seasons: zod
    .array(
      zod.object({
        air_date: zod.string().optional(),
        episode_count: zod.int().optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.union([zod.string(), zod.null()]).optional(),
        season_number: zod.int().optional(),
        vote_average: zod.number().optional(),
      }),
    )
    .optional(),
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
  type: zod.string().optional(),
  vote_average: zod.number().optional(),
  vote_count: zod.int().optional(),
});

/**
 * Get the rating, watchlist and favourite status.
 * @summary Account States
 */
export const TvSeriesAccountStatesParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesAccountStatesQueryParams = zod.strictObject({
  session_id: zod.string().optional(),
  guest_session_id: zod.string().optional(),
});

export const TvSeriesAccountStatesResponse = zod.object({
  id: zod.int().optional(),
  favorite: zod.boolean().optional(),
  rated: zod
    .object({
      value: zod.int().optional(),
    })
    .optional(),
  watchlist: zod.boolean().optional(),
});

/**
 * Get the aggregate credits (cast and crew) that have been added to a TV show.
 * @summary Aggregate Credits
 */
export const TvSeriesAggregateCreditsParams = zod.strictObject({
  series_id: zod.int(),
});

export const tvSeriesAggregateCreditsQueryLanguageDefault = `en-US`;

export const TvSeriesAggregateCreditsQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesAggregateCreditsQueryLanguageDefault),
});

export const TvSeriesAggregateCreditsResponse = zod.object({
  cast: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        roles: zod
          .array(
            zod.object({
              credit_id: zod.string().optional(),
              character: zod.string().optional(),
              episode_count: zod.int().optional(),
            }),
          )
          .optional(),
        total_episode_count: zod.int().optional(),
        order: zod.int().optional(),
      }),
    )
    .optional(),
  crew: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        jobs: zod
          .array(
            zod.object({
              credit_id: zod.string().optional(),
              job: zod.string().optional(),
              episode_count: zod.int().optional(),
            }),
          )
          .optional(),
        department: zod.string().optional(),
        total_episode_count: zod.int().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get the alternative titles that have been added to a TV show.
 * @summary Alternative Titles
 */
export const TvSeriesAlternativeTitlesParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesAlternativeTitlesResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        title: zod.string().optional(),
        type: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the recent changes for a TV show.
 * @summary Changes
 */
export const TvSeriesChangesParams = zod.strictObject({
  series_id: zod.int(),
});

export const tvSeriesChangesQueryPageDefault = 1;

export const TvSeriesChangesQueryParams = zod.strictObject({
  end_date: zod.string().optional(),
  page: zod.int().default(tvSeriesChangesQueryPageDefault),
  start_date: zod.string().optional(),
});

export const TvSeriesChangesResponse = zod.object({
  changes: zod
    .array(
      zod.object({
        key: zod.string().optional(),
        items: zod
          .array(
            zod.object({
              id: zod.string().optional(),
              action: zod.string().optional(),
              time: zod.string().optional(),
              iso_639_1: zod.string().optional(),
              iso_3166_1: zod.string().optional(),
              value: zod
                .object({
                  poster: zod
                    .object({
                      file_path: zod.string().optional(),
                      iso_639_1: zod.string().optional(),
                    })
                    .optional(),
                })
                .optional(),
              original_value: zod
                .object({
                  poster: zod
                    .object({
                      file_path: zod.string().optional(),
                      iso_639_1: zod.string().optional(),
                    })
                    .optional(),
                })
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Get the content ratings that have been added to a TV show.
 * @summary Content Ratings
 */
export const TvSeriesContentRatingsParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesContentRatingsResponse = zod.object({
  results: zod
    .array(
      zod.object({
        descriptors: zod.array(zod.unknown()).optional(),
        iso_3166_1: zod.string().optional(),
        rating: zod.string().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get the latest season credits of a TV show.
 * @summary Credits
 */
export const TvSeriesCreditsParams = zod.strictObject({
  series_id: zod.int(),
});

export const tvSeriesCreditsQueryLanguageDefault = `en-US`;

export const TvSeriesCreditsQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesCreditsQueryLanguageDefault),
});

export const TvSeriesCreditsResponse = zod.object({
  cast: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        order: zod.int().optional(),
      }),
    )
    .optional(),
  crew: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        credit_id: zod.string().optional(),
        department: zod.string().optional(),
        job: zod.string().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get the episode groups that have been added to a TV show.
 * @summary Episode Groups
 */
export const TvSeriesEpisodeGroupsParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesEpisodeGroupsResponse = zod.object({
  results: zod
    .array(
      zod.object({
        description: zod.string().optional(),
        episode_count: zod.int().optional(),
        group_count: zod.int().optional(),
        id: zod.string().optional(),
        name: zod.string().optional(),
        network: zod
          .object({
            id: zod.int().optional(),
            logo_path: zod.union([zod.string(), zod.null()]).optional(),
            name: zod.string().optional(),
            origin_country: zod.string().optional(),
          })
          .optional(),
        type: zod.int().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get a list of external IDs that have been added to a TV show.
 * @summary External IDs
 */
export const TvSeriesExternalIdsParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesExternalIdsResponse = zod.object({
  id: zod.int().optional(),
  imdb_id: zod.union([zod.string(), zod.null()]).optional(),
  freebase_mid: zod.string().optional(),
  freebase_id: zod.string().optional(),
  tvdb_id: zod.int().optional(),
  tvrage_id: zod.int().optional(),
  wikidata_id: zod.string().optional(),
  facebook_id: zod.string().optional(),
  instagram_id: zod.string().optional(),
  twitter_id: zod.string().optional(),
});

/**
 * Get the images that belong to a TV series.
 * @summary Images
 */
export const TvSeriesImagesParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesImagesQueryParams = zod.strictObject({
  include_image_language: zod
    .string()
    .optional()
    .describe(
      "specify a comma separated list of ISO-639-1 values to query, for example: `en-US,null`",
    ),
  language: zod.string().optional(),
});

export const TvSeriesImagesResponse = zod.object({
  backdrops: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.unknown().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
  logos: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
  posters: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get a list of keywords that have been added to a TV show.
 * @summary Keywords
 */
export const TvSeriesKeywordsParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesKeywordsResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        name: zod.string().optional(),
        id: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the newest TV show ID.
 * @summary Latest
 */
export const TvSeriesLatestIdResponse = zod.object({
  adult: zod.boolean().optional(),
  backdrop_path: zod.union([zod.unknown(), zod.null()]).optional(),
  created_by: zod.array(zod.unknown()).optional(),
  episode_run_time: zod.array(zod.unknown()).optional(),
  first_air_date: zod.string().optional(),
  genres: zod.array(zod.unknown()).optional(),
  homepage: zod.union([zod.string(), zod.null()]).optional(),
  id: zod.int().optional(),
  in_production: zod.boolean().optional(),
  languages: zod.array(zod.unknown()).optional(),
  last_air_date: zod.string().optional(),
  last_episode_to_air: zod
    .object({
      id: zod.int().optional(),
      name: zod.string().optional(),
      overview: zod.string().optional(),
      vote_average: zod.number().optional(),
      vote_count: zod.int().optional(),
      air_date: zod.string().optional(),
      episode_number: zod.int().optional(),
      production_code: zod.string().optional(),
      runtime: zod.unknown().optional(),
      season_number: zod.int().optional(),
      show_id: zod.int().optional(),
      still_path: zod.unknown().optional(),
    })
    .optional(),
  name: zod.string().optional(),
  next_episode_to_air: zod.unknown().optional(),
  networks: zod.array(zod.unknown()).optional(),
  number_of_episodes: zod.int().optional(),
  number_of_seasons: zod.int().optional(),
  origin_country: zod.array(zod.string()).optional(),
  original_language: zod.string().optional(),
  original_name: zod.string().optional(),
  overview: zod.string().optional(),
  popularity: zod.int().optional(),
  poster_path: zod.union([zod.unknown(), zod.null()]).optional(),
  production_companies: zod.array(zod.unknown()).optional(),
  production_countries: zod.array(zod.unknown()).optional(),
  seasons: zod
    .array(
      zod.object({
        air_date: zod.unknown().optional(),
        episode_count: zod.int().optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        overview: zod.string().optional(),
        poster_path: zod.union([zod.unknown(), zod.null()]).optional(),
        season_number: zod.int().optional(),
      }),
    )
    .optional(),
  spoken_languages: zod.array(zod.unknown()).optional(),
  status: zod.string().optional(),
  tagline: zod.string().optional(),
  type: zod.string().optional(),
  vote_average: zod.number().optional(),
  vote_count: zod.int().optional(),
});

/**
 * Get the lists that a TV series has been added to.
 * @summary Lists
 */
export const ListsCopyParams = zod.strictObject({
  series_id: zod.int(),
});

export const listsCopyQueryLanguageDefault = `en-US`;
export const listsCopyQueryPageDefault = 1;

export const ListsCopyQueryParams = zod.strictObject({
  language: zod.string().default(listsCopyQueryLanguageDefault),
  page: zod.int().default(listsCopyQueryPageDefault),
});

export const ListsCopyResponse = zod.object({
  id: zod.int().optional(),
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        description: zod.string().optional(),
        favorite_count: zod.int().optional(),
        id: zod.int().optional(),
        item_count: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        iso_3166_1: zod.string().optional(),
        name: zod.string().optional(),
        poster_path: zod.union([zod.unknown(), zod.null()]).optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * @summary Recommendations
 */
export const TvSeriesRecommendationsParams = zod.strictObject({
  series_id: zod.int(),
});

export const tvSeriesRecommendationsQueryLanguageDefault = `en-US`;
export const tvSeriesRecommendationsQueryPageDefault = 1;

export const TvSeriesRecommendationsQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesRecommendationsQueryLanguageDefault),
  page: zod.int().default(tvSeriesRecommendationsQueryPageDefault),
});

export const TvSeriesRecommendationsResponse = zod.object({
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
 * Get the reviews that have been added to a TV show.
 * @summary Reviews
 */
export const TvSeriesReviewsParams = zod.strictObject({
  series_id: zod.int(),
});

export const tvSeriesReviewsQueryLanguageDefault = `en-US`;
export const tvSeriesReviewsQueryPageDefault = 1;

export const TvSeriesReviewsQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesReviewsQueryLanguageDefault),
  page: zod.int().default(tvSeriesReviewsQueryPageDefault),
});

export const TvSeriesReviewsResponse = zod.object({
  id: zod.int().optional(),
  page: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        author: zod.string().optional(),
        author_details: zod
          .object({
            name: zod.string().optional(),
            username: zod.string().optional(),
            avatar_path: zod.string().optional(),
            rating: zod.int().optional(),
          })
          .optional(),
        content: zod.string().optional(),
        created_at: zod.string().optional(),
        id: zod.string().optional(),
        updated_at: zod.string().optional(),
        url: zod.string().optional(),
      }),
    )
    .optional(),
  total_pages: zod.int().optional(),
  total_results: zod.int().optional(),
});

/**
 * Get the seasons and episodes that have screened theatrically.
 * @summary Screened Theatrically
 */
export const TvSeriesScreenedTheatricallyParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesScreenedTheatricallyResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        episode_number: zod.int().optional(),
        season_number: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the similar TV shows.
 * @summary Similar
 */
export const TvSeriesSimilarParams = zod.strictObject({
  series_id: zod.string(),
});

export const tvSeriesSimilarQueryLanguageDefault = `en-US`;
export const tvSeriesSimilarQueryPageDefault = 1;

export const TvSeriesSimilarQueryParams = zod.strictObject({
  language: zod.string().default(tvSeriesSimilarQueryLanguageDefault),
  page: zod.int().default(tvSeriesSimilarQueryPageDefault),
});

export const TvSeriesSimilarResponse = zod.object({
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
 * Get the translations that have been added to a TV show.
 * @summary Translations
 */
export const TvSeriesTranslationsParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesTranslationsResponse = zod.object({
  id: zod.int().optional(),
  translations: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        name: zod.string().optional(),
        english_name: zod.string().optional(),
        data: zod
          .object({
            name: zod.string().optional(),
            overview: zod.string().optional(),
            homepage: zod.union([zod.string(), zod.null()]).optional(),
            tagline: zod.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Get the videos that belong to a TV show.
 * @summary Videos
 */
export const TvSeriesVideosParams = zod.strictObject({
  series_id: zod.int(),
});

export const tvSeriesVideosQueryLanguageDefault = `en-US`;

export const TvSeriesVideosQueryParams = zod.strictObject({
  include_video_language: zod
    .string()
    .optional()
    .describe("filter the list results by language, supports more than one value by using a comma"),
  language: zod.string().default(tvSeriesVideosQueryLanguageDefault),
});

export const TvSeriesVideosResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        iso_639_1: zod.string().optional(),
        iso_3166_1: zod.string().optional(),
        name: zod.string().optional(),
        key: zod.string().optional(),
        site: zod.string().optional(),
        size: zod.int().optional(),
        type: zod.string().optional(),
        official: zod.boolean().optional(),
        published_at: zod.string().optional(),
        id: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the list of streaming providers we have for a TV show.
 * @summary Watch Providers
 */
export const TvSeriesWatchProvidersParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesWatchProvidersResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .object({
      AE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AT: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BB: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BS: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CA: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CL: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DE: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      EC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      EG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ES: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      FI: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      FR: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GB: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GF: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GQ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GT: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HN: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ID: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IL: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IQ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IT: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      JM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      JP: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          rent: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      KE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      KR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      LB: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      LT: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      LY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MD: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MX: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NL: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PL: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          rent: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PS: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PT: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RS: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          ads: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SN: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SV: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TT: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TW: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      UG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      US: zod
        .object({
          link: zod.string().optional(),
          free: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      UY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      VE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ZA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ZM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
    })
    .optional(),
});

/**
 * Rate a TV show and save it to your rated list.
 * @summary Add Rating
 */
export const TvSeriesAddRatingParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesAddRatingQueryParams = zod.strictObject({
  guest_session_id: zod.string().optional(),
  session_id: zod.string().optional(),
});

export const tvSeriesAddRatingHeaderContentTypeDefault = `application/json;charset=utf-8`;

export const TvSeriesAddRatingHeader = zod.object({
  "content-type": zod.string().default(tvSeriesAddRatingHeaderContentTypeDefault),
});

export const TvSeriesAddRatingBody = zod.strictObject({
  value: zod.number().optional(),
});

export const TvSeriesAddRatingResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * @summary Delete Rating
 */
export const TvSeriesDeleteRatingParams = zod.strictObject({
  series_id: zod.int(),
});

export const TvSeriesDeleteRatingQueryParams = zod.strictObject({
  guest_session_id: zod.string().optional(),
  session_id: zod.string().optional(),
});

export const tvSeriesDeleteRatingHeaderContentTypeDefault = `application/json;charset=utf-8`;

export const TvSeriesDeleteRatingHeader = zod.object({
  "content-type": zod.string().default(tvSeriesDeleteRatingHeaderContentTypeDefault),
});

export const TvSeriesDeleteRatingResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Query the details of a TV season.
 * @summary Details
 */
export const TvSeasonDetailsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const tvSeasonDetailsQueryLanguageDefault = `en-US`;

export const TvSeasonDetailsQueryParams = zod.strictObject({
  append_to_response: zod
    .string()
    .optional()
    .describe("comma separated list of endpoints within this namespace, 20 items max"),
  language: zod.string().default(tvSeasonDetailsQueryLanguageDefault),
});

export const TvSeasonDetailsResponse = zod.object({
  _id: zod.string().optional(),
  air_date: zod.string().optional(),
  episodes: zod
    .array(
      zod.object({
        air_date: zod.string().optional(),
        episode_number: zod.int().optional(),
        episode_type: zod.string().optional(),
        id: zod.int().optional(),
        name: zod.string().optional(),
        overview: zod.string().optional(),
        production_code: zod.string().optional(),
        runtime: zod.int().optional(),
        season_number: zod.int().optional(),
        show_id: zod.int().optional(),
        still_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        crew: zod
          .array(
            zod.object({
              department: zod.string().optional(),
              job: zod.string().optional(),
              credit_id: zod.string().optional(),
              adult: zod.boolean().optional(),
              gender: zod.int().optional(),
              id: zod.int().optional(),
              known_for_department: zod.string().optional(),
              name: zod.string().optional(),
              original_name: zod.string().optional(),
              popularity: zod.number().optional(),
              profile_path: zod.union([zod.string(), zod.null()]).optional(),
            }),
          )
          .optional(),
        guest_stars: zod
          .array(
            zod.object({
              character: zod.string().optional(),
              credit_id: zod.string().optional(),
              order: zod.int().optional(),
              adult: zod.boolean().optional(),
              gender: zod.int().optional(),
              id: zod.int().optional(),
              known_for_department: zod.string().optional(),
              name: zod.string().optional(),
              original_name: zod.string().optional(),
              popularity: zod.number().optional(),
              profile_path: zod.union([zod.string(), zod.null()]).optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
  name: zod.string().optional(),
  networks: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        logo_path: zod.union([zod.string(), zod.null()]).optional(),
        name: zod.string().optional(),
        origin_country: zod.string().optional(),
      }),
    )
    .optional(),
  overview: zod.string().optional(),
  id: zod.int().optional(),
  poster_path: zod.union([zod.string(), zod.null()]).optional(),
  season_number: zod.int().optional(),
  vote_average: zod.number().optional(),
});

/**
 * Get the rating, watchlist and favourite status.
 * @summary Account States
 */
export const TvSeasonAccountStatesParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const TvSeasonAccountStatesQueryParams = zod.strictObject({
  session_id: zod.string().optional(),
  guest_session_id: zod.string().optional(),
});

export const TvSeasonAccountStatesResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        id: zod.int().optional(),
        episode_number: zod.int().optional(),
        rated: zod
          .object({
            value: zod.int().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Get the aggregate credits (cast and crew) that have been added to a TV season.
 * @summary Aggregate Credits
 */
export const TvSeasonAggregateCreditsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const tvSeasonAggregateCreditsQueryLanguageDefault = `en-US`;

export const TvSeasonAggregateCreditsQueryParams = zod.strictObject({
  language: zod.string().default(tvSeasonAggregateCreditsQueryLanguageDefault),
});

export const TvSeasonAggregateCreditsResponse = zod.object({
  cast: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        roles: zod
          .array(
            zod.object({
              credit_id: zod.string().optional(),
              character: zod.string().optional(),
              episode_count: zod.int().optional(),
            }),
          )
          .optional(),
        total_episode_count: zod.int().optional(),
        order: zod.int().optional(),
      }),
    )
    .optional(),
  crew: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.unknown(), zod.null()]).optional(),
        jobs: zod
          .array(
            zod.object({
              credit_id: zod.string().optional(),
              job: zod.string().optional(),
              episode_count: zod.int().optional(),
            }),
          )
          .optional(),
        department: zod.string().optional(),
        total_episode_count: zod.int().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get the recent changes for a TV season.
 * @summary Changes
 */
export const TvSeasonChangesByIdParams = zod.strictObject({
  season_id: zod.int(),
});

export const tvSeasonChangesByIdQueryPageDefault = 1;

export const TvSeasonChangesByIdQueryParams = zod.strictObject({
  end_date: zod.string().optional(),
  page: zod.int().default(tvSeasonChangesByIdQueryPageDefault),
  start_date: zod.string().optional(),
});

export const TvSeasonChangesByIdResponse = zod.object({
  changes: zod
    .array(
      zod.object({
        key: zod.string().optional(),
        items: zod
          .array(
            zod.object({
              id: zod.string().optional(),
              action: zod.string().optional(),
              time: zod.string().optional(),
              value: zod
                .object({
                  episode_id: zod.int().optional(),
                  episode_number: zod.int().optional(),
                })
                .optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * @summary Credits
 */
export const TvSeasonCreditsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const tvSeasonCreditsQueryLanguageDefault = `en-US`;

export const TvSeasonCreditsQueryParams = zod.strictObject({
  language: zod.string().default(tvSeasonCreditsQueryLanguageDefault),
});

export const TvSeasonCreditsResponse = zod.object({
  cast: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        order: zod.int().optional(),
      }),
    )
    .optional(),
  crew: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.unknown(), zod.null()]).optional(),
        credit_id: zod.string().optional(),
        department: zod.string().optional(),
        job: zod.string().optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get a list of external IDs that have been added to a TV season.
 * @summary External IDs
 */
export const TvSeasonExternalIdsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const TvSeasonExternalIdsResponse = zod.object({
  id: zod.int().optional(),
  freebase_mid: zod.string().optional(),
  freebase_id: zod.string().optional(),
  tvdb_id: zod.int().optional(),
  tvrage_id: zod.unknown().optional(),
  wikidata_id: zod.string().optional(),
});

/**
 * Get the images that belong to a TV season.
 * @summary Images
 */
export const TvSeasonImagesParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const TvSeasonImagesQueryParams = zod.strictObject({
  include_image_language: zod
    .string()
    .optional()
    .describe(
      "specify a comma separated list of ISO-639-1 values to query, for example: `en-US,null`",
    ),
  language: zod.string().optional(),
});

export const TvSeasonImagesResponse = zod.object({
  id: zod.int().optional(),
  posters: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.string().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the translations for a TV season.
 * @summary Translations
 */
export const TvSeasonTranslationsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const TvSeasonTranslationsResponse = zod.object({
  id: zod.int().optional(),
  translations: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        name: zod.string().optional(),
        english_name: zod.string().optional(),
        data: zod
          .object({
            name: zod.string().optional(),
            overview: zod.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Get the videos that belong to a TV season.
 * @summary Videos
 */
export const TvSeasonVideosParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const tvSeasonVideosQueryLanguageDefault = `en-US`;

export const TvSeasonVideosQueryParams = zod.strictObject({
  include_video_language: zod
    .string()
    .optional()
    .describe("filter the list results by language, supports more than one value by using a comma"),
  language: zod.string().default(tvSeasonVideosQueryLanguageDefault),
});

export const TvSeasonVideosResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        iso_639_1: zod.string().optional(),
        iso_3166_1: zod.string().optional(),
        name: zod.string().optional(),
        key: zod.string().optional(),
        site: zod.string().optional(),
        size: zod.int().optional(),
        type: zod.string().optional(),
        official: zod.boolean().optional(),
        published_at: zod.string().optional(),
        id: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the list of streaming providers we have for a TV season.
 * @summary Watch Providers
 */
export const TvSeasonWatchProvidersParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
});

export const tvSeasonWatchProvidersQueryLanguageDefault = `en-US`;

export const TvSeasonWatchProvidersQueryParams = zod.strictObject({
  language: zod.string().default(tvSeasonWatchProvidersQueryLanguageDefault),
});

export const TvSeasonWatchProvidersResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .object({
      AD: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AT: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      AU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BB: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BE: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BS: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      BZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CH: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CL: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      CZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      DO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      EC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      EG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ES: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      FI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      FR: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GB: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GG: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GQ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GT: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      GY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HN: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      HU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ID: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IN: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IQ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      IT: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      JM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      JO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      JP: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          rent: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      KE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      LB: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      LC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MD: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ME: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ML: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MX: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      MZ: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NL: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      NZ: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      OM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PL: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PT: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      PY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      QA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RO: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RS: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      RU: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SE: zod
        .object({
          link: zod.string().optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SG: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SI: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SK: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SN: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      SV: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TC: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TD: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TH: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TR: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TT: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      TW: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      US: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
          buy: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      UY: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      VE: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ZA: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ZM: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
      ZW: zod
        .object({
          link: zod.string().optional(),
          flatrate: zod
            .array(
              zod.object({
                logo_path: zod.union([zod.string(), zod.null()]).optional(),
                provider_id: zod.int().optional(),
                provider_name: zod.string().optional(),
                display_priority: zod.int().optional(),
              }),
            )
            .optional(),
        })
        .optional(),
    })
    .optional(),
});

/**
 * Query the details of a TV episode.
 * @summary Details
 */
export const TvEpisodeDetailsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.int(),
});

export const tvEpisodeDetailsQueryLanguageDefault = `en-US`;

export const TvEpisodeDetailsQueryParams = zod.strictObject({
  append_to_response: zod
    .string()
    .optional()
    .describe("comma separated list of endpoints within this namespace, 20 items max"),
  language: zod.string().default(tvEpisodeDetailsQueryLanguageDefault),
});

export const TvEpisodeDetailsResponse = zod.object({
  air_date: zod.string().optional(),
  crew: zod
    .array(
      zod.object({
        department: zod.string().optional(),
        job: zod.string().optional(),
        credit_id: zod.string().optional(),
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
      }),
    )
    .optional(),
  episode_number: zod.int().optional(),
  guest_stars: zod
    .array(
      zod.object({
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        order: zod.int().optional(),
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
      }),
    )
    .optional(),
  name: zod.string().optional(),
  overview: zod.string().optional(),
  id: zod.int().optional(),
  production_code: zod.string().optional(),
  runtime: zod.int().optional(),
  season_number: zod.int().optional(),
  still_path: zod.string().optional(),
  vote_average: zod.number().optional(),
  vote_count: zod.int().optional(),
});

/**
 * Get the rating, watchlist and favourite status.
 * @summary Account States
 */
export const TvEpisodeAccountStatesParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.int(),
});

export const TvEpisodeAccountStatesQueryParams = zod.strictObject({
  session_id: zod.string().optional(),
  guest_session_id: zod.string().optional(),
});

export const TvEpisodeAccountStatesResponse = zod.object({
  id: zod.int().optional(),
  favorite: zod.boolean().optional(),
  rated: zod
    .object({
      value: zod.int().optional(),
    })
    .optional(),
  watchlist: zod.boolean().optional(),
});

/**
 * Get the recent changes for a TV episode.
 * @summary Changes
 */
export const TvEpisodeChangesByIdParams = zod.strictObject({
  episode_id: zod.int(),
});

export const TvEpisodeChangesByIdResponse = zod.object({
  changes: zod
    .array(
      zod.object({
        key: zod.string().optional(),
        items: zod
          .array(
            zod.object({
              id: zod.string().optional(),
              action: zod.string().optional(),
              time: zod.string().optional(),
              value: zod.string().optional(),
            }),
          )
          .optional(),
      }),
    )
    .optional(),
});

/**
 * @summary Credits
 */
export const TvEpisodeCreditsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.int(),
});

export const tvEpisodeCreditsQueryLanguageDefault = `en-US`;

export const TvEpisodeCreditsQueryParams = zod.strictObject({
  language: zod.string().default(tvEpisodeCreditsQueryLanguageDefault),
});

export const TvEpisodeCreditsResponse = zod.object({
  cast: zod
    .array(
      zod.object({
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        order: zod.int().optional(),
      }),
    )
    .optional(),
  crew: zod
    .array(
      zod.object({
        department: zod.string().optional(),
        job: zod.string().optional(),
        credit_id: zod.string().optional(),
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
      }),
    )
    .optional(),
  guest_stars: zod
    .array(
      zod.object({
        character: zod.string().optional(),
        credit_id: zod.string().optional(),
        order: zod.int().optional(),
        adult: zod.boolean().optional(),
        gender: zod.int().optional(),
        id: zod.int().optional(),
        known_for_department: zod.string().optional(),
        name: zod.string().optional(),
        original_name: zod.string().optional(),
        popularity: zod.number().optional(),
        profile_path: zod.union([zod.string(), zod.null()]).optional(),
      }),
    )
    .optional(),
  id: zod.int().optional(),
});

/**
 * Get a list of external IDs that have been added to a TV episode.
 * @summary External IDs
 */
export const TvEpisodeExternalIdsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.string(),
});

export const TvEpisodeExternalIdsResponse = zod.object({
  id: zod.int().optional(),
  imdb_id: zod.union([zod.string(), zod.null()]).optional(),
  freebase_mid: zod.string().optional(),
  freebase_id: zod.string().optional(),
  tvdb_id: zod.int().optional(),
  tvrage_id: zod.int().optional(),
  wikidata_id: zod.string().optional(),
});

/**
 * Get the images that belong to a TV episode.
 * @summary Images
 */
export const TvEpisodeImagesParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.int(),
});

export const TvEpisodeImagesQueryParams = zod.strictObject({
  include_image_language: zod
    .string()
    .optional()
    .describe(
      "specify a comma separated list of ISO-639-1 values to query, for example: `en-US,null`",
    ),
  language: zod.string().optional(),
});

export const TvEpisodeImagesResponse = zod.object({
  id: zod.int().optional(),
  stills: zod
    .array(
      zod.object({
        aspect_ratio: zod.number().optional(),
        height: zod.int().optional(),
        iso_639_1: zod.unknown().optional(),
        file_path: zod.string().optional(),
        vote_average: zod.number().optional(),
        vote_count: zod.int().optional(),
        width: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the translations that have been added to a TV episode.
 * @summary Translations
 */
export const TvEpisodeTranslationsParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.int(),
});

export const TvEpisodeTranslationsResponse = zod.object({
  id: zod.int().optional(),
  translations: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        iso_639_1: zod.string().optional(),
        name: zod.string().optional(),
        english_name: zod.string().optional(),
        data: zod
          .object({
            name: zod.string().optional(),
            overview: zod.string().optional(),
          })
          .optional(),
      }),
    )
    .optional(),
});

/**
 * Get the videos that belong to a TV episode.
 * @summary Videos
 */
export const TvEpisodeVideosParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.int(),
});

export const tvEpisodeVideosQueryLanguageDefault = `en-US`;

export const TvEpisodeVideosQueryParams = zod.strictObject({
  include_video_language: zod
    .string()
    .optional()
    .describe("filter the list results by language, supports more than one value by using a comma"),
  language: zod.string().default(tvEpisodeVideosQueryLanguageDefault),
});

export const TvEpisodeVideosResponse = zod.object({
  id: zod.int().optional(),
  results: zod
    .array(
      zod.object({
        iso_639_1: zod.string().optional(),
        iso_3166_1: zod.string().optional(),
        name: zod.string().optional(),
        key: zod.string().optional(),
        site: zod.string().optional(),
        size: zod.int().optional(),
        type: zod.string().optional(),
        official: zod.boolean().optional(),
        published_at: zod.string().optional(),
        id: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Rate a TV episode and save it to your rated list.
 * @summary Add Rating
 */
export const TvEpisodeAddRatingParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.int(),
});

export const TvEpisodeAddRatingQueryParams = zod.strictObject({
  guest_session_id: zod.string().optional(),
  session_id: zod.string().optional(),
});

export const tvEpisodeAddRatingHeaderContentTypeDefault = `application/json;charset=utf-8`;

export const TvEpisodeAddRatingHeader = zod.object({
  "content-type": zod.string().default(tvEpisodeAddRatingHeaderContentTypeDefault),
});

export const TvEpisodeAddRatingBody = zod.strictObject({
  value: zod.number().optional(),
});

export const TvEpisodeAddRatingResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Delete your rating on a TV episode.
 * @summary Delete Rating
 */
export const TvEpisodeDeleteRatingParams = zod.strictObject({
  series_id: zod.int(),
  season_number: zod.int(),
  episode_number: zod.int(),
});

export const TvEpisodeDeleteRatingQueryParams = zod.strictObject({
  guest_session_id: zod.string().optional(),
  session_id: zod.string().optional(),
});

export const tvEpisodeDeleteRatingHeaderContentTypeDefault = `application/json;charset=utf-8`;

export const TvEpisodeDeleteRatingHeader = zod.object({
  "content-type": zod.string().default(tvEpisodeDeleteRatingHeaderContentTypeDefault),
});

export const TvEpisodeDeleteRatingResponse = zod.object({
  status_code: zod.int().optional(),
  status_message: zod.string().optional(),
});

/**
 * Get the details of a TV episode group.
 * @summary Details
 */
export const TvEpisodeGroupDetailsParams = zod.strictObject({
  tv_episode_group_id: zod.string(),
});

export const TvEpisodeGroupDetailsResponse = zod.object({
  description: zod.string().optional(),
  episode_count: zod.int().optional(),
  group_count: zod.int().optional(),
  groups: zod
    .array(
      zod.object({
        id: zod.string().optional(),
        name: zod.string().optional(),
        order: zod.int().optional(),
        episodes: zod
          .array(
            zod.object({
              air_date: zod.string().optional(),
              episode_number: zod.int().optional(),
              id: zod.int().optional(),
              name: zod.string().optional(),
              overview: zod.string().optional(),
              production_code: zod.string().optional(),
              runtime: zod.unknown().optional(),
              season_number: zod.int().optional(),
              show_id: zod.int().optional(),
              still_path: zod.string().optional(),
              vote_average: zod.number().optional(),
              vote_count: zod.int().optional(),
              order: zod.int().optional(),
            }),
          )
          .optional(),
        locked: zod.boolean().optional(),
      }),
    )
    .optional(),
  id: zod.string().optional(),
  name: zod.string().optional(),
  network: zod
    .object({
      id: zod.int().optional(),
      logo_path: zod.union([zod.string(), zod.null()]).optional(),
      name: zod.string().optional(),
      origin_country: zod.string().optional(),
    })
    .optional(),
  type: zod.int().optional(),
});

/**
 * Get the list of the countries we have watch provider (OTT/streaming) data for.
 * @summary Available Regions
 */
export const watchProvidersAvailableRegionsQueryLanguageDefault = `en-US`;

export const WatchProvidersAvailableRegionsQueryParams = zod.strictObject({
  language: zod.string().default(watchProvidersAvailableRegionsQueryLanguageDefault),
});

export const WatchProvidersAvailableRegionsResponse = zod.object({
  results: zod
    .array(
      zod.object({
        iso_3166_1: zod.string().optional(),
        english_name: zod.string().optional(),
        native_name: zod.string().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the list of streaming providers we have for movies.
 * @summary Movie Providers
 */
export const watchProvidersMovieListQueryLanguageDefault = `en-US`;

export const WatchProvidersMovieListQueryParams = zod.strictObject({
  language: zod.string().default(watchProvidersMovieListQueryLanguageDefault),
  watch_region: zod.string().optional(),
});

export const WatchProvidersMovieListResponse = zod.object({
  results: zod
    .array(
      zod.object({
        display_priorities: zod
          .object({
            CA: zod.int().optional(),
            AE: zod.int().optional(),
            AR: zod.int().optional(),
            AT: zod.int().optional(),
            AU: zod.int().optional(),
            BE: zod.int().optional(),
            BO: zod.int().optional(),
            BR: zod.int().optional(),
            BG: zod.int().optional(),
            CH: zod.int().optional(),
            CL: zod.int().optional(),
            CO: zod.int().optional(),
            CR: zod.int().optional(),
            CZ: zod.int().optional(),
            DE: zod.int().optional(),
            DK: zod.int().optional(),
            EC: zod.int().optional(),
            EE: zod.int().optional(),
            EG: zod.int().optional(),
            ES: zod.int().optional(),
            FI: zod.int().optional(),
            FR: zod.int().optional(),
            GB: zod.int().optional(),
            GR: zod.int().optional(),
            GT: zod.int().optional(),
            HK: zod.int().optional(),
            HN: zod.int().optional(),
            HU: zod.int().optional(),
            ID: zod.int().optional(),
            IE: zod.int().optional(),
            IN: zod.int().optional(),
            IT: zod.int().optional(),
            JP: zod.int().optional(),
            LT: zod.int().optional(),
            LV: zod.int().optional(),
            MX: zod.int().optional(),
            MY: zod.int().optional(),
            NL: zod.int().optional(),
            NO: zod.int().optional(),
            NZ: zod.int().optional(),
            PE: zod.int().optional(),
            PH: zod.int().optional(),
            PL: zod.int().optional(),
            PT: zod.int().optional(),
            PY: zod.int().optional(),
            RU: zod.int().optional(),
            SA: zod.int().optional(),
            SE: zod.int().optional(),
            SG: zod.int().optional(),
            SK: zod.int().optional(),
            TH: zod.int().optional(),
            TR: zod.int().optional(),
            TW: zod.int().optional(),
            US: zod.int().optional(),
            VE: zod.int().optional(),
            ZA: zod.int().optional(),
            SI: zod.int().optional(),
            CV: zod.int().optional(),
            GH: zod.int().optional(),
            MU: zod.int().optional(),
            MZ: zod.int().optional(),
            UG: zod.int().optional(),
            IL: zod.int().optional(),
          })
          .optional(),
        display_priority: zod.int().optional(),
        logo_path: zod.union([zod.string(), zod.null()]).optional(),
        provider_name: zod.string().optional(),
        provider_id: zod.int().optional(),
      }),
    )
    .optional(),
});

/**
 * Get the list of streaming providers we have for TV shows.
 * @summary TV Providers
 */
export const watchProviderTvListQueryLanguageDefault = `en-US`;

export const WatchProviderTvListQueryParams = zod.strictObject({
  language: zod.string().default(watchProviderTvListQueryLanguageDefault),
  watch_region: zod.string().optional(),
});

export const WatchProviderTvListResponse = zod.object({
  results: zod
    .array(
      zod.object({
        display_priorities: zod
          .object({
            CA: zod.int().optional(),
            AE: zod.int().optional(),
            AR: zod.int().optional(),
            AT: zod.int().optional(),
            AU: zod.int().optional(),
            BE: zod.int().optional(),
            BO: zod.int().optional(),
            BR: zod.int().optional(),
            BG: zod.int().optional(),
            CH: zod.int().optional(),
            CL: zod.int().optional(),
            CO: zod.int().optional(),
            CR: zod.int().optional(),
            CZ: zod.int().optional(),
            DE: zod.int().optional(),
            DK: zod.int().optional(),
            EC: zod.int().optional(),
            EE: zod.int().optional(),
            EG: zod.int().optional(),
            ES: zod.int().optional(),
            FI: zod.int().optional(),
            FR: zod.int().optional(),
            GB: zod.int().optional(),
            GR: zod.int().optional(),
            GT: zod.int().optional(),
            HK: zod.int().optional(),
            HN: zod.int().optional(),
            HU: zod.int().optional(),
            ID: zod.int().optional(),
            IE: zod.int().optional(),
            IN: zod.int().optional(),
            IT: zod.int().optional(),
            JP: zod.int().optional(),
            LT: zod.int().optional(),
            LV: zod.int().optional(),
            MX: zod.int().optional(),
            MY: zod.int().optional(),
            NL: zod.int().optional(),
            NO: zod.int().optional(),
            NZ: zod.int().optional(),
            PE: zod.int().optional(),
            PH: zod.int().optional(),
            PL: zod.int().optional(),
            PT: zod.int().optional(),
            PY: zod.int().optional(),
            RU: zod.int().optional(),
            SA: zod.int().optional(),
            SE: zod.int().optional(),
            SG: zod.int().optional(),
            SK: zod.int().optional(),
            TH: zod.int().optional(),
            TR: zod.int().optional(),
            TW: zod.int().optional(),
            US: zod.int().optional(),
            VE: zod.int().optional(),
            ZA: zod.int().optional(),
            SI: zod.int().optional(),
            CV: zod.int().optional(),
            GH: zod.int().optional(),
            MU: zod.int().optional(),
            MZ: zod.int().optional(),
            UG: zod.int().optional(),
            IL: zod.int().optional(),
          })
          .optional(),
        display_priority: zod.int().optional(),
        logo_path: zod.union([zod.string(), zod.null()]).optional(),
        provider_name: zod.string().optional(),
        provider_id: zod.int().optional(),
      }),
    )
    .optional(),
});
