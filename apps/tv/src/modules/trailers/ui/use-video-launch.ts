import { Launcher } from "../../launcher/main";
import { watchUrl } from "./watch-url";

export function useVideoLaunch(videoId: string) {
  const href = watchUrl(videoId);
  const youtube = Launcher.useYoutubeLaunch();

  function launch() {
    if (href) youtube.open(videoId);
  }

  return { href, native: youtube.native, launch, failed: youtube.failed };
}
