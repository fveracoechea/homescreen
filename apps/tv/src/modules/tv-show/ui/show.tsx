import { tv } from "tailwind-variants";
import { Match } from "effect";
import { useQuery } from "@tanstack/react-query";
import { useDeferredValue, useTransition } from "react";
import { NetworkFailure } from "../../../components/network-failure/network-failure";
import { DetailIntro, DetailIntroLoading } from "../../../components/detail-intro/detail-intro";
import type { DetailPreview } from "../../../lib/detail-preview";
import { DetailFacts } from "../../../components/detail-intro/detail-facts";
import { CarouselSkeleton } from "../../../components/carousel/carousel";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { Inline, Page, Stack } from "../../../components/layout/layout";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import { WatchGuide } from "../../watch-guide/main";
import { Trailers } from "../../trailers/main";
import { Cast } from "../../cast/main";
import { queryOptions, type LiveShowDetails } from "../query-options/main";
import { formatLanguage, formatReleaseDate } from "../../../lib/format";
import { Seasons } from "./seasons";

const styles = tv({
  slots: {
    body: "pb-14",
    metadata: "grid grid-cols-2 gap-x-10 gap-y-5 [&_dt]:font-semibold",
  },
});
const classes = styles();
interface ShowProps {
  id?: string | undefined;
  preview?: DetailPreview | undefined;
}

export function Show(props: ShowProps) {
  const { id, preview } = props;
  const result = useQuery(queryOptions.detail({ id }));
  const [retrying, startRetry] = useTransition();
  const deferred = useDeferredValue(preview ? result.data : undefined);
  const details = preview && !result.errorUpdatedAt ? deferred : result.data;
  const failureTitle = "Unable to load TV details";
  if (result.isError || (result.isPending && retrying))
    return (
      <Page>
        <NetworkFailure
          title={
            result.isError
              ? Match.value(result.error).pipe(
                  Match.tag(
                    "MediaApi.InvalidMediaId",
                    "MediaNotFound",
                    "MediaUnavailable",
                    () => failureTitle,
                  ),
                  Match.exhaustive,
                )
              : failureTitle
          }
          navId="retry-tv-details"
          pending={retrying}
          onRetry={() => {
            startRetry(async () => {
              await result.refetch({ cancelRefetch: false });
            });
          }}
        />
      </Page>
    );
  if (!details) return <ShowSkeleton preview={preview} />;
  return <ShowContent details={details} />;
}

function ShowSkeleton(props: Pick<ShowProps, "preview">) {
  const { preview } = props;
  return (
    <div aria-busy="true">
      <output className="sr-only" aria-label="Loading TV details" />
      <DetailIntroLoading label="TV series" preview={preview} />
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
          <Skeleton className="h-64 w-full" />
          <CarouselSkeleton label="cast" size="compact" />
        </Stack>
      </Page>
    </div>
  );
}

interface ShowContentProps {
  details: LiveShowDetails;
}

function seriesLength(show: Pick<LiveShowDetails["show"], "seasons" | "episodes">) {
  const parts: string[] = [];
  if (show.seasons !== null)
    parts.push(`${show.seasons} ${show.seasons === 1 ? "Season" : "Seasons"}`);
  if (show.episodes !== null)
    parts.push(`${show.episodes} total ${show.episodes === 1 ? "episode" : "episodes"}`);
  return parts.join(", ") || "Not listed";
}

function ShowContent(props: ShowContentProps) {
  const { details } = props;
  const { show, availability } = details;
  return (
    <>
      <DetailIntro
        title={show.title}
        titleId="show-title"
        label="TV series"
        subtitle={
          <DetailFacts
            label="TV show information"
            certification={show.certification}
            genres={show.genres}
          />
        }
        image={show.artwork}
        poster={show.poster}
      >
        <Text as="p" size="caption" tone="muted">
          {show.rating !== null && show.votes !== null && show.votes > 0
            ? `${show.rating.toFixed(1)}/10 on TMDB (${show.votes} votes)`
            : "No user score yet"}
        </Text>
        {show.tagline && (
          <Text as="p" tone="muted">
            {show.tagline}
          </Text>
        )}
        <dl data-slot="tv-metadata" className={classes.metadata()}>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Creators
            </Text>
            <Text as="dd">{show.creators.join(", ") || "Not listed"}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              First aired
            </Text>
            <Text as="dd" data-slot="release-date">
              {formatReleaseDate(show.firstAirDate, show.status)}
            </Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Series length
            </Text>
            <Text as="dd">{seriesLength(show)}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Original language
            </Text>
            <Text as="dd">{formatLanguage(show.originalLanguage)}</Text>
          </div>
        </dl>
      </DetailIntro>
      <Page className={classes.body()}>
        <Stack space="section">
          <Inline className="items-start gap-[var(--space-section)]">
            <Trailers.UI.Videos title={show.title} artwork={show.artwork} videos={show.trailers} />
            <WatchGuide.UI.Options availability={availability} />
          </Inline>
          <Seasons seasons={show.seasonSummaries} />
          <Cast.UI.Rail members={show.cast} title="Series cast" />
          <ShowAbout show={show} />
        </Stack>
      </Page>
    </>
  );
}

function ShowAbout(props: Pick<LiveShowDetails, "show">) {
  const { show } = props;
  return (
    <Section title="About this series" headingId="about-heading">
      <Stack data-slot="detail-overview">
        <Text as="h3" size="caption" tone="muted" className="font-semibold">
          Synopsis
        </Text>
        <Text as="p" className="max-w-[75ch]">
          {show.overview || "No overview available."}
        </Text>
        <dl data-slot="tv-additional-details" className={classes.metadata()}>
          {show.originalTitle && (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Original title
              </Text>
              <Text as="dd">{show.originalTitle}</Text>
            </div>
          )}
          {show.productionCompanies?.length ? (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Production companies
              </Text>
              <Text as="dd">{show.productionCompanies.join(", ")}</Text>
            </div>
          ) : null}
          {show.productionCountries?.length ? (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Production countries
              </Text>
              <Text as="dd">{show.productionCountries.join(", ")}</Text>
            </div>
          ) : null}
          {show.networks?.length ? (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Networks
              </Text>
              <Text as="dd">{show.networks.join(", ")}</Text>
            </div>
          ) : null}
          {show.languages.length > 0 && (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Spoken languages
              </Text>
              <Text as="dd">{show.languages.join(", ")}</Text>
            </div>
          )}
          {show.runtimes.length > 0 && (
            <div>
              <Text as="dt" size="caption" tone="muted">
                Episode runtime
              </Text>
              <Text as="dd">{show.runtimes.join(" / ")} min</Text>
            </div>
          )}
        </dl>
      </Stack>
    </Section>
  );
}
