import { tv } from "tailwind-variants";
import { Match } from "effect";
import { useQuery } from "@tanstack/react-query";
import { NetworkFailure } from "../../../components/network-failure/network-failure";
import { DetailIntro, DetailIntroLoading } from "../../../components/detail-intro/detail-intro";
import { DetailFacts } from "../../../components/detail-intro/detail-facts";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { CarouselSkeleton } from "../../../components/carousel/carousel";
import { Page, Stack } from "../../../components/layout/layout";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import { WatchGuide } from "../../watch-guide/main";
import { Trailers } from "../../trailers/main";
import { Cast } from "../../cast/main";
import { queryOptions, type LiveFilmDetails } from "../query-options/main";
import { formatLanguage, formatReleaseDate, formatUsd } from "../../../lib/format";

const styles = tv({
  slots: {
    body: "pb-14",
    metadata: "grid gap-x-10 gap-y-5 sm:grid-cols-2 [&_dt]:font-semibold",
    watchRow: "grid items-start gap-10 lg:grid-cols-2 lg:gap-24",
  },
});
const classes = styles();
interface FilmProps {
  id?: string | undefined;
}

export function Film(props: FilmProps) {
  const { id } = props;
  const result = useQuery(queryOptions.detail({ id }));
  if (result.isPending) return <FilmSkeleton />;
  if (result.isError)
    return (
      <Page>
        <NetworkFailure
          title={Match.value(result.error).pipe(
            Match.tag(
              "MediaApi.InvalidMediaId",
              "MediaNotFound",
              "MediaUnavailable",
              () => "Unable to load movie details",
            ),
            Match.exhaustive,
          )}
          navId="retry-movie-details"
          onRetry={() => {
            result.refetch().catch(() => {});
          }}
        />
      </Page>
    );
  return (
    <div key={id} className="motion-safe:animate-[content-reveal_160ms_ease-out]">
      <FilmContent details={result.data} />
    </div>
  );
}

function FilmSkeleton() {
  return (
    <output className="block" aria-label="Loading movie details" aria-busy="true">
      <DetailIntroLoading />
      <Page className={classes.body()}>
        <Stack space="section">
          <div className={classes.watchRow()} aria-hidden="true">
            <Stack>
              <Skeleton className="h-7 w-48" />
              <Skeleton className="aspect-video w-full" />
            </Stack>
            <Stack>
              <Skeleton className="h-7 w-48" />
              <Skeleton className="h-72 w-full" />
            </Stack>
          </div>
          <Skeleton className="h-7 w-32" />
          <CarouselSkeleton label="cast" size="compact" />
        </Stack>
      </Page>
    </output>
  );
}

interface FilmContentProps {
  details: LiveFilmDetails;
}

function score(film: Pick<LiveFilmDetails["film"], "rating" | "votes">) {
  return film.rating !== null && film.votes !== null && film.votes > 0
    ? `${film.rating.toFixed(1)}/10 on TMDB (${film.votes} votes)`
    : "No user score yet";
}

function FilmContent(props: FilmContentProps) {
  const { details } = props;
  const { film, availability } = details;
  return (
    <>
      <DetailIntro
        title={film.title}
        titleId="film-title"
        label="Movie"
        subtitle={
          <DetailFacts
            label="Movie information"
            certification={film.certification}
            genres={film.genres}
            runtime={film.runtime}
          />
        }
        image={film.artwork}
        poster={film.poster}
      >
        <Text as="p" size="caption" tone="muted">
          {score(film)}
        </Text>
        {film.tagline && (
          <Text as="p" tone="muted">
            {film.tagline}
          </Text>
        )}
        <dl data-slot="movie-metadata" className={classes.metadata()}>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Director
            </Text>
            <Text as="dd">{film.directors.join(", ") || "Not listed"}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Release
            </Text>
            <Text as="dd" data-slot="release-date">
              {formatReleaseDate(film.releaseDate, film.status)}
            </Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Original language
            </Text>
            <Text as="dd">{formatLanguage(film.originalLanguage)}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Budget
            </Text>
            <Text as="dd">{formatUsd(film.budget)}</Text>
          </div>
        </dl>
      </DetailIntro>
      <Page className={classes.body()}>
        <Stack space="section">
          <div className={classes.watchRow()}>
            <Trailers.UI.Videos title={film.title} artwork={film.artwork} videos={film.trailers} />
            <Section title="Where to watch" headingId="watch-heading">
              <WatchGuide.UI.Options availability={availability} />
            </Section>
          </div>
          <Cast.UI.Rail members={film.cast} />
          <FilmAbout film={film} />
        </Stack>
      </Page>
    </>
  );
}

function FilmAbout(props: Pick<LiveFilmDetails, "film">) {
  const { film } = props;
  return (
    <Section title="About this movie" headingId="about-heading">
      <Stack data-slot="detail-overview">
        <Text as="h3" size="caption" tone="muted" className="font-semibold">
          Synopsis
        </Text>
        <Text as="p" className="max-w-[75ch]">
          {film.overview || "No overview available."}
        </Text>
        <dl data-slot="movie-additional-details" className={classes.metadata()}>
          {film.originalTitle && (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Original title
              </Text>
              <Text as="dd">{film.originalTitle}</Text>
            </div>
          )}
          {film.productionCompanies?.length ? (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Production companies
              </Text>
              <Text as="dd">{film.productionCompanies.join(", ")}</Text>
            </div>
          ) : null}
          {film.productionCountries?.length ? (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Production countries
              </Text>
              <Text as="dd">{film.productionCountries.join(", ")}</Text>
            </div>
          ) : null}
          {film.revenue ? (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Box office
              </Text>
              <Text as="dd">{formatUsd(film.revenue)}</Text>
            </div>
          ) : null}
          {film.languages.length > 0 && (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Spoken languages
              </Text>
              <Text as="dd">{film.languages.join(", ")}</Text>
            </div>
          )}
        </dl>
      </Stack>
    </Section>
  );
}
