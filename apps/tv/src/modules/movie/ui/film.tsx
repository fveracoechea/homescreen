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
interface FilmProps {
  id?: string;
}

export function Film(props: FilmProps) {
  const { id } = props;
  const { query, route } = useLocation();
  const details = offline.find({ id, region: query.region });
  if (!details)
    return (
      <Page class={classes.unavailable()}>
        <Stack>
          <Text as="h1" size="title">
            Film not found
          </Text>
          <Text as="p">This film or region is not in the offline selection.</Text>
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
  const { film, region, availability } = details;
  return (
    <>
      <DetailIntro
        title={film.title}
        titleId="film-title"
        image={film.artwork}
        poster={film.poster}
        backHref={routeHref(Navigation.links.home({ returnTo: query.returnTo }))}
      >
        <Inline>
          <Text as="span" size="caption">
            Movie / {film.year}
          </Text>
          {film.runtime > 0 && (
            <Inline>
              <Icon name="clock" />
              <Text as="span" size="caption">
                {film.runtime} min
              </Text>
            </Inline>
          )}
          <Text as="span" size="caption">
            {film.status}
          </Text>
        </Inline>
        <Text as="p" size="caption" tone="muted">
          {film.votes > 0
            ? `${film.rating.toFixed(1)}/10 on TMDB (${film.votes} votes)`
            : "No user score yet"}
        </Text>
        {film.tagline && (
          <Text as="p" tone="muted">
            {film.tagline}
          </Text>
        )}
        <Text as="p">{film.overview || "No overview in this snapshot."}</Text>
        <dl class={classes.metadata()}>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Director
            </Text>
            <Text as="dd">{film.directors.join(", ") || "Not listed"}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Genres
            </Text>
            <Text as="dd">{film.genres.join(", ") || "Not listed"}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Release date (TMDB)
            </Text>
            <Text as="dd">{film.releaseDate || "Not listed"}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Languages
            </Text>
            <Text as="dd">{film.languages.join(", ") || "Not listed"}</Text>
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
                      path: `/movies/${film.id}`,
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
          <Section title="Cast" headingId="cast-heading">
            <Carousel aria-labelledby="cast-heading">
              {film.cast.map((person) => (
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
          <Trailers.UI.Videos videos={film.trailers} />
          <Text as="p" size="caption" tone="muted">
            Film metadata and portraits from TMDB. Snapshot {offline.retrieved}.
          </Text>
        </Stack>
      </Page>
    </>
  );
}
