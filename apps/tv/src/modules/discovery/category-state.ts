import { useNavigate } from "@tanstack/react-router";
import type { HomeCategories } from "./categories";

/** The URL retains each category so Back can restore its originating card. */
export function useSelectCategory<Section extends keyof HomeCategories>(section: Section) {
  const navigate = useNavigate({ from: "/" });
  return (value: HomeCategories[Section]) => {
    navigate({
      to: "/",
      replace: true,
      search: (previous) => ({ ...previous, [section]: value }),
    }).catch(() => {});
  };
}
