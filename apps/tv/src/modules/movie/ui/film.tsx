import { tv } from "tailwind-variants";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useTransition } from "react";
import { NetworkFailure } from "../../../components/network-failure/network-failure";
import { DetailIntro, DetailIntroLoading } from "../../../components/detail-intro/detail-intro";
import type { DetailPreview } from "../../../lib/detail-preview";
import { DetailFacts } from "../../../components/detail-intro/detail-facts";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { CarouselSkeleton } from "../../../components/carousel/carousel";
import { Inline, Page, Stack } from "../../../components/layout/layout";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import { WatchGuide } from "../../watch-guide/main";
import { Trailers } from "../../trailers/main";
import { Cast } from "../../cast/main";
import { MovieRead, queryOptions, type LiveFilmDetails } from "../query-options/main";
import { formatLanguage, formatReleaseDate, formatUsd } from "../../../lib/format";

const styles = tv({
  slots: {
    body: "pb-14",
    metadata: "grid grid-cols-2 gap-x-10 gap-y-5 [&_dt]:font-semibold",
  },
});
const classes = styles();
interface FilmProps {
  id?: string | undefined;
  preview?: DetailPreview | undefined;
}

export function Film(props: FilmProps) {
  const { id, preview } = props;
  const result = useQuery(queryOptions.detail({ id }));
  const [retrying, startRetry] = useTransition();
  const deferred = useDeferredValue(preview ? result.data : undefined);
  const data = preview && !result.errorUpdatedAt ? deferred : result.data;
  if (result.isError || (result.isPending && retrying))
    return (
      <Page>
        <NetworkFailure
          title="Unable to load movie details"
          navId="retry-movie-details"
          pending={retrying}
          onRetry={() => {
            startRetry(async () => {
              await result.refetch({ cancelRefetch: false });
            });
          }}
        />
      </Page>
    );
  if (!data) return <FilmSkeleton preview={preview} />;
  return MovieRead.match(data, {
    Found: ({ details }) => <FilmContent details={details} />,
    NotFound: () => <MovieLinkNotice title="Movie not found" />,
    InvalidLink: () => <MovieLinkNotice title="Invalid movie link" />,
  });
}

interface MovieLinkNoticeProps {
  title: string;
}

function MovieLinkNotice(props: MovieLinkNoticeProps) {
  const { title } = props;
  return (
    <Page className="py-24">
      <Text as="h1" size="title">
        {title}
      </Text>
    </Page>
  );
}

function FilmSkeleton(props: Pick<FilmProps, "preview">) {
  const { preview } = props;
  return (
    <div aria-busy="true">
      <output className="sr-only" aria-label="Loading movie details" />
      <DetailIntroLoading label="Movie" preview={preview} />
      <Page className={classes.body()}>
        <Stack space="section">
          <Stack>
            <Skeleton className="h-7 w-32" />
            <CarouselSkeleton label="videos" size="wide" />
          </Stack>
          <Stack>
            <Skeleton className="h-7 w-48" />
            <Skeleton className="h-16 w-72" />
          </Stack>
          <Skeleton className="h-7 w-32" />
          <CarouselSkeleton label="cast" size="compact" />
        </Stack>
      </Page>
    </div>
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
          <Inline className="items-start gap-[var(--space-section)]">
            <Trailers.UI.Videos title={film.title} artwork={film.artwork} videos={film.trailers} />
            <WatchGuide.UI.Options availability={availability} />
          </Inline>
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
