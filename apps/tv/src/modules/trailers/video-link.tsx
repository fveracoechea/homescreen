import { ButtonLink } from "../../components/button/button";
import { Icon } from "../../components/icon/icon";
import { watchUrl } from "./watch-url";

interface VideoLinkProps {
  video: { key: string; name: string };
  navId: string;
  row: string;
}

export function VideoLink(props: VideoLinkProps) {
  const { video, navId, row } = props;
  const href = watchUrl(video.key);
  if (!href) return null;
  return (
    <ButtonLink
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      variant="secondary"
      data-nav-id={navId}
      data-nav-row={row}
      aria-label={`Open ${video.name} on YouTube (new tab)`}
    >
      <Icon name="external" /> Open YouTube link
    </ButtonLink>
  );
}
