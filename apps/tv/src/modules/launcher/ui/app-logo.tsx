import { useState } from "react";
import { PinnedApps } from "../pinned-apps/main";

interface AppLogoProps {
  appId: string;
  fallback: string;
  native?: { readonly icon?: string } | undefined;
}

export function AppLogo(props: AppLogoProps) {
  const { appId, fallback, native } = props;
  const logo = PinnedApps.lookup(appId)?.logo;
  const src = native ? native.icon : logo && `./media/${logo}`;
  const [failedLogo, setFailedLogo] = useState("");
  return src && src !== failedLogo ? (
    <img
      src={src}
      alt=""
      className="h-full w-full object-contain"
      decoding="async"
      onError={() => setFailedLogo(src)}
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
