import { useEffect, useRef, useState } from "preact/hooks";
import { Launcher } from "../launcher/main";
import { watchUrl } from "./watch-url";

export function useVideoLaunch(videoId: string) {
  const request = useRef<AbortController | null>(null);
  const [failed, setFailed] = useState(false);
  const href = watchUrl(videoId);
  const native = href && typeof window !== "undefined" ? Launcher.youtubePlayer(window) : null;

  useEffect(function cancelLaunchOnUnmount() {
    return () => request.current?.abort();
  }, []);

  function launch() {
    if (!native || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setFailed(false);
    native(videoId, controller.signal)
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      })
      .finally(() => {
        request.current = null;
      });
  }

  return { href, native: !!native, launch, failed };
}
