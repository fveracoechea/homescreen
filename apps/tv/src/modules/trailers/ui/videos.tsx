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
    <Section title="Videos" headingId="videos-heading">
      {cards.length === 1 ? (
        <div className="py-6">{cards}</div>
      ) : (
        <Carousel id="official-trailers" aria-label="Official trailers" navigationRow="videos">
          {cards.map((card) => (
            <CarouselItem key={card.key}>{card}</CarouselItem>
          ))}
        </Carousel>
      )}
    </Section>
  );
}
