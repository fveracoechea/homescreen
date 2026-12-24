import { useState } from "react";
import { AppWindowIcon } from "lucide-react";
import { PinnedApps } from "../pinned-apps/main";

interface AppLogoProps {
  appId: string;
}

export function AppLogo(props: AppLogoProps) {
  const { appId } = props;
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
    <AppWindowIcon aria-hidden="true" className="h-full max-h-14 w-full max-w-14" />
  );
}
