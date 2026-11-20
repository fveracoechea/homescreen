import { Carousel, CarouselItem } from "../../components/carousel";
import { Section } from "../../components/section";
import { Stack } from "../../components/layout";
import { Text } from "../../components/typography";
import { VideoCard } from "./video-card";

interface VideosProps {
  title: string;
  artwork: string | null;
  videos: readonly { key: string; name: string }[];
}

export function Videos(props: VideosProps) {
  const { title, artwork, videos } = props;
  return (
    <Section title="Videos" headingId="videos-heading">
      <Stack>
        {videos.length === 0 ? (
          <Text as="p">No official YouTube trailers available.</Text>
        ) : (
          <Carousel aria-label="Official trailers">
            {videos.map((video) => (
              <CarouselItem key={video.key}>
                <VideoCard
                  title={title}
                  artwork={artwork}
                  video={video}
                  navId={`video-${video.key}`}
                  row="videos"
                />
              </CarouselItem>
            ))}
          </Carousel>
        )}
      </Stack>
    </Section>
  );
}
