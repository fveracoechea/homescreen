import { useLocation } from "preact-iso";
import { tv } from "tailwind-variants";
import { Button, ButtonLink } from "../../../components/button/button";
import { DetailIntro, DetailIntroLoading } from "../../../components/detail-intro/detail-intro";
import { DetailFacts } from "../../../components/detail-intro/detail-facts";
import { CarouselSkeleton } from "../../../components/carousel/carousel";
import { Skeleton } from "../../../components/skeleton/skeleton";
import { Icon } from "../../../components/icon/icon";
import { Inline, Page, Stack } from "../../../components/layout/layout";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import { routeHref } from "../../../lib/file-location";
import { WatchGuide } from "../../watch-guide/main";
import { Trailers } from "../../trailers/main";
import { offline } from "../offline";
import { Navigation } from "../../navigation/main";
import { Cast } from "../../cast/main";
import { MediaCatalog, type LiveShowDetails } from "../../media-catalog/main";
import { formatDate, formatLanguage } from "../../../lib/format";
import { Seasons } from "./seasons";

const styles = tv({
  slots: {
    body: "pb-14",
    metadata: "grid gap-x-10 gap-y-5 sm:grid-cols-2 [&_dt]:font-semibold",
    watchRow: "grid items-start gap-10 lg:grid-cols-2 lg:gap-24",
    unavailable: "py-16",
  },
});
const classes = styles();
interface ShowProps {
  id?: string;
}

export function Show(props: ShowProps) {
  const { id } = props;
  return MediaCatalog.enabled() ? (
    <LiveShow {...props} />
  ) : (
    <ShowContent details={offline.find({ id, region: "US" })} source="snapshot" />
  );
}

function LiveShow(props: ShowProps) {
  const { id } = props;
  const result = MediaCatalog.useShow({
    id,
    region: "US",
  });
  if (result.isPending) return <ShowSkeleton />;
  if (result.isError)
    return (
      <Page>
        <Stack>
          <p role="alert">Live TV details are unavailable.</p>
          <Button
            data-nav-id="retry-tv-details"
            data-nav-row="detail-recovery"
            data-nav-fallback="content"
            onClick={() => {
              result.refetch().catch(() => {});
            }}
          >
            Retry TV details
          </Button>
        </Stack>
      </Page>
    );
  return (
    <div key={id} class="motion-safe:animate-[content-reveal_360ms_ease-out]">
      <ShowContent details={result.data} source="live" />
    </div>
  );
}

function ShowSkeleton() {
  return (
    <output class="block" aria-label="Loading TV details" aria-busy="true">
      <DetailIntroLoading />
      <Page class={classes.body()}>
        <Stack space="section">
          <div class={classes.watchRow()} aria-hidden="true">
            <Stack>
              <Skeleton class="h-7 w-48" />
              <Skeleton class="aspect-video w-full" />
            </Stack>
            <Stack>
              <Skeleton class="h-7 w-48" />
              <Skeleton class="h-72 w-full" />
            </Stack>
          </div>
          <Skeleton class="h-7 w-32" />
          <Skeleton class="h-64 w-full" />
          <CarouselSkeleton label="cast" size="compact" />
        </Stack>
      </Page>
    </output>
  );
}

interface ShowContentProps {
  details:
    | ReturnType<typeof offline.find>
    | {
        show: LiveShowDetails["show"];
        region: LiveShowDetails["region"];
        availability: LiveShowDetails["availability"];
      };
  source: "live" | "snapshot";
}

function estimatedRuntime(show: Pick<LiveShowDetails["show"], "runtimes" | "episodes">) {
  if (!show.runtimes.length || !show.episodes) return "Not listed";
  const averageRuntime =
    show.runtimes.reduce((total, runtime) => total + runtime, 0) / show.runtimes.length;
  const totalMinutes = Math.round(averageRuntime * show.episodes);
  return `${Math.floor(totalMinutes / 60)}h ${totalMinutes % 60}m`;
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
  const { details, source } = props;
  const { query } = useLocation();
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
              href={routeHref(Navigation.links.home({ returnTo: query.returnTo }))}
              data-nav-id="home-recovery"
              data-nav-row="detail-back"
              data-nav-fallback="content"
            >
              <Icon name="back" /> Go home
            </ButtonLink>
          </div>
        </Stack>
      </Page>
    );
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
        <Inline>
          <Text as="span" size="caption">
            {show.year}
          </Text>
          <Text as="span" size="caption">
            {show.status}
          </Text>
        </Inline>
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
        <Stack data-slot="detail-overview" space="tight">
          <Text as="h2" size="caption" tone="muted" class="font-semibold">
            Overview
          </Text>
          <Text as="p" class="max-w-none">
            {show.overview || "No overview available."}
          </Text>
        </Stack>
        <dl data-slot="tv-metadata" class={classes.metadata()}>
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
            <Text as="dd">{formatDate(show.firstAirDate)}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Series length
            </Text>
            <Text as="dd">{seriesLength(show)}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Total runtime (estimated)
            </Text>
            <Text as="dd">{estimatedRuntime(show)}</Text>
          </div>
          <div>
            <Text as="dt" size="caption" tone="muted">
              Original language
            </Text>
            <Text as="dd">{formatLanguage(show.originalLanguage)}</Text>
          </div>
        </dl>
      </DetailIntro>
      <Page class={classes.body()}>
        <Stack space="section">
          <div class={classes.watchRow()}>
            <Trailers.UI.Videos
              title={show.title}
              artwork={show.artwork}
              videos={show.trailers}
              source={source}
            />
            <Section title="Where to watch" headingId="watch-heading">
              <WatchGuide.UI.Options availability={availability} />
            </Section>
          </div>
          <Seasons seasons={show.seasonSummaries} />
          <Cast.UI.Rail members={show.cast} title="Series cast" />
          {source === "snapshot" && (
            <Text as="p" size="caption" tone="muted">
              Series metadata and aggregate cast credits from TMDB. Snapshot{" "}
              {formatDate(offline.retrieved)}.
            </Text>
          )}
        </Stack>
      </Page>
    </>
  );
}
