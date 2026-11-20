import { ClapperboardIcon } from "lucide-preact";
import { Carousel, CarouselItem } from "../../components/carousel";
import { EmptyState } from "../../components/empty-state";
import { Section } from "../../components/section";
import { Stack } from "../../components/layout";
import { VideoCard } from "./video-card";

interface VideosProps {
  title: string;
  artwork: string | null;
  videos: readonly { key: string; name: string }[];
  source?: "live" | "snapshot";
}

export function Videos(props: VideosProps) {
  const { title, artwork, videos, source = "snapshot" } = props;
  return (
    <Section title="Videos" headingId="videos-heading">
      <Stack>
        {videos.length === 0 ? (
          <EmptyState
            icon={<ClapperboardIcon strokeWidth={1.5} />}
            title="No videos yet"
            description="No official YouTube trailers available."
          />
        ) : (
          <Carousel id="official-trailers" aria-label="Official trailers" size="pair">
            {videos.map((video) => (
              <CarouselItem key={video.key}>
                <VideoCard
                  title={title}
                  artwork={artwork}
                  video={video}
                  navId={`video-${video.key}`}
                  row="videos"
                  source={source}
                />
              </CarouselItem>
            ))}
          </Carousel>
        )}
      </Stack>
    </Section>
  );
}
