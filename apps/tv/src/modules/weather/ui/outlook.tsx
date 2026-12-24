import { useQuery } from "@tanstack/react-query";
import { queryOptions } from "../query-options/main";
import { HourlyForecast } from "./hourly";

interface ForecastProps {
  now: number;
}

export function Forecast(props: ForecastProps) {
  const { now } = props;
  const query = useQuery(queryOptions.forecast());
  if (!query.data) return null;
  return (
    <div data-slot="weather-forecast" className="mt-8 sm:mt-12">
      <HourlyForecast reading={query.data} now={now} />
    </div>
  );
}
