import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { Section } from "../../../components/section/section";
import { VideoCard } from "./video-card";

interface VideosProps {
  title: string;
  artwork: string | null;
  videos: readonly { key: string; name: string }[];
}

export function Videos(props: VideosProps) {
  const { title, artwork, videos } = props;
  if (videos.length === 0) return null;
  const cards = videos.map((video) => (
    <VideoCard
      key={video.key}
      title={title}
      artwork={artwork}
      video={video}
      navId={`video-${video.key}`}
      row="videos"
    />
  ));
  return (
    <Section
      title="Videos"
      headingId="videos-heading"
      className="max-w-full [--rail-fixed-card-width:26rem] [--rail-fixed-gap:1.25rem]"
      style={{
        width: `calc(${cards.length} * var(--rail-fixed-card-width) + ${cards.length - 1} * var(--rail-fixed-gap))`,
      }}
    >
      {cards.length <= 2 ? (
        <ol
          aria-label="Official trailers"
          className="flex list-none flex-wrap gap-[var(--rail-fixed-gap)] py-6"
        >
          {cards.map((card) => (
            <li key={card.key} className="w-full max-w-[var(--rail-fixed-card-width)]">
              {card}
            </li>
          ))}
        </ol>
      ) : (
        <Carousel
          id="official-trailers"
          aria-label="Official trailers"
          navigationRow="videos"
          size="trailers"
        >
          {cards.map((card) => (
            <CarouselItem key={card.key}>{card}</CarouselItem>
          ))}
        </Carousel>
      )}
    </Section>
  );
}
