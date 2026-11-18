import { z } from "zod";
import { v4AccountMovieRecommendations } from "@homescreen/contracts/media-recommendations/schemas";

const upstream =
  v4AccountMovieRecommendations["@get/4/account/:account_object_id/movie/recommendations"].output;
const data = upstream
  .strict()
  .extend({ results: z.array(upstream.shape.results.unwrap().element.strict()).optional() });

export const recommendationRequest = z.record(z.string(), z.never());
export const recommendationOutput = z.discriminatedUnion("availability", [
  z.strictObject({ availability: z.literal("available"), data }),
  z.strictObject({ availability: z.literal("unavailable") }),
]);
export const recommendationRoutes = {
  "@get/recommendations/movies": { query: recommendationRequest, output: recommendationOutput },
};
