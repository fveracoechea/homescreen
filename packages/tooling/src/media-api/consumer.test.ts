import { WorkspaceFixture } from "../testing/workspace";
import { expect, expectTypeOf, test } from "bun:test";
// Bun has no temporary-directory, canonical-path, symlink or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { useSuspenseQuery, QueryClient } from "@tanstack/preact-query";
import { Movie } from "../../../../apps/tv/src/modules/movie/main";
import {
  MediaApi,
  type MovieDetails,
  type FavoriteMovies,
  type TvDetails,
} from "../../../../apps/tv/src/modules/media-api/main";
import { Tv } from "../../../../apps/tv/src/modules/tv/main";
import { http, HttpResponse } from "msw/http";
import { z } from "zod";
import { movieFetch } from "../../../../apps/tv/src/development/movie-http";

test("public catalog execution accepts the complete pinned discovery and corrected search examples", async () => {
  const operation = z
    .object({
      get: z.object({
        responses: z.object({
          "200": z.object({
            content: z.object({
              "application/json": z.object({
                examples: z.object({ Result: z.object({ value: z.string() }) }),
              }),
            }),
          }),
        }),
      }),
    })
    .passthrough();
  const document = z
    .object({ paths: z.record(z.string(), z.unknown()) })
    .parse(await Bun.file("packages/tooling/src/media-api/pinned/v3.openapi").json());
  const discovery = operation.parse(document.paths["/3/discover/movie"]).get.responses["200"]
    .content["application/json"].examples.Result.value;
  const search = operation.parse(document.paths["/3/search/movie"]).get.responses["200"].content[
    "application/json"
  ].examples.Result.value;
  if (!discovery || !search) throw new Error("Missing pinned catalog examples");
  const api = MediaApi.create({
    fetch: movieFetch([
      http.get(
        "https://api.themoviedb.org/3/discover/movie",
        () => new HttpResponse(discovery, { headers: { "content-type": "application/json" } }),
      ),
      http.get(
        "https://api.themoviedb.org/3/search/movie",
        () => new HttpResponse(search, { headers: { "content-type": "application/json" } }),
      ),
    ]),
  });
  expect((await api.discoverMovies({ query: {} })).results?.[0]?.title).toBe(
    "Ant-Man and the Wasp: Quantumania",
  );
  expect((await api.searchMovies({ query: { query: "fight club" } })).results?.[0]?.title).toBe(
    "Fight Club",
  );
});

