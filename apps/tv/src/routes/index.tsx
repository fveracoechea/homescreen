import { createFileRoute } from "@tanstack/react-router";
import { Effect, Schema } from "effect";
import { Env } from "../env";
import { PrototypeHome } from "./-home/prototype/home";
import { Page, Stack } from "../components/layout/layout";
import { Discovery, type HomeCategories } from "../modules/discovery/main";
import { Launcher } from "../modules/launcher/main";
import { Welcome } from "../modules/welcome/main";
import { HomeWallpaper } from "./-home/home-wallpaper";

export const Route = createFileRoute("/")({
  validateSearch: Schema.toStandardSchemaV1(
    Schema.Struct({
      ...Discovery.categories.fields,
      variant: Schema.optional(Schema.Literals(["A", "B", "C", "D", "E", "F"])).pipe(
        Schema.catchDecoding(() => Effect.succeedSome(undefined)),
      ),
    }),
  ),
  component: HomeRoute,
});

function HomeRoute() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();

  function selectCategory(change: Partial<HomeCategories>) {
    navigate({ replace: true, search: (previous) => ({ ...previous, ...change }) }).catch(() => {});
  }

  const shelves = (
    <Page data-slot="home-shelves" className="relative pb-10">
      <Stack space="section">
        <Launcher.UI.Apps />
        <Discovery.UI.Recommendations
          categories={Discovery.categories.resolve(search)}
          onSelectCategory={selectCategory}
        />
      </Stack>
    </Page>
  );

  if (Env.mode === "development" && search.variant) {
    return (
      <PrototypeHome
        variant={search.variant}
        onChange={(variant) => {
          navigate({ replace: true, search: (previous) => ({ ...previous, variant }) }).catch(
            () => {},
          );
        }}
      >
        {shelves}
      </PrototypeHome>
    );
  }
  return (
    <Stack data-slot="home" space="section" className="home-screen relative">
      <HomeWallpaper />
      <Welcome.UI.Greeting />
      {shelves}
    </Stack>
  );
}
