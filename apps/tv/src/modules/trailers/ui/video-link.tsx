import { Button, ButtonLink } from "../../../components/button/button";
import { Icon } from "../../../components/icon/icon";
import { useVideoLaunch } from "./use-video-launch";

interface VideoLinkProps {
  video: { key: string; name: string };
  navId: string;
  row: string;
}

export function VideoLink(props: VideoLinkProps) {
  const { video, navId, row } = props;
  const { href, native, launch, failed } = useVideoLaunch(video.key);
  if (!href) return null;
  const label = `Open ${video.name} on YouTube`;
  const navigation = { "data-nav-id": navId, "data-nav-row": row };
  if (native)
    return (
      <>
        <Button {...navigation} variant="secondary" aria-label={label} onClick={launch}>
          Open in YouTube
        </Button>
        {failed && <p role="alert">Could not open the YouTube app. Try again.</p>}
      </>
    );
  return (
    <ButtonLink
      {...navigation}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      variant="secondary"
      aria-label={`${label} (new tab)`}
    >
      <Icon name="external" /> Open YouTube link
    </ButtonLink>
  );
}
