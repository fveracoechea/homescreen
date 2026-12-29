import { createFileRoute } from "@tanstack/react-router";
import { useTransition } from "react";
import { Page, Stack } from "../components/layout/layout";
import { Discovery, type HomeCategories } from "../modules/discovery/main";
import { Launcher } from "../modules/launcher/main";
import { Welcome } from "../modules/welcome/main";
import { Wallpaper } from "../modules/wallpaper/main";

export const Route = createFileRoute("/")({
  validateSearch: Discovery.categories.search,
  component: HomeRoute,
});

function HomeRecommendations() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const [, startTransition] = useTransition();

  function selectCategory(change: Partial<HomeCategories>) {
    startTransition(() =>
      navigate({ replace: true, search: (previous) => ({ ...previous, ...change }) }).catch(
        () => {},
      ),
    );
  }

  return (
    <Discovery.UI.Recommendations
      categories={Discovery.categories.resolve(search)}
      onSelectCategory={selectCategory}
    />
  );
}

function HomeRoute() {
  return (
    <Stack data-slot="home" className="relative isolate">
      <div className="relative">
        <Wallpaper.UI.Home />
        <Welcome.UI.Greeting />
      </div>
      <Page data-slot="home-shelves" className="relative pb-10">
        <Stack space="section">
          <Launcher.UI.Apps />
          <HomeRecommendations />
        </Stack>
      </Page>
    </Stack>
  );
}
