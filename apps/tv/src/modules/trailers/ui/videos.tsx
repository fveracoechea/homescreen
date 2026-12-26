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
  if (cards.length <= 2)
    return (
      <Section
        title="Videos"
        headingId="videos-heading"
        className={cards.length === 1 ? "w-1/4" : "w-1/2"}
      >
        <ol
          aria-label="Official trailers"
          className="grid list-none auto-cols-fr grid-flow-col gap-5 py-6"
        >
          {cards.map((card) => (
            <li key={card.key} className="min-w-0">
              {card}
            </li>
          ))}
        </ol>
      </Section>
    );

  return (
    <Section title="Videos" headingId="videos-heading" className="w-full">
      <Carousel id="official-trailers" aria-label="Official trailers" navigationRow="videos">
        {cards.map((card) => (
          <CarouselItem key={card.key}>{card}</CarouselItem>
        ))}
      </Carousel>
    </Section>
  );
}
