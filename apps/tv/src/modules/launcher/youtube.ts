import { adapterFor } from "./adapter";

export function youtubePlayer(host: Window) {
  const adapter = adapterFor({ host, mode: "auto" });
  if (adapter.kind !== "native") return null;
  return (videoId: string, signal: AbortSignal) =>
    adapter.launch({
      appId: "youtube.leanback.v4",
      params: { contentTarget: `v=${encodeURIComponent(videoId)}` },
      signal,
    });
}
