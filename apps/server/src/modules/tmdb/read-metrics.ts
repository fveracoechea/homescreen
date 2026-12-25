import { ProviderReadMetrics } from "../../lib/provider-read-metrics";

export function makeReadMetrics() {
  return ProviderReadMetrics.make({
    prefix: "tmdb",
    report: "TMDB metrics",
    intervalSetting: "TMDB_METRICS_LOG_INTERVAL_MS",
  });
}
