import { MonitorPlayIcon } from "lucide-preact";
import { tv } from "tailwind-variants";
import { ButtonLink } from "../../components/button/button";
import { EmptyState } from "../../components/empty-state/empty-state";
import { Icon } from "../../components/icon/icon";
import { Stack } from "../../components/layout/layout";
import { Text } from "../../components/typography/typography";
import snapshot from "./snapshot.json";
import type { WatchAvailability } from "./main";
import { logo } from "./logo";
import { formatDate } from "../../lib/format";

const styles = tv({
  slots: {
    groups: "grid gap-6",
    providers: "grid list-none gap-x-6 gap-y-4 sm:grid-cols-3",
    provider: ["flex min-w-0 items-center gap-4", "[&>span]:min-w-0 [&>span]:break-words"],
    logo: "h-14 w-14 shrink-0 rounded-[var(--radius-card)] object-cover",
  },
});
const classes = styles();
const categories = [
  { key: "flatrate", label: "Streaming" },
  { key: "rent", label: "Rent" },
  { key: "buy", label: "Buy" },
  { key: "free", label: "Free" },
  { key: "ads", label: "Free with ads" },
] as const;

interface WatchOptionsProps {
  availability: WatchAvailability | null;
}

/** Provider names describe listings, never personal entitlement or playback actions. */
export function Options(props: WatchOptionsProps) {
  const { availability } = props;
  const listed = categories.filter(({ key }) => availability?.[key]?.length);
  return (
    <Stack>
      {listed.length === 0 ? (
        <EmptyState icon={<MonitorPlayIcon strokeWidth={1.5} />} title="No watch options yet" />
      ) : (
        <div class={classes.groups()}>
          {listed.map(({ key, label }) => (
            <Stack space="tight" key={key}>
              <Text as="h3" size="body" tone="muted" id={`watch-${key}`}>
                {label}
              </Text>
              <ul class={classes.providers()} aria-labelledby={`watch-${key}`}>
                {availability?.[key]?.map((provider) => (
                  <li class={classes.provider()} key={provider.id}>
                    {provider.logo && logo(provider.logo) && (
                      <img
                        class={classes.logo()}
                        src={logo(provider.logo)}
                        alt=""
                        loading="lazy"
                        onError={(event) => {
                          event.currentTarget.hidden = true;
                        }}
                      />
                    )}
                    <Text as="span" size="body">
                      {provider.name}
                    </Text>
                  </li>
                ))}
              </ul>
            </Stack>
          ))}
        </div>
      )}
    </Stack>
  );
}

interface AttributionProps extends WatchOptionsProps {
  source?: "live" | "snapshot";
}

export function Attribution(props: AttributionProps) {
  const { availability, source = "snapshot" } = props;
  return (
    <Stack>
      {availability?.link && (
        <div>
          <ButtonLink
            href={availability.link}
            target="_blank"
            rel="noopener noreferrer"
            variant="secondary"
            data-nav-id="watch-source"
            data-nav-row="watch-source"
          >
            Check options on TMDB <Icon name="external" />
            <span class="sr-only"> (opens a new tab)</span>
          </ButtonLink>
        </div>
      )}
      <Text as="p" size="caption" tone="muted">
        Availability by JustWatch via TMDB.{" "}
        {source === "snapshot" && `Snapshot ${formatDate(snapshot.retrieved)}, not live. `}
        Listings can change. A subscription or separate payment may be required.
      </Text>
    </Stack>
  );
}
