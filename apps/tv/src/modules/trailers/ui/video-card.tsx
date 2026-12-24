import { PlayIcon } from "lucide-react";
import { tv } from "tailwind-variants";
import { CardButton, CardLink } from "../../../components/card/card";
import { CardCorner } from "../../../components/card/card-corner";
import { Text } from "../../../components/typography/typography";
import { useVideoLaunch } from "./use-video-launch";
import { MediaImage } from "../../../components/media-image/media-image";
import { carouselImageSizes } from "../../../components/carousel/carousel";

const styles = tv({
  slots: {
    artwork: [
      "relative block aspect-video overflow-hidden",
      "rounded-[var(--radius-card)] bg-[var(--color-panel)]",
    ],
    image: "absolute inset-0 h-full w-full object-cover",
    copy: "space-y-1 px-1 pt-4",
    title: "line-clamp-2 text-[length:var(--type-card-title)]",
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
}

export function VideoCard(props: VideoCardProps) {
  const { title, artwork, video, navId, row } = props;
  const { href, native, launch, failed } = useVideoLaunch(video.key);
  if (!href) return null;
  const thumbnail = `https://i.ytimg.com/vi/${video.key}/maxresdefault.jpg`;
  const fallback = `https://i.ytimg.com/vi/${video.key}/hqdefault.jpg`;
  const image = thumbnail;
  function fallbackImage(element: HTMLImageElement) {
    const current = element.getAttribute("src");
    if (current === thumbnail) element.src = fallback;
    else if (current === fallback && artwork) element.src = artwork;
    else element.hidden = true;
  }

  const label = `Watch ${title}: ${video.name} on YouTube`;
  const navigation = { "data-nav-id": navId, "data-nav-row": row };
  const thumbnailContent = (
    <span className={classes.artwork()}>
      {image && (
        <MediaImage
          className={classes.image()}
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
      <CardCorner>
        <PlayIcon />
      </CardCorner>
    </span>
  );
  return (
    <div>
      {native ? (
        <CardButton {...navigation} aria-label={label} onClick={launch}>
          {thumbnailContent}
        </CardButton>
      ) : (
        <CardLink
          {...navigation}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${label} (new tab)`}
        >
          {thumbnailContent}
        </CardLink>
      )}
      <div className={classes.copy()}>
        <div className={classes.title()}>
          <Text as="h3" size="cardTitle">
            {title}
          </Text>
        </div>
        {failed && <p role="alert">Could not open the YouTube app. Try again.</p>}
        <div className={classes.subtitle()}>
          <Text as="p" size="cardSubtitle" tone="muted">
            {video.name}
          </Text>
        </div>
      </div>
    </div>
  );
}
