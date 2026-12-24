import { ClapperboardIcon } from "lucide-react";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { EmptyState } from "../../../components/empty-state/empty-state";
import { Section } from "../../../components/section/section";
import { Stack } from "../../../components/layout/layout";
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
      <Stack className="lg:[--rail-inset:var(--space-stack)]">
        {videos.length === 0 ? (
          <EmptyState
            icon={<ClapperboardIcon strokeWidth={1.5} />}
            title="No videos yet"
            description="There are no trailers or clips listed for this title."
          />
        ) : (
          <Carousel
            id="official-trailers"
            aria-label="Official trailers"
            navigationRow="videos"
            size="pair"
          >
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
