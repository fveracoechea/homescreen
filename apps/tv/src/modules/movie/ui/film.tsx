import { useLocation } from "preact-iso";
import { useLayoutEffect, useRef } from "preact/hooks";
import type { Ref } from "preact";
import { tv } from "tailwind-variants";
import { ButtonLink, Button } from "../../../components/button";
import { DetailIntro } from "../../../components/detail-intro";
import { Icon } from "../../../components/icon";
import { Inline, Page, Stack } from "../../../components/layout";
import { Section } from "../../../components/section";
import { Text } from "../../../components/typography";
import { routeHref } from "../../../lib/file-location";
import { WatchGuide } from "../../watch-guide/main";
import { Trailers } from "../../trailers/main";
import { offline } from "../offline";
import { Navigation } from "../../navigation/main";
import { Cast } from "../../cast/main";
import { MediaCatalog, type LiveFilmDetails } from "../../media-catalog/main";

const styles = tv({
  slots: {
    body: "pb-14",
    metadata: "grid gap-x-10 gap-y-5 sm:grid-cols-2",
    unavailable: "py-16",
  },
});
const classes = styles();
interface FilmProps {
  id?: string;
}

export function Film(props: FilmProps) {
  const { id } = props;
  const { query } = useLocation();
  return MediaCatalog.enabled() ? (
    <LiveFilm {...props} />
  ) : (
    <FilmContent details={offline.find({ id, region: query.region })} source="snapshot" />
  );
}

function LiveFilm(props: FilmProps) {
  const { id } = props;
  const { query } = useLocation();
  const result = MediaCatalog.useFilm({ id, region: query.region });
  const country = useRef<HTMLDivElement>(null);
  const focusRegion = useRef<string | null>(null);
  useLayoutEffect(
    function restoreCountryAfterRegionalRead() {
      if (result.data?.region !== focusRegion.current || result.isPending) return;
      if (document.activeElement === document.body)
        country.current
          ?.querySelector<HTMLElement>(`[data-nav-id="watch-region-${focusRegion.current}"]`)
          ?.focus({ preventScroll: true });
      focusRegion.current = null;
    },
    [result.data?.region, result.isPending],
  );
  if (result.isPending)
    return (
      <Page>
        <output>Loading live movie details…</output>
      </Page>
    );
  if (result.isError)
    return (
      <Page>
        <Stack>
          <p role="alert">Live movie details are unavailable.</p>
          <Button
            data-nav-id="retry-movie-details"
            data-nav-row="detail-recovery"
            data-nav-fallback="content"
            onClick={() => {
              result.refetch().catch(() => {});
            }}
          >
            Retry movie details
          </Button>
          <ButtonLink
            href={routeHref("/")}
            data-nav-id="back-to-films"
            data-nav-row="detail-recovery"
          >
            Back to films
          </ButtonLink>
        </Stack>
      </Page>
    );
  const liveRegion = result.data && WatchGuide.region({ code: result.data.region });
  const details =
    result.data && liveRegion
      ? { film: result.data.film, region: liveRegion, availability: result.data.availability }
      : undefined;
  return (
    <FilmContent
      details={details}
      source="live"
      countryRef={country}
      onRegionChange={(value) => {
        if (country.current?.contains(document.activeElement)) focusRegion.current = value;
      }}
    />
  );
}

interface FilmContentProps {
  details:
    | ReturnType<typeof offline.find>
    | {
        film: LiveFilmDetails["film"];
        region: { code: string; name: string };
        availability: LiveFilmDetails["availability"];
      };
  source: "live" | "snapshot";
  countryRef?: Ref<HTMLDivElement>;
  onRegionChange?: (value: string) => void;
}

function score(film: Pick<LiveFilmDetails["film"], "rating" | "votes">) {
  return film.rating !== null && film.votes !== null && film.votes > 0
    ? `${film.rating.toFixed(1)}/10 on TMDB (${film.votes} votes)`
    : "No user score yet";
}

function FilmContent(props: FilmContentProps) {
  const { details, source, countryRef, onRegionChange } = props;
  const { query, route } = useLocation();
  const live = source === "live";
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
          {score(film)}
        </Text>
        {film.tagline && (
          <Text as="p" tone="muted">
            {film.tagline}
          </Text>
        )}
        <Text as="p">{film.overview || "No overview available."}</Text>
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
              <div ref={countryRef ?? null}>
                <WatchGuide.UI.Country
                  value={region.code}
                  onChange={(value) => {
                    onRegionChange?.(value);
                    route(
                      Navigation.links.detail({
                        path: `/movies/${film.id}`,
                        region: value,
                        returnTo: query.returnTo,
                      }),
                      true,
                    );
                  }}
                />
              </div>
              <WatchGuide.UI.Options
                availability={availability}
                source={live ? "live" : "snapshot"}
              />
            </Stack>
          </Section>
          <Cast.UI.Rail members={film.cast} />
          <Trailers.UI.Videos title={film.title} artwork={film.artwork} videos={film.trailers} />
          <Text as="p" size="caption" tone="muted">
            {live
              ? "Live film metadata and portraits from TMDB."
              : `Film metadata and portraits from TMDB. Snapshot ${offline.retrieved}.`}
          </Text>
        </Stack>
      </Page>
    </>
  );
}
