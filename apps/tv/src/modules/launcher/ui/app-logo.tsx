import { useState } from "preact/hooks";
import { AppWindowIcon } from "lucide-preact";
import { catalogByTarget } from "../catalog";

interface AppLogoProps {
  appId: string;
}

export function AppLogo(props: AppLogoProps) {
  const { appId } = props;
  const logo = catalogByTarget.get(appId)?.logo;
  const [failedLogo, setFailedLogo] = useState("");
  return logo && logo !== failedLogo ? (
    <img
      src={`./media/${logo}`}
      alt=""
      class="h-full w-full object-contain"
      decoding="async"
      onError={() => setFailedLogo(logo)}
    />
  ) : (
    <AppWindowIcon aria-hidden="true" class="h-full max-h-14 w-full max-w-14" />
  );
}
