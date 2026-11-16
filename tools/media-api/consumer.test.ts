import { expect, expectTypeOf, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, realpath, rm, symlink } from "node:fs/promises";
import { useSuspenseQuery, QueryClient } from "@tanstack/preact-query";
import { Movie } from "../../src/modules/movie/main";
import { MediaApi, type MovieDetails, type FavoriteMovies } from "../../src/modules/media-api/main";

export function useMovieConsumer() {
  const raw = useSuspenseQuery(Movie.$.details({ id: 11 }));
  const selected = useSuspenseQuery(Movie.$.details({ id: 11, select: Movie.selectors.title }));
  expectTypeOf(raw.data).toEqualTypeOf<MovieDetails>();
  expectTypeOf(selected.data).toEqualTypeOf<string>();
  const favorites = useSuspenseQuery(Movie.$.favorites({}));
  const titles = useSuspenseQuery(
    Movie.$.favorites({ page: 2, select: Movie.selectors.favoriteTitles }),
  );
  expectTypeOf(favorites.data).toEqualTypeOf<FavoriteMovies>();
  expectTypeOf(titles.data).toEqualTypeOf<string[]>();
  expectTypeOf(favorites.data.page).toEqualTypeOf<number | undefined>();
  // @ts-expect-error Account identity is resolved internally.
  Movie.$.favorites({ accountObjectId: "mock-alice" });
  // @ts-expect-error Credentials are never component inputs.
  Movie.$.favorites({ accessToken: "synthetic-alice" });
  // @ts-expect-error Favorites require exactly one object.
  Movie.$.favorites();
  // @ts-expect-error The real endpoint has no limit input.
  Movie.$.favorites({ limit: 20 });
  // @ts-expect-error Sort values follow the pinned endpoint enum.
  Movie.$.favorites({ sort: "title.asc" });
  // @ts-expect-error Page follows the generated integer input.
  Movie.$.favorites({ page: "2" });
  // @ts-expect-error Selected input is the validated response, not a separate DTO.
  Movie.$.favorites({ select: (data: string) => data });
  // @ts-expect-error Movie identifiers come from the generated integer input.
  Movie.$.details({ id: "11" });
  // @ts-expect-error A details read requires one input object.
  Movie.$.details();
  // @ts-expect-error Transport controls are not feature query inputs.
  Movie.$.details({ id: 11, baseURL: "https://example.invalid" });
  // @ts-expect-error Select consumes the generated response, not an invented DTO.
  Movie.$.details({ id: 11, select: (data: string) => data });
  return selected.data;
}

export async function transportConsumer(
  api: ReturnType<typeof MediaApi.create>,
  client: QueryClient,
) {
  const data = await api.movieDetails({ params: { movie_id: 11 }, query: {} });
  expectTypeOf(data).toEqualTypeOf<MovieDetails>();
  const warmed = await client.query(Movie.$.details({ id: 11 }));
  expectTypeOf(warmed).toEqualTypeOf<MovieDetails>();
  // @ts-expect-error Restricted transport rejects caller validation overrides.
  await api.movieDetails({ params: { movie_id: 11 }, query: {}, disableValidation: true });
  // @ts-expect-error Generated path types reject string identifiers.
  await api.movieDetails({ params: { movie_id: "11" }, query: {} });
}

test("consumer contracts are checked by the supported typecheck command", () => {
  expectTypeOf(Movie.selectors.title).returns.toEqualTypeOf<string>();
});

test("the actual typecheck command accepts inferred favorites consumers and rejects invalid inputs", async () => {
  const directory = await mkdtemp("/tmp/opencode/favorites-consumer-");
  try {
    for (const name of ["src", "companion", "node_modules"])
      await symlink(await realpath(name), `${directory}/${name}`, "dir");
    for (const file of [
      "package.json",
      "tools/typecheck.ts",
      ...Array.from(new Bun.Glob("tsconfig*.json").scanSync()),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const accepted = `import {Movie} from "../src/modules/movie/main";
import {useSuspenseQuery} from "@tanstack/preact-query";
export function useConsumer() { const result=useSuspenseQuery(Movie.$.favorites({select:Movie.selectors.favoriteTitles})); const titles:string[]=result.data; return titles; }
export const raw=Movie.$.favorites({page:2,sort:"created_at.desc",language:"fr-FR"});`;
    await Bun.write(`${directory}/tools/consumer.ts`, accepted);
    function check() {
      return Bun.spawnSync([process.execPath, "--no-env-file", "run", "typecheck"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
      });
    }
    const valid = check();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    await Bun.write(
      `${directory}/tools/consumer.ts`,
      `${accepted}\nMovie.$.favorites({limit:20});\nMovie.$.favorites({page:"2"});\nMovie.$.favorites({sort:"title.asc"});\nMovie.$.favorites({accountObjectId:"mock-alice"});\nMovie.$.favorites({select:(data:string)=>data});`,
    );
    const invalid = check();
    expect(invalid.exitCode).toBe(1);
    for (const diagnostic of [
      "consumer.ts(5,20): error TS2353",
      "consumer.ts(6,20): error TS2322",
      "consumer.ts(7,20): error TS2322",
      "consumer.ts(8,20): error TS2353",
      "consumer.ts(9,20): error TS2322",
    ])
      expect(invalid.stdout.toString() + invalid.stderr.toString()).toContain(diagnostic);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);
