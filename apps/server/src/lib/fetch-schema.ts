import { createSchema } from "@better-fetch/fetch";
import { statusRoutes } from "@homescreen/contracts/home-status/schemas";
import { v4AccountMovieRecommendations } from "@homescreen/contracts/media-recommendations/schemas";
import { upstreamRoutes } from "../modules/home-status/schemas";
import { actionRoutes, pressRoutes } from "../modules/actions/schemas";
import { recommendationRoutes } from "../modules/recommendations/schemas";
import { healthRoutes } from "../modules/health/schemas";
import { mediaRoutes } from "../modules/media-catalog/schemas";

export const fetchSchema = createSchema(
  {
    ...statusRoutes,
    ...upstreamRoutes,
    ...actionRoutes,
    ...pressRoutes,
    ...recommendationRoutes,
    ...v4AccountMovieRecommendations,
    ...healthRoutes,
    ...mediaRoutes,
  },
  { strict: true },
);
