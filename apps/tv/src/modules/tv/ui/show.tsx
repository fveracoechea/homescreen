import { useLocation } from "preact-iso";
import { tv } from "tailwind-variants";
import { ButtonLink } from "../../../components/button";
import { Carousel, CarouselItem } from "../../../components/carousel";
import { DetailIntro } from "../../../components/detail-intro";
import { Icon } from "../../../components/icon";
import { Inline, Page, Stack } from "../../../components/layout";
import { PortraitCard } from "../../../components/portrait-card";
import { Section } from "../../../components/section";
import { Text } from "../../../components/typography";
import { routeHref } from "../../../lib/file-location";
import { WatchGuide } from "../../watch-guide/main";
import { Trailers } from "../../trailers/main";
import { offline } from "../offline";
import { Navigation } from "../../navigation/main";

const styles = tv({
  slots: {
    body: "pb-14",
    metadata: "grid gap-x-10 gap-y-5 sm:grid-cols-2",
    person: "w-[clamp(150px,12vw,220px)]",
    unavailable: "py-16",
  },
});
const classes = styles();
interface ShowProps {
  id?: string;
}

export function Show(props: ShowProps) {
  const { id } = props;
  const { query, route } = useLocation();
  const details = offline.find({ id, region: query.region });
  if (!details)
    return (
      <Page class={classes.unavailable()}>
        <Stack>
          <Text as="h1" size="title">
            TV show not found
          </Text>
          <Text as="p">This show or region is not in the offline selection.</Text>
          <div>
            <ButtonLink
              href={routeHref("/")}
              data-nav-id="back-to-films"
              data-nav-row="detail-back"
              data-nav-fallback="content"
            >
              <Icon name="back" /> Back to films
            </ButtonLink>
          </div>
        </Stack>
      </Page>
    );
  const { show, region, availability } = details;
  return (
    <>
      <DetailIntro
        title={show.title}
        titleId="show-title"
        image={show.artwork}
        poster={show.poster}
        backHref={routeHref(Navigation.links.home({ returnTo: query.returnTo }))}
      >
        <Inline>
          <Text as="span" size="caption">
            TV series / {show.year}
          </Text>
          <Text as="span" size="caption">
            {show.seasons} seasons / {show.episodes} episodes
          </Text>
          <Text as="span" size="caption">
            {show.status}
          </Text>
        </Inline>
        <Text as="p" size="caption" tone="muted">
          {show.votes > 0
            ? `${show.rating.toFixed(1)}/10 on TMDB (${show.votes} votes)`
            : "No user score yet"}
        </Text>
        {show.tagline && (
          <Text as="p" tone="muted">
            {show.tagline}
          </Text>
        )}
        <Text as="p">{show.overview || "No overview in this snapshot."}</Text>
        <dl class={classes.metadata()}>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Creators
            </Text>
            <Text as="dd">{show.creators.join(", ") || "Not listed"}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Genres
            </Text>
            <Text as="dd">{show.genres.join(", ") || "Not listed"}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              First aired
            </Text>
            <Text as="dd">{show.firstAirDate || "Not listed"}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Networks (not availability)
            </Text>
            <Text as="dd">{show.networks.join(", ") || "Not listed"}</Text>
          </div>
        </dl>
      </DetailIntro>
      <Page class={classes.body()}>
        <Stack space="section">
          <Section title="Where to watch" headingId="watch-heading">
            <Stack>
              <WatchGuide.UI.Country
                value={region.code}
                onChange={(value) =>
                  route(
                    Navigation.links.detail({
                      path: `/tv/${show.id}`,
                      region: value,
                      returnTo: query.returnTo,
                    }),
                    true,
                  )
                }
              />
              <WatchGuide.UI.Options availability={availability} />
            </Stack>
          </Section>
          <Section title="Series cast" headingId="cast-heading">
            <Carousel aria-labelledby="cast-heading">
              {show.cast.map((person) => (
                <CarouselItem key={person.id} class={classes.person()}>
                  <PortraitCard
                    name={person.name}
                    description={person.character || "Role not listed"}
                    image={person.portrait}
                    data-nav-id={`cast-${person.id}`}
                    data-nav-row="cast"
                  />
                </CarouselItem>
              ))}
            </Carousel>
          </Section>
          <Trailers.UI.Videos videos={show.trailers} />
          <Text as="p" size="caption" tone="muted">
            Series metadata and aggregate cast credits from TMDB. Snapshot {offline.retrieved}.
          </Text>
        </Stack>
      </Page>
    </>
  );
}
