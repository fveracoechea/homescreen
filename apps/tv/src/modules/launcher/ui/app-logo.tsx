import { useState } from "react";
import { PinnedApps } from "../pinned-apps/main";

interface AppLogoProps {
  appId: string;
  fallback: string;
}

export function AppLogo(props: AppLogoProps) {
  const { appId, fallback } = props;
  const logo = PinnedApps.lookup(appId)?.logo;
  const [failedLogo, setFailedLogo] = useState("");
  return logo && logo !== failedLogo ? (
    <img
      src={`./media/${logo}`}
      alt=""
      className="h-full w-full object-contain"
      decoding="async"
      onError={() => setFailedLogo(logo)}
    />
  ) : (
    <span
      aria-hidden="true"
      className="line-clamp-2 min-w-0 break-words text-center text-[length:var(--type-card-title)] font-semibold leading-tight"
    >
      {fallback}
    </span>
  );
}
