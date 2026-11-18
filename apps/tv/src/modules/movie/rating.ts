import { mutationOptions } from "@tanstack/preact-query";
import type { MediaApi, MovieId, MovieRating } from "../media-api/main";

interface RatingInput {
  id: MovieId;
}

export function rating(api?: ReturnType<typeof MediaApi.create>) {
  function addRating(input: RatingInput) {
    const { id } = input;
    const scope = api?.session.getSnapshot() ?? "unconfigured";
    return mutationOptions({
      mutationFn: (body: MovieRating) => {
        if (!api) throw new Error("Movie data source is unconfigured");
        return api.addMovieRating({ id, body, scope });
      },
      retry: false,
    });
  }
  return { addRating };
}
