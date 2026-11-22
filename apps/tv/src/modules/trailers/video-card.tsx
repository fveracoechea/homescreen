import { PlayIcon } from "lucide-preact";
import { tv } from "tailwind-variants";
import { CardLink } from "../../components/card/card";
import { Text } from "../../components/typography/typography";
import { watchUrl } from "./watch-url";
import { MediaImage } from "../../components/media-image/media-image";
import { carouselImageSizes } from "../../components/carousel/carousel";

const styles = tv({
  slots: {
    artwork: [
      "relative block aspect-video overflow-hidden",
      "rounded-[var(--radius-card)] bg-[var(--color-panel)]",
    ],
    image: "absolute inset-0 h-full w-full object-cover",
    play: [
      "pointer-events-none absolute bottom-3 right-3",
      "flex h-12 w-12 items-center justify-center rounded-full",
      "bg-[var(--color-play-overlay)] text-[var(--color-text)]",
    ],
    icon: "ml-0.5 h-6 w-6 fill-current",
    copy: "space-y-1 px-1 pt-4",
    title: "min-h-[2.6em] line-clamp-2 text-[length:var(--type-card-title)]",
    subtitle: "line-clamp-1",
  },
});
const classes = styles();

interface VideoCardProps {
  title: string;
  artwork: string | null;
  video: { key: string; name: string };
  navId: string;
  row: string;
  source?: "live" | "snapshot";
}

export function VideoCard(props: VideoCardProps) {
  const { title, artwork, video, navId, row, source = "snapshot" } = props;
  const href = watchUrl(video.key);
  if (!href) return null;
  const thumbnail = `https://i.ytimg.com/vi/${video.key}/maxresdefault.jpg`;
  const fallback = `https://i.ytimg.com/vi/${video.key}/hqdefault.jpg`;
  const image = source === "live" ? thumbnail : artwork;
  function fallbackImage(element: HTMLImageElement) {
    const current = element.getAttribute("src");
    if (current === thumbnail) element.src = fallback;
    else if (current === fallback && artwork) element.src = artwork;
    else element.hidden = true;
  }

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
          {image && (
            <MediaImage
              class={classes.image()}
              src={image}
              kind="thumbnail"
              sizes={carouselImageSizes.wide}
              alt=""
              loading="lazy"
              onError={(event) => fallbackImage(event.currentTarget)}
              onLoad={(event) => {
                const element = event.currentTarget;
                if (element.src.startsWith("https://i.ytimg.com/") && element.naturalWidth <= 120)
                  fallbackImage(element);
              }}
            />
          )}
          <span class={classes.play()} aria-hidden="true">
            <PlayIcon class={classes.icon()} />
          </span>
        </span>
      </CardLink>
      <div class={classes.copy()}>
        <div class={classes.title()}>
          <Text as="h3" size="cardTitle">
            {title}
          </Text>
        </div>
        <div class={classes.subtitle()}>
          <Text as="p" size="cardSubtitle" tone="muted">
            {video.name}
          </Text>
        </div>
      </div>
    </div>
  );
}
