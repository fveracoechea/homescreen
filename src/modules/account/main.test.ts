import { expect, test } from "bun:test";
import { QueryClient, QueryObserver } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Account } from "./main";
import { MediaApi } from "../media-api/main";
import { movieFetch } from "../../development/movie-http";
const client = new QueryClient();

test("selected account details share raw private cache and replacement removes obsolete data", async () => {
  const requests: string[] = [];
  const api = MediaApi.create({
    syntheticSession: {
      scope: "alice",
      accountObjectId: "v4-alice",
      accountId: 548,
      accessToken: "synthetic-alice",
    },
    fetch: movieFetch([
      http.get("https://api.themoviedb.org/3/account/:id", ({ request, params }) => {
        requests.push(request.url);
        return HttpResponse.json({
          id: Number(params.id),
          username: params.id === "548" ? "Alice" : "Bob",
        });
      }),
    ]),
  });
  const source = Account.create({ api });
  try {
    const options = source.$.details({});
    expect(await client.query(options)).toEqual({ id: 548, username: "Alice" });
    const selected = new QueryObserver(
      client,
      source.$.details({ select: Account.selectors.username }),
    );
    expect(selected.getCurrentResult().data).toBe("Alice");
    expect(source.$.details({ select: Account.selectors.username }).queryKey).toEqual(
      options.queryKey,
    );
    expect(requests).toHaveLength(1);
    expect(JSON.stringify(options.queryKey)).not.toContain("synthetic-alice");
    expect(JSON.stringify(options.queryKey)).not.toContain("v4-alice");
    api.session.replace({
      scope: "bob",
      accountObjectId: "v4-bob",
      accountId: 900,
      accessToken: "synthetic-bob",
    });
    expect(client.getQueryData(options.queryKey)).toBeUndefined();
    expect(await client.query(options).catch((error: unknown) => error)).toMatchObject({
      message: "Mock v3 account session is unavailable",
    });
    expect((await client.query(source.$.details({}))).username).toBe("Bob");
    source.dispose();
    expect(client.getQueryData(source.$.details({}).queryKey)).toBeUndefined();
  } finally {
    source.dispose();
    client.clear();
  }
});
