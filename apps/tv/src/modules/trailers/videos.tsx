import { tv } from "tailwind-variants";
import { Carousel, CarouselItem } from "../../components/carousel";
import { Section } from "../../components/section";
import { Stack } from "../../components/layout";
import { Text } from "../../components/typography";
import { VideoLink } from "./video-link";

const item = tv({ base: "w-[clamp(260px,30vw,500px)]" });
interface VideosProps {
  videos: readonly { key: string; name: string }[];
}

export function Videos(props: VideosProps) {
  const { videos } = props;
  return (
    <Section title="Videos" headingId="videos-heading">
      <Stack>
        {videos.length === 0 ? (
          <Text as="p">No official YouTube trailers in this snapshot.</Text>
        ) : (
          <Carousel aria-label="Official trailers">
            {videos.map((video) => (
              <CarouselItem key={video.key} class={item()}>
                <Stack space="tight">
                  <Text as="h3" size="body">
                    {video.name}
                  </Text>
                  <VideoLink video={video} navId={`video-${video.key}`} row="videos" />
                </Stack>
              </CarouselItem>
            ))}
          </Carousel>
        )}
        <Text as="p" size="caption" tone="muted">
          YouTube links open in a new tab. Native TV app handoff is not connected.
        </Text>
      </Stack>
    </Section>
  );
}
