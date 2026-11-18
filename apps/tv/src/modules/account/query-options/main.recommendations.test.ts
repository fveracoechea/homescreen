import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Account } from "../main";
import { MediaApi, type AccountRecommendations } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";

const client = new QueryClient();

function titles(data: AccountRecommendations) {
  return data.results?.map((movie) => movie.title) ?? [];
}

test("personalized v4 recommendations resolve string identity, share raw cache and remove old private results", async () => {
  const requests: string[] = [];
  const started = Promise.withResolvers<void>();
  const release = Promise.withResolvers<void>();
  let slow = false;
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get(
        "https://api.themoviedb.org/4/account/:id/movie/recommendations",
        async ({ params, request }) => {
          requests.push(new URL(request.url).pathname);
          expect(request.headers.get("authorization")).toBe(
            `Bearer synthetic-${params.id === "v4-alice" ? "alice" : "bob"}`,
          );
          expect(new URL(request.url).searchParams.get("page")).toBe("1");
          if (slow && params.id === "v4-alice") {
            started.resolve();
            await release.promise;
          }
          return HttpResponse.json({
            results: [
              { title: params.id === "v4-alice" ? "Alice recommendation" : "Bob recommendation" },
            ],
          });
        },
      ),
    ]),
  });
  const source = Account.create({ api });
  try {
    const read = source.$.recommendations({});
    expect((await client.query(read)).results?.[0]?.title).toBe("Alice recommendation");
    expect(
      new QueryObserver(client, source.$.recommendations({ select: titles })).getCurrentResult()
        .data,
    ).toEqual(["Alice recommendation"]);
    expect(
      source.$.recommendations({ page: 1, language: "en-US", select: titles }).queryKey,
    ).toEqual(read.queryKey);
    expect(requests).toHaveLength(1);
    slow = true;
    const pending = client.refetchQueries({ queryKey: read.queryKey });
    await started.promise;
    const late = api
      .accountRecommendations({ scope: api.session.getSnapshot(), query: {} })
      .catch((error: unknown) => error);
    api.session.replace({
      scope: "bob",
      accountObjectId: "v4-bob",
      accountId: 900,
      accessToken: "synthetic-bob",
    });
    release.resolve();
    await pending;
    expect(await late).toMatchObject({ name: "AbortError", kind: "cancelled" });
    expect(client.getQueryData(read.queryKey)).toBeUndefined();
    expect((await client.query(source.$.recommendations({}))).results?.[0]?.title).toBe(
      "Bob recommendation",
    );
    const current = source.$.recommendations({});
    source.dispose();
    expect(client.getQueryData(current.queryKey)).toBeUndefined();
  } finally {
    release.resolve();
    source.dispose();
    client.clear();
  }
});
