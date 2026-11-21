import { useLocation } from "preact-iso";

interface CategoryInput<Value extends string> {
  name: string;
  fallback: Value;
  options: readonly { value: Value }[];
}

/** The URL retains each category so Back can restore its originating card. */
export function useCategory<Value extends string>(input: CategoryInput<Value>) {
  const { name, fallback, options } = input;
  const { query, route } = useLocation();
  const requested = query[name];
  const value = options.find((option) => option.value === requested)?.value ?? fallback;
  return {
    value,
    select(this: void, value: string) {
      const next = new URLSearchParams(query);
      next.set(name, value);
      route(`/?${next}`, true);
    },
  };
}
