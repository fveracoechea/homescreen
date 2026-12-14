import { tvHost } from "../../runtime";
import { useLaunch } from "./launch-mutation";

export function useYoutubeLaunch() {
  const { start, mutation } = useLaunch(tvHost, "youtube.leanback.v4");
  const native = tvHost.kind === "native";
  return {
    native,
    failed: mutation.isError,
    open(videoId: string) {
      if (native) start({ contentTarget: `v=${encodeURIComponent(videoId)}` });
    },
  };
}
