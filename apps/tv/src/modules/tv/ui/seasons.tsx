/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- Informational season cards need TV remote focus, not button semantics. */
import { tv } from "tailwind-variants";
import { HashIcon } from "lucide-react";
import { Carousel, CarouselItem } from "../../../components/carousel/carousel";
import { MediaImage } from "../../../components/media-image/media-image";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import type { LiveShowDetails } from "../../media-catalog/main";

const styles = tv({
  slots: {
    badge: [
      "ml-3 inline-flex rounded-full px-3 py-1 align-middle",
      "bg-[var(--color-panel)] text-[length:var(--type-caption)]",
      "font-medium text-[var(--color-text)]",
    ],
    card: [
      "grid h-full grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-5",
      "scroll-m-0 scroll-mb-16 rounded-[var(--radius-card)]",
      "bg-[var(--color-panel)] p-4 sm:gap-6",
    ],
    poster: [
      "relative flex aspect-[2/3] items-center justify-center self-start",
      "overflow-hidden rounded-[var(--radius-card)] bg-[var(--color-ink)]",
    ],
    image: "absolute inset-0 h-full w-full object-cover",
    copy: ["flex min-h-0 min-w-0 flex-col gap-3 break-words", "overflow-hidden [contain:size]"],
    heading: "shrink-0 space-y-1",
    number: "inline-flex items-center gap-0.5 align-bottom",
    description: [
      "min-h-0 line-clamp-3 text-ellipsis",
      "text-[length:calc(var(--type-caption)*0.9)]",
    ],
  },
});
const classes = styles();

interface SeasonsProps {
  seasons: LiveShowDetails["show"]["seasonSummaries"];
}

function seasonDate(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return new Intl.DateTimeFormat(undefined, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function episodeLabel(count: number) {
  if (count === 0) return "No episodes yet";
  return `${count} ${count === 1 ? "episode" : "episodes"}`;
}

export function Seasons(props: SeasonsProps) {
  const { seasons } = props;
  if (seasons.length === 0) return null;
  const seasonCount = seasons.filter((season) => season.number > 0).length;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Section
      title={
        <>
          Seasons <span className={classes.badge()}>{seasonCount}</span>
        </>
      }
      headingId="seasons-heading"
    >
      <Carousel size="seasons" aria-labelledby="seasons-heading" navigationRow="seasons">
        {seasons.map((season) => {
          const date = seasonDate(season.airDate);
          const unreleased = date !== null && season.airDate !== null && season.airDate > today;
          return (
            <CarouselItem key={season.id}>
              <article
                className={classes.card()}
                tabIndex={0}
                aria-labelledby={`season-title-${season.id}`}
                data-nav-id={`season-${season.id}`}
                data-nav-row="seasons"
              >
                <div className={classes.poster()}>
                  <Text as="span" size="caption" tone="muted">
                    No poster
                  </Text>
                  {season.poster && (
                    <MediaImage
                      className={classes.image()}
                      src={season.poster}
                      kind="poster"
                      sizes="(min-width: 1024px) 10vw, 30vw"
                      alt=""
                      onError={(event) => {
                        event.currentTarget.hidden = true;
                      }}
                    />
                  )}
                </div>
                <div className={classes.copy()}>
                  <div className={classes.heading()}>
                    <Text as="h3" size="cardTitle" id={`season-title-${season.id}`}>
                      {season.number > 0 ? (
                        <span className={classes.number()}>
                          <HashIcon
                            className="size-4 shrink-0"
                            strokeWidth={1.7}
                            aria-hidden="true"
                            focusable="false"
                          />
                          <span className="sr-only">Season </span>
                          {season.number}
                        </span>
                      ) : (
                        season.title
                      )}
                      {date && (
                        <>
                          {" "}
                          <time dateTime={season.airDate ?? undefined}>{date}</time>
                        </>
                      )}
                    </Text>
                    {unreleased ? (
                      <Text as="p" size="cardTitle" tone="muted">
                        Not released
                      </Text>
                    ) : (
                      season.episodes !== null && (
                        <Text as="p" size="cardTitle" tone="muted">
                          {episodeLabel(season.episodes)}
                        </Text>
                      )
                    )}
                  </div>
                  <Text
                    as="p"
                    size="caption"
                    tone={season.overview ? "default" : "muted"}
                    className={classes.description()}
                  >
                    {season.overview || "No description available."}
                  </Text>
                </div>
              </article>
            </CarouselItem>
          );
        })}
      </Carousel>
    </Section>
  );
}
