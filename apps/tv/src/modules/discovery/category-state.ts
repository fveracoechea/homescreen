import { useNavigate, useSearch } from "@tanstack/react-router";

interface CategoryInput<Value extends string> {
  name: "trending" | "trailers" | "popular";
  fallback: Value;
  options: readonly { value: Value }[];
}

/** The URL retains each category so Back can restore its originating card. */
export function useCategory<Value extends string>(input: CategoryInput<Value>) {
  const { name, fallback, options } = input;
  const requested = useSearch({ from: "/", select: (search) => search[name] });
  const navigate = useNavigate({ from: "/" });
  const value = options.find((option) => option.value === requested)?.value ?? fallback;
  return {
    value,
    select(this: void, value: string) {
      navigate({
        to: "/",
        replace: true,
        search: (previous) => ({ ...previous, [name]: value }),
      }).catch(() => {});
    },
  };
}
