import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { PrototypeSwitcher } from "../../../components/prototype-switcher";
import { useClock } from "../../../modules/welcome/main";
import { queryOptions } from "../../../modules/weather/main";
import { forecast, sampleReading } from "./model";
import { Sky } from "./sky";
import { Brief } from "./brief";
import { Atlas } from "./atlas";
import { Dial } from "./dial";
import { Cinema } from "./cinema";
import { Horizon } from "./horizon";

const designs = {
  A: { View: Sky, name: "Sky", previous: "F", next: "B" },
  B: { View: Brief, name: "Brief", previous: "A", next: "C" },
  C: { View: Atlas, name: "Atlas", previous: "B", next: "D" },
  D: { View: Dial, name: "Dial", previous: "C", next: "E" },
  E: { View: Cinema, name: "Cinema", previous: "D", next: "F" },
  F: { View: Horizon, name: "Horizon", previous: "E", next: "A" },
} as const;

type Variant = keyof typeof designs;
interface HomeProps {
  variant: Variant;
  onChange: (variant: Variant) => void;
  children: ReactNode;
}

export function PrototypeHome(props: HomeProps) {
  const { variant, onChange, children } = props;
  const { View, name, previous, next } = designs[variant];
  const { timestamp, digits, period, date } = useClock();
  const { data } = useQuery(queryOptions.forecast());
  const [sample, setSample] = useState(false);
  const live = data && !sample;
  const weather = forecast(live ? data : sampleReading(timestamp), timestamp);
  function show(key: Variant) {
    window.scrollTo(0, 0);
    onChange(key);
  }

  return (
    <>
      <h1 className="sr-only">Home</h1>
      <View clock={digits} period={period} date={date} {...weather}>
        {children}
      </View>
      <PrototypeSwitcher
        label={`${variant} · ${name}`}
        previous={() => show(previous)}
        next={() => show(next)}
      >
        <button
          type="button"
          disabled={!data}
          onClick={() => setSample(!sample)}
          className="rounded-full bg-white/15 px-3 py-2 text-xs enabled:hover:bg-white/25"
          title={live ? "Show a sample forecast with rain" : "Use the local forecast"}
        >
          {live ? "Live" : "Sample"}
        </button>
      </PrototypeSwitcher>
    </>
  );
}
