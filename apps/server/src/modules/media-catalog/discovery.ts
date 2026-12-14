import { cardFields, type CardInput } from "./normalize";

interface TrendingTitle extends CardInput {
  adult?: boolean | undefined;
  media_type?: string | undefined;
  name?: string | undefined;
  first_air_date?: string | undefined;
}

export function trendingCards(results: readonly TrendingTitle[]) {
  return results.flatMap((item) => {
    const { media_type: kind } = item;
    if (item.adult || (kind !== "movie" && kind !== "tv")) return [];
    return [
      {
        ...cardFields({
          ...item,
          title: kind === "tv" ? item.name : item.title,
          release_date: kind === "tv" ? item.first_air_date : item.release_date,
        }),
        kind,
        trailer: null,
      },
    ];
  });
}

interface Video {
  key?: string | undefined;
  name?: string | undefined;
  official?: boolean | undefined;
  published_at?: string | undefined;
  site?: string | undefined;
  type?: string | undefined;
}

export function latestTrailer(results: readonly Video[]) {
  const video = [...results]
    .sort((left, right) => (right.published_at ?? "").localeCompare(left.published_at ?? ""))
    .find(
      (video) =>
        video.site === "YouTube" &&
        video.type === "Trailer" &&
        video.official === true &&
        video.key &&
        /^[A-Za-z0-9_-]{11}$/.test(video.key) &&
        video.name,
    );
  return video?.key && video.name ? { key: video.key, name: video.name } : null;
}
