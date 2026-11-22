import { Button } from "../../components/button/button";
import { Inline } from "../../components/layout/layout";
import { tv } from "tailwind-variants";
import snapshot from "./snapshot.json";

interface CountryProps {
  value: string;
  onChange: (value: string) => void;
}
const label = tv({ base: "mb-3 text-[length:var(--type-caption)]" });

/** Visible choices keep directional TV navigation out of a native select's editing mode. */
export function Country(props: CountryProps) {
  const { value, onChange } = props;
  return (
    <fieldset>
      <legend class={label()}>Country</legend>
      <Inline>
        {snapshot.regions.map((region) => (
          <Button
            key={region.code}
            variant={region.code === value ? "primary" : "secondary"}
            aria-pressed={region.code === value}
            data-nav-id={`watch-region-${region.code}`}
            data-nav-row="watch-region"
            onClick={() => onChange(region.code)}
          >
            {region.name}
          </Button>
        ))}
      </Inline>
    </fieldset>
  );
}
