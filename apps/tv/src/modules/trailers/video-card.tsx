import { PlayIcon } from "lucide-preact";
import { tv } from "tailwind-variants";
import { CardLink } from "../../components/card";
import { Text } from "../../components/typography";
import { watchUrl } from "./watch-url";

const styles = tv({
  slots: {
    artwork: [
      "relative flex aspect-video items-center justify-center overflow-hidden",
      "rounded-[var(--radius-card)] bg-[var(--color-panel)]",
    ],
    image: "absolute inset-0 h-full w-full object-cover brightness-75",
    play: [
      "relative flex h-16 w-16 items-center justify-center rounded-full",
      "bg-[var(--color-ink)] text-[var(--color-text)]",
    ],
    icon: "ml-1 h-8 w-8 fill-current",
    copy: "space-y-1 px-1 pt-4",
  },
});
const classes = styles();

interface VideoCardProps {
  title: string;
  artwork: string | null;
  video: { key: string; name: string };
  navId: string;
  row: string;
}

export function VideoCard(props: VideoCardProps) {
  const { title, artwork, video, navId, row } = props;
  const href = watchUrl(video.key);
  if (!href) return null;
  return (
    <div>
      <CardLink
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        data-nav-id={navId}
        data-nav-row={row}
        aria-label={`Watch ${title}: ${video.name} on YouTube (new tab)`}
      >
        <span class={classes.artwork()}>
          {artwork && <img class={classes.image()} src={artwork} alt="" loading="lazy" />}
          <span class={classes.play()} aria-hidden="true">
            <PlayIcon class={classes.icon()} />
          </span>
        </span>
      </CardLink>
      <div class={classes.copy()}>
        <Text as="h3" size="cardTitle">
          {title}
        </Text>
        <Text as="p" size="cardSubtitle" tone="muted">
          {video.name}
        </Text>
      </div>
    </div>
  );
}
