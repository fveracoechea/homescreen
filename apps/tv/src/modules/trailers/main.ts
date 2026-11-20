import { watchUrl } from "./watch-url";
import { VideoLink } from "./video-link";
import { Videos } from "./videos";
import { VideoCard } from "./video-card";

/** A validated public YouTube link, not a verified native TV application handoff. */
export const Trailers = {
  watchUrl,
  UI: { VideoLink, Videos, VideoCard },
};
