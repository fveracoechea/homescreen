import { useState } from "react";
import { PinnedApps, type CatalogApp } from "../pinned-apps/main";
import { useAppIcon } from "./app-icons";

interface AppLogoProps {
  appId: string;
  fallback: string;
  native?: Pick<CatalogApp, "icon"> | undefined;
  imageClassName?: string;
}

export function AppLogo(props: AppLogoProps) {
  const { appId, fallback, native, imageClassName = "h-full w-full object-contain" } = props;
  const logo = PinnedApps.lookup(appId)?.logo;
  const icon = useAppIcon(native?.icon);
  const src = native ? icon : logo && `./media/${logo}`;
  const [failedLogo, setFailedLogo] = useState("");
  return src && src !== failedLogo ? (
    <img
      src={src}
      alt=""
      className={imageClassName}
      decoding="async"
      onError={() => setFailedLogo(src)}
    />
  ) : (
    <span
      aria-hidden="true"
      className="line-clamp-2 w-full min-w-0 text-center text-[length:var(--type-card-title)] leading-tight font-semibold break-words"
    >
      {fallback}
    </span>
  );
}
