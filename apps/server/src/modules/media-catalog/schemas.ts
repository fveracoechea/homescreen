import {
  TrendingParams,
  TrendingQueryParams,
  TrendingResponse,
  PopularQueryParams,
  PopularResponse,
  FilmParams,
  FilmQueryParams,
  FilmResponse,
  CreditsParams,
  CreditsQueryParams,
  CreditsResponse,
  VideosParams,
  VideosQueryParams,
  VideosResponse,
  ProvidersParams,
  ProvidersResponse,
} from "@homescreen/contracts/media-catalog/generated/schemas";

export const mediaRoutes = {
  "@get/3/trending/movie/:time_window": {
    params: TrendingParams,
    query: TrendingQueryParams,
    output: TrendingResponse,
  },
  "@get/3/movie/popular": { query: PopularQueryParams, output: PopularResponse },
  "@get/3/movie/:movie_id": { params: FilmParams, query: FilmQueryParams, output: FilmResponse },
  "@get/3/movie/:movie_id/credits": {
    params: CreditsParams,
    query: CreditsQueryParams,
    output: CreditsResponse,
  },
  "@get/3/movie/:movie_id/videos": {
    params: VideosParams,
    query: VideosQueryParams,
    output: VideosResponse,
  },
  "@get/3/movie/:movie_id/watch/providers": { params: ProvidersParams, output: ProvidersResponse },
};
