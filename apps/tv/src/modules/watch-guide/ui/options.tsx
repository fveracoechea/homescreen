import { MonitorPlayIcon } from "lucide-react";
import { tv } from "tailwind-variants";
import { Stack } from "../../../components/layout/layout";
import { LogoTile, logoTileImage } from "../../../components/logo-tile/logo-tile";
import { Section } from "../../../components/section/section";
import { Text } from "../../../components/typography/typography";
import type { WatchAvailability } from "../schemas";
import { logo } from "./logo";

const styles = tv({
  slots: {
    groups: "flex flex-wrap items-start gap-x-8 gap-y-6",
    providers: "flex list-none flex-wrap gap-4",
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
  return (
    <Section title="Where to watch" headingId="watch-heading" className="w-max max-w-full">
      <ProviderGroups availability={props.availability} />
    </Section>
  );
}

function ProviderGroups(props: WatchOptionsProps) {
  const { availability } = props;
  const listed = categories.filter(({ key }) => availability?.[key]?.length);
  if (listed.length === 0)
    return (
      <Text as="p" size="caption" tone="muted">
        No watch options listed for this region.
      </Text>
    );
  return (
    <div className={classes.groups()}>
      {listed.map(({ key, label }) => (
        <Stack key={key} space="tight">
          <Text as="h3" size="label" tone="muted" id={`watch-${key}`}>
            {label}
          </Text>
          <ul className={classes.providers()} aria-labelledby={`watch-${key}`}>
            {availability?.[key]?.map((provider) => {
              const src = logo(provider.logo);
              return (
                <LogoTile
                  as="li"
                  size="small"
                  key={provider.id}
                  aria-label={provider.name}
                  title={provider.name}
                >
                  <MonitorPlayIcon className="size-12" aria-hidden="true" />
                  {src && (
                    <img
                      className={logoTileImage()}
                      src={src}
                      alt=""
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.hidden = true;
                      }}
                    />
                  )}
                </LogoTile>
              );
            })}
          </ul>
        </Stack>
      ))}
    </div>
  );
}