test("the actual compiler executes generated movie discovery, search and write consumers and rejects invalid contracts", async () => {
  const directory = await mkdtemp("/tmp/opencode/movie-catalog-consumer-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for await (const file of new Bun.Glob("apps/*/src/**/*").scan({ onlyFiles: true }))
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    for (const file of [
      "package.json",
      "packages/tooling/src/typecheck.ts",
      ...Array.from(new Bun.Glob("tsconfig*.json").scanSync()),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const source = `import {Movie} from "../../../apps/tv/src/modules/movie/main";
import {MediaApi} from "../../../apps/tv/src/modules/media-api/main";
import {MediaSchemas} from "../../../apps/tv/src/modules/media-api/schemas";
import {useSuspenseQuery} from "@tanstack/preact-query";
import {createFetch,createSchema} from "@better-fetch/fetch";
import {movieFetch} from "../../../apps/tv/src/development/movie-http";
import {http,HttpResponse} from "msw/http";
import {mediaRoutes} from "@homescreen/contracts/media-catalog/generated/schemas";
export function useConsumer(){const titles:string[]=useSuspenseQuery(Movie.$.discover({sort_by:"vote_average.desc",with_genres:"12|18",with_release_type:"2|3",select:Movie.selectors.catalogTitles})).data;const ids:number[]|undefined=useSuspenseQuery(Movie.$.search({query:"fight club"})).data.results?.[0]?.genre_ids;return {titles,ids};}
const api=MediaApi.create({fetch:movieFetch([http.get("https://api.themoviedb.org/3/search/movie",()=>HttpResponse.json({results:[{title:"Fight Club",poster_path:null}]}))])});
const found=await api.searchMovies({query:{query:"fight club",page:2}});
const poster:string|null|undefined=found.results?.[0]?.poster_path;
if(poster!==null)throw new Error("search output");
const generated=createFetch({baseURL:"https://api.themoviedb.org",schema:createSchema(MediaSchemas.movieAddRating,{strict:true}),throw:true,retry:0,customFetchImpl:movieFetch([http.post("https://api.themoviedb.org/3/movie/11/rating",async({request})=>{const body:unknown=await request.json();if(JSON.stringify(body)!==JSON.stringify({value:8.5}))throw new Error("body");return HttpResponse.json({status_code:1});})])});
const rating=await generated("@post/3/movie/:movie_id/rating",{params:{movie_id:11},query:{},body:{value:8.5},headers:{authorization:"Bearer synthetic-central"}});
if(rating.status_code!==1)throw new Error("rating output");
const server=createFetch({baseURL:"https://api.themoviedb.org",schema:createSchema(mediaRoutes,{strict:true}),throw:true,retry:0,customFetchImpl:movieFetch([http.get("https://api.themoviedb.org/3/discover/movie",({request})=>{if(new URL(request.url).searchParams.get("with_release_type")!=="2|3")throw new Error("release type");return HttpResponse.json({results:[{poster_path:null,vote_average:8.5}]});})])});
const discovered=await server("@get/3/discover/movie",{query:{with_release_type:"2|3"}});
const artwork:string|null|undefined=discovered.results?.[0]?.poster_path;
const ratingValue:number|undefined=discovered.results?.[0]?.vote_average;
if(artwork!==null||ratingValue!==8.5)throw new Error("validated server response");
export const optional:Parameters<typeof api.addMovieRating>[0]={id:11,body:undefined,scope:"synthetic"};
console.log("generated movie consumer executed");`;
    await Bun.write(`${directory}/packages/tooling/src/consumer.ts`, source);
    function compile() {
      return Bun.spawnSync([process.execPath, "--no-env-file", "run", "typecheck"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
      });
    }
    const valid = compile();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    const executed = Bun.spawnSync(
      [process.execPath, "--no-env-file", "packages/tooling/src/consumer.ts"],
      {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 10000,
      },
    );
    expect(executed.exitCode, executed.stdout.toString() + executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toContain("generated movie consumer executed");
    const rejected = [
      "Movie.$.discover();",
      'Movie.$.discover({sort_by:"title.random"});',
      "Movie.$.discover({with_genres:[12,18]});",
      'Movie.$.discover({page:"2"});',
      "Movie.$.discover({with_release_type:2});",
      "Movie.$.search({});",
      "Movie.$.search({query:42});",
      'Movie.$.search({query:"fight",select:(data:string)=>data});',
      'Movie.$.search({query:"fight",append_to_response:"credits"});',
      'api.searchMovies({query:{query:"fight"},disableValidation:true});',
      'api.addMovieRating({id:11,scope:"synthetic",body:{RAW_BODY:"{}"}});',
      'api.addMovieRating({id:11,scope:"synthetic",body:{value:"8.5"}});',
      "Movie.$.addRating({id:11});",
      "MediaSchemas.searchMulti;",
      "const appended:string=found.appended;",
      'server("@get/3/discover/movie",{query:{with_release_type:2}});',
      'server("@get/3/unapproved",{});',
      "const requiredRating:number=discovered.results?.[0]?.vote_average;",
    ];
    await Bun.write(
      `${directory}/packages/tooling/src/consumer.ts`,
      source + "\n" + rejected.join("\n"),
    );
    const invalid = compile();
    const output = invalid.stdout.toString() + invalid.stderr.toString();
    expect(invalid.exitCode, output).toBe(1);
    const first = source.split("\n").length + 1;
    for (let line = first; line < first + rejected.length; line++)
      expect(output).toContain(`consumer.ts(${line},`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);

export function useTvConsumer() {
  const raw = useSuspenseQuery(Tv.$.details({ id: 1399 }));
  const selected = useSuspenseQuery(Tv.$.details({ id: 1399, select: Tv.selectors.title }));
  expectTypeOf(raw.data).toEqualTypeOf<TvDetails>();
  expectTypeOf(selected.data).toEqualTypeOf<string>();
  expectTypeOf(raw.data.id).toEqualTypeOf<number | undefined>();
  expectTypeOf(raw.data.production_companies?.[0]?.logo_path).toEqualTypeOf<
    string | null | undefined
  >();
  return selected.data;
}

test("the actual compiler and generated TV consumer preserve nested paths, optional bodies and inference", async () => {
  const directory = await mkdtemp("/tmp/opencode/tv-consumer-");
  try {
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for await (const file of new Bun.Glob("apps/*/src/**/*").scan({ onlyFiles: true }))
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    for (const file of [
      "package.json",
      "packages/tooling/src/typecheck.ts",
      ...Array.from(new Bun.Glob("tsconfig*.json").scanSync()),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const accepted = `import {Tv} from "../../../apps/tv/src/modules/tv/main";
import {MediaApi} from "../../../apps/tv/src/modules/media-api/main";
import {MediaSchemas} from "../../../apps/tv/src/modules/media-api/schemas";
import {useSuspenseQuery} from "@tanstack/preact-query";
import {createFetch,createSchema} from "@better-fetch/fetch";
import {movieFetch} from "../../../apps/tv/src/development/movie-http";
import {http,HttpResponse} from "msw/http";
export function useConsumer(){const name:string=useSuspenseQuery(Tv.$.details({id:1399,select:Tv.selectors.title})).data;return name;}
const api=MediaApi.create({fetch:movieFetch([http.get("https://api.themoviedb.org/3/tv/1399/season/1/episode/2",({request})=>{if(new URL(request.url).searchParams.get("language")!=="fr-FR")throw new Error("query");return HttpResponse.json({name:"The Kingsroad",crew:[{profile_path:null}]});})])});
const episode=await api.tvEpisodeDetails({params:{series_id:1399,season_number:1,episode_number:2},query:{language:"fr-FR"}});
const name:string|undefined=episode.name;
if(name!=="The Kingsroad")throw new Error("episode output");
const generated=createFetch({baseURL:"https://api.themoviedb.org",schema:createSchema(MediaSchemas.tvSeriesAddRating,{strict:true}),throw:true,retry:0,customFetchImpl:movieFetch([http.post("https://api.themoviedb.org/3/tv/1399/rating",async({request})=>{const body:unknown=await request.json();if(JSON.stringify(body)!==JSON.stringify({value:8.5}))throw new Error("body");return HttpResponse.json({status_code:1});})])});
const rating=await generated("@post/3/tv/:series_id/rating",{params:{series_id:1399},query:{},body:{value:8.5},headers:{authorization:"Bearer synthetic-central"}});
const code:number|undefined=rating.status_code;
if(code!==1)throw new Error("rating output");
const optional:Parameters<typeof api.tvSeriesAddRating>[0]={params:{series_id:1399},query:{}};
const season:Parameters<typeof api.tvSeasonDetails>[0]={params:{series_id:1399,season_number:1},query:{language:"en-US"}};
const episodeRating:Parameters<typeof api.tvEpisodeAddRating>[0]={params:{series_id:1399,season_number:1,episode_number:2},query:{},body:{value:9}};
export const inputs={optional,season,episodeRating};
console.log("generated TV consumer executed");`;
    await Bun.write(`${directory}/packages/tooling/src/consumer.ts`, accepted);
    function compile() {
      return Bun.spawnSync([process.execPath, "--no-env-file", "run", "typecheck"], {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 15000,
      });
    }
    const valid = compile();
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    const executed = Bun.spawnSync(
      [process.execPath, "--no-env-file", "packages/tooling/src/consumer.ts"],
      {
        cwd: directory,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 10000,
      },
    );
    expect(executed.exitCode, executed.stdout.toString() + executed.stderr.toString()).toBe(0);
    expect(executed.stdout.toString()).toContain("generated TV consumer executed");
    const rejected = [
      "Tv.$.details();",
      'Tv.$.details({id:"1399"});',
      "Tv.$.details({id:1399,language:42});",
      "Tv.$.details({id:1399,select:(data:string)=>data});",
      'Tv.$.details({id:1399,append_to_response:"credits"});',
      'api.tvEpisodeDetails({params:{series_id:1399,season_number:1,episode_number:"2"},query:{}});',
      "api.tvSeasonDetails({params:{series_id:1399},query:{}});",
      'api.tvSeriesAddRating({params:{series_id:1399},query:{},body:{RAW_BODY:"{}"}});',
      'api.tvEpisodeAddRating({params:{series_id:1399,season_number:1,episode_number:2},query:{},body:{value:"9"}});',
      "api.tvSeriesDetails({params:{series_id:1399},query:{},disableValidation:true});",
      "const invented:string=episode.appended;",
      "api.tvSeasonAccountStates({params:{series_id:1399,season_number:1},query:{}});",
      "MediaSchemas.tvSeasonAccountStates;",
    ];
    await Bun.write(
      `${directory}/packages/tooling/src/consumer.ts`,
      accepted + "\n" + rejected.join("\n"),
    );
    const invalid = compile();
    const output = invalid.stdout.toString() + invalid.stderr.toString();
    expect(invalid.exitCode, output).toBe(1);
    const first = accepted.split("\n").length + 1;
    for (let line = first; line < first + rejected.length; line++)
      expect(output).toContain(`consumer.ts(${line},`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);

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
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    for await (const file of new Bun.Glob("apps/*/src/**/*").scan({ onlyFiles: true }))
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    for (const file of [
      "package.json",
      "packages/tooling/src/typecheck.ts",
      ...Array.from(new Bun.Glob("tsconfig*.json").scanSync()),
    ])
      await Bun.write(`${directory}/${file}`, Bun.file(file));
    const accepted = `import {Movie} from "../../../apps/tv/src/modules/movie/main";
import {useSuspenseQuery} from "@tanstack/preact-query";
export function useConsumer() { const result=useSuspenseQuery(Movie.$.favorites({select:Movie.selectors.favoriteTitles})); const titles:string[]=result.data; return titles; }
export const raw=Movie.$.favorites({page:2,sort:"created_at.desc",language:"fr-FR"});`;
    await Bun.write(`${directory}/packages/tooling/src/consumer.ts`, accepted);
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
      `${directory}/packages/tooling/src/consumer.ts`,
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
