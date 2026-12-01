import { useWeather } from "../weather-query";
import { HourlyForecast } from "./hourly";

interface ForecastProps {
  now: number;
}

export function Forecast(props: ForecastProps) {
  const { now } = props;
  const query = useWeather();
  if (!query.data) return null;
  return (
    <div data-slot="weather-forecast" className="mt-8 sm:mt-12">
      <HourlyForecast reading={query.data} now={now} />
    </div>
  );
}
