import { z } from "zod";
import { MediaSchemas } from "../../../../src/modules/media-api/schemas";

const upstream =
  MediaSchemas.accountRecommendations["@get/4/account/:account_object_id/movie/recommendations"]
    .output;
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
