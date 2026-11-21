import { expect, test } from "bun:test";
// Bun has no temporary-directory or recursive-removal API.
import { mkdtemp, rm } from "node:fs/promises";
import { TestConsumer } from "../../testing-consumer";

test("TMDB consumers infer generated inputs and parsed outputs without execution controls", async () => {
  const directory = await mkdtemp("/tmp/opencode/tmdb-consumer-");
  try {
    await TestConsumer.prepare({ destination: directory });
    const source = `import {Tmdb} from "./modules/tmdb/main";
const settings = {token:"consumer-token"};
const popular = await Tmdb.request(settings,"@get/3/movie/popular",{query:{}});
const id:number|undefined = popular.results?.[0]?.id;
const artwork:string|null|undefined = popular.results?.[0]?.poster_path;
const film = await Tmdb.request(settings,"@get/3/movie/:movie_id",{params:{movie_id:11},query:{}});
const runtime:number|undefined = film.runtime;
await Tmdb.request(settings,"@get/3/discover/movie",{query:{with_release_type:"2|3"}});
const providers = await Tmdb.request(settings,"@get/3/movie/:movie_id/watch/providers",{params:{movie_id:11}});
const link:string|undefined = providers.results?.GB?.link;
const synthetic = {token:"consumer-token",origin:"http://127.0.0.1:1234",recommendations:{totalMs:500,bodyMs:200,maxBytes:16384}};
const recommended = await Tmdb.request(synthetic,"@get/4/account/:account_object_id/movie/recommendations",{params:{account_object_id:"synthetic-account"},query:{}});
const recommendedId:number|undefined = recommended.results?.[0]?.id;
`;
    await Bun.write(`${directory}/apps/server/src/consumer.ts`, source);
    const valid = TestConsumer.compile({ directory });
    expect(valid.exitCode, valid.stdout.toString() + valid.stderr.toString()).toBe(0);
    const rejected = [
      'await Tmdb.request(settings,"@get/3/account/1",{query:{}});',
      'await Tmdb.request(settings,"@get/3/movie/:movie_id",{params:{movie_id:"11"},query:{}});',
      'await Tmdb.request(settings,"@get/3/movie/:movie_id",{query:{}});',
      'await Tmdb.request(settings,"@get/3/movie/popular",{query:{api_key:"override"}});',
      'await Tmdb.request(settings,"@get/3/movie/popular",{query:{},disableValidation:true});',
      'await Tmdb.request(settings,"@get/3/movie/popular",{query:{},customFetchImpl:fetch});',
      'await Tmdb.request(settings,"@get/3/movie/popular",{query:{},headers:{authorization:"override"}});',
      'await Tmdb.request(settings,"@get/3/discover/movie",{query:{with_release_type:3}});',
      "const guaranteed:number = popular.results[0].id;",
      "const invented:string = film.missing;",
      "const nonNull:string = popular.results?.[0]?.poster_path;",
      'await Tmdb.request(synthetic,"@get/4/account/:account_object_id/movie/recommendations",{params:{account_object_id:1},query:{}});',
      'await Tmdb.request(synthetic,"@get/4/account/:account_object_id/movie/recommendations",{params:{account_object_id:"synthetic-account"},query:{page:"1"}});',
      'await Tmdb.request(synthetic,"@get/4/account/:account_object_id/movie/recommendations",{params:{account_object_id:"synthetic-account"},query:{},retry:2});',
      "const guaranteedRecommendation:number = recommended.results[0].id;",
    ];
    await Bun.write(
      `${directory}/apps/server/src/consumer.ts`,
      source + "\n" + rejected.join("\n"),
    );
    const invalid = TestConsumer.compile({ directory });
    const output = invalid.stdout.toString() + invalid.stderr.toString();
    expect(invalid.exitCode, output).toBe(1);
    const first = source.split("\n").length + 1;
    for (const index of rejected.keys())
      expect(output).toContain(`apps/server/src/consumer.ts(${first + index},`);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}, 40000);
