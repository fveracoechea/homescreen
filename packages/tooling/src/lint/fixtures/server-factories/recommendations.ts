// Public interface snapshot: a334822^:apps/server/src/modules/recommendations/main.ts
export const Recommendations = {
  /** Cache and cancellation generations belong to this configuration, never the process. */
  create(input: RecommendationSettings | undefined) {
    let settings = input;
    let active = scope(settings);
    function replace(input: unknown) {
      const parsed = input === undefined ? undefined : config.parse(input);
      const next = scope(parsed);
      active.dispose();
      active = next;
      settings = parsed;
    }
    return {
      read(input: RecommendationInput) {
        return active.read(input);
      },
      replace,
      retire: () => replace(settings),
    };
  },
  parseConfig(input: unknown) {
    return config.parse(input);
  },
};
