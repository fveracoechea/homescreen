import { MonitorPlayIcon } from "lucide-react";
import { tv } from "tailwind-variants";
import { EmptyState } from "../../../components/empty-state/empty-state";
import { Stack } from "../../../components/layout/layout";
import { Text } from "../../../components/typography/typography";
import type { WatchAvailability } from "../schemas";
import { logo } from "./logo";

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
        <EmptyState
          icon={<MonitorPlayIcon strokeWidth={1.5} />}
          title="No watch options listed"
          description="Streaming, rental, and purchase listings aren't available for this region."
        />
      ) : (
        <div className={classes.groups()}>
          {listed.map(({ key, label }) => (
            <Stack space="tight" key={key}>
              <Text as="h3" size="body" tone="muted" id={`watch-${key}`}>
                {label}
              </Text>
              <ul className={classes.providers()} aria-labelledby={`watch-${key}`}>
                {availability?.[key]?.map((provider) => (
                  <li className={classes.provider()} key={provider.id}>
                    {provider.logo && logo(provider.logo) && (
                      <img
                        className={classes.logo()}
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
