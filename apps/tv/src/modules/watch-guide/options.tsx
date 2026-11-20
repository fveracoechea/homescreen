import { tv } from "tailwind-variants";
import { ButtonLink } from "../../components/button";
import { Icon } from "../../components/icon";
import { Stack } from "../../components/layout";
import { Text } from "../../components/typography";
import snapshot from "./snapshot.json";
import type { WatchAvailability } from "./main";
import { logo } from "./logo";
import { formatDate } from "../../lib/format";

const styles = tv({
  slots: {
    groups: "grid gap-8 lg:grid-cols-3",
    providers: "flex list-none flex-wrap gap-x-6 gap-y-4",
    provider: "flex max-w-[18rem] items-center gap-3",
    logo: "h-10 w-10 shrink-0 rounded-[var(--radius-control)] object-cover",
  },
});
const classes = styles();
const categories = [
  { key: "flatrate", label: "Subscription" },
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
        <Text as="p">No listed options for this region.</Text>
      ) : (
        <div class={classes.groups()}>
          {listed.map(({ key, label }) => (
            <Stack space="tight" key={key}>
              <Text as="h3" size="body" id={`watch-${key}`}>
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
                    <Text as="span" size="caption">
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

export function Attribution(props: WatchOptionsProps) {
  const { availability } = props;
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
        Availability by JustWatch via TMDB. Snapshot {formatDate(snapshot.retrieved)}, not live.
        Listings can change. A subscription or separate payment may be required.
      </Text>
    </Stack>
  );
}
