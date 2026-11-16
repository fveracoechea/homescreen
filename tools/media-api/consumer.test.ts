import { expectTypeOf, test } from "bun:test";
import { useSuspenseQuery, QueryClient } from "@tanstack/preact-query";
import { Movie } from "../../src/modules/movie/main";
import { MediaApi, type MovieDetails } from "../../src/modules/media-api/main";

export function useMovieConsumer() {
  const raw = useSuspenseQuery(Movie.$.details({ id: 11 }));
  const selected = useSuspenseQuery(Movie.$.details({ id: 11, select: Movie.selectors.title }));
  expectTypeOf(raw.data).toEqualTypeOf<MovieDetails>();
  expectTypeOf(selected.data).toEqualTypeOf<string>();
  // @ts-expect-error Movie identifiers come from the generated integer input.
  Movie.$.details({ id: "11" });
  // @ts-expect-error A details read requires one input object.
  Movie.$.details();
  // @ts-expect-error Transport controls are not feature query inputs.
  Movie.$.details({ id: 11, baseURL: "https://example.invalid" });
  // @ts-expect-error Select consumes the generated response, not an invented DTO.
  Movie.$.details({ id: 11, select: (data: string) => data });
  return selected.data;
}

export async function transportConsumer(
  api: ReturnType<typeof MediaApi.create>,
  client: QueryClient,
) {
  const data = await api.movieDetails({ params: { movie_id: 11 }, query: {} });
  expectTypeOf(data).toEqualTypeOf<MovieDetails>();
  const warmed = await client.query(Movie.$.details({ id: 11 }));
  expectTypeOf(warmed).toEqualTypeOf<MovieDetails>();
  // @ts-expect-error Restricted transport rejects caller validation overrides.
  await api.movieDetails({ params: { movie_id: 11 }, query: {}, disableValidation: true });
  // @ts-expect-error Generated path types reject string identifiers.
  await api.movieDetails({ params: { movie_id: "11" }, query: {} });
}

test("consumer contracts are checked by the supported typecheck command", () => {
  expectTypeOf(Movie.selectors.title).returns.toEqualTypeOf<string>();
});
