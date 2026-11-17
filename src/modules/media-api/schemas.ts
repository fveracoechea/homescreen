import { movieDetails } from "./generated/movie-details.registration.generated";
import { accountFavoriteMovies } from "./generated/account-favorite-movies.registration.generated";
import { listDetails } from "./generated/list-details.registration.generated";
import { listAddItems } from "./generated/list-add-items.registration.generated";
import { v3TvSeriesDetails } from "./generated/v3-tv-series-details.generated";
import { v3TvSeasonDetails } from "./generated/v3-tv-season-details.generated";
import { v3TvEpisodeDetails } from "./generated/v3-tv-episode-details.generated";
import { v3TvSeriesAddRating } from "./generated/v3-tv-series-add-rating.generated";
import { v3TvEpisodeAddRating } from "./generated/v3-tv-episode-add-rating.generated";
import { v3DiscoverMovie } from "./generated/v3-discover-movie.generated";
import { v3SearchMovie } from "./generated/v3-search-movie.generated";
import { v3MovieAddRating } from "./generated/v3-movie-add-rating.generated";

export const MediaSchemas = {
  discoverMovie: v3DiscoverMovie,
  searchMovie: v3SearchMovie,
  movieAddRating: v3MovieAddRating,
  movieDetails,
  accountFavoriteMovies,
  listDetails,
  listAddItems,
  tvSeriesDetails: v3TvSeriesDetails,
  tvSeasonDetails: v3TvSeasonDetails,
  tvEpisodeDetails: v3TvEpisodeDetails,
  tvSeriesAddRating: v3TvSeriesAddRating,
  tvEpisodeAddRating: v3TvEpisodeAddRating,
};
