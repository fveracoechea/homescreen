import { useLocation } from "preact-iso";

interface CategoryInput {
  name: string;
  fallback: string;
  options: readonly { value: string }[];
}

/** The URL retains each category so Back can restore its originating card. */
export function useCategory(input: CategoryInput) {
  const { name, fallback, options } = input;
  const { query, route } = useLocation();
  const requested = query[name];
  const value = options.some((option) => option.value === requested)
    ? (requested ?? fallback)
    : fallback;
  return {
    value,
    select(this: void, value: string) {
      const next = new URLSearchParams(query);
      next.set(name, value);
      route(`/?${next}`, true);
    },
  };
}
