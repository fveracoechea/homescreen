import { expect, test } from "bun:test";
import { focusManager, onlineManager, QueryClient, QueryObserver } from "@tanstack/preact-query";
import { http, HttpResponse } from "msw/http";
import { Movie } from "../main";
import { MediaApi } from "../../media-api/main";
import { movieFetch } from "../../../development/movie-http";

const client = new QueryClient();

test("mounting after an early failed refresh retains saved data until explicit retry", async () => {
  let attempts = 0;
  const source = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/movie/11", () => {
          attempts++;
          return attempts === 2
            ? HttpResponse.json({ status_message: "unsafe" }, { status: 503 })
            : HttpResponse.json({ title: "Saved title" });
        }),
      ]),
    }),
  });
  let unsubscribe = () => {};
  try {
    await client.query(source.$.details({ id: 11 }));
    const observer = new QueryObserver(client, source.$.details({ id: 11 }));
    await observer.refetch();
    unsubscribe = observer.subscribe(() => {});
    expect(observer.getCurrentResult().fetchStatus).toBe("idle");
    expect(observer.getCurrentResult().isRefetchError).toBe(true);
    expect(observer.getCurrentResult().data?.title).toBe("Saved title");
    expect(attempts).toBe(2);
    await observer.refetch();
    expect(observer.getCurrentResult().isSuccess).toBe(true);
    expect(attempts).toBe(3);
  } finally {
    unsubscribe();
    client.clear();
  }
});

test("a failed subscribed movie read does not retry or replay unrelated requests", async () => {
  const requests: string[] = [];
  const source = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/movie/:id", ({ request, params }) => {
          requests.push(`${request.method} ${String(params.id)}`);
          return params.id === "11"
            ? HttpResponse.json({ status_message: "unsafe" }, { status: 503 })
            : HttpResponse.json({ title: "Other movie" });
        }),
      ]),
    }),
  });
  client.mount();
  const observer = new QueryObserver(client, source.$.details({ id: 11 }));
  const unsubscribe = observer.subscribe(() => {});
  try {
    await client.query(source.$.details({ id: 12 }));
    await new Promise((resolve) => setTimeout(resolve, 1100));
    expect(observer.getCurrentResult().status).toBe("error");
    focusManager.setFocused(false);
    focusManager.setFocused(true);
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(requests).toEqual(["GET 11", "GET 12"]);
    await observer.refetch();
    expect(requests).toEqual(["GET 11", "GET 12", "GET 11"]);
    expect(client.getQueryData(source.$.details({ id: 12 }).queryKey)?.title).toBe("Other movie");
  } finally {
    unsubscribe();
    client.unmount();
    client.clear();
    focusManager.setFocused(undefined);
    onlineManager.setOnline(true);
  }
});

test("explicit Query cancellation aborts the HTTP read and retains saved data without a network error", async () => {
  let entered = () => {};
  let release = () => {};
  const started = new Promise<void>((resolve) => {
    entered = resolve;
  });
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  let attempts = 0;
  let aborted = false;
  const source = Movie.create({
    api: MediaApi.create({
      fetch: movieFetch([
        http.get("https://api.themoviedb.org/3/movie/11", async ({ request }) => {
          attempts++;
          if (attempts === 2) {
            request.signal.addEventListener(
              "abort",
              () => {
                aborted = true;
              },
              { once: true },
            );
            entered();
            await ready;
          }
          return HttpResponse.json({ title: "Saved title" });
        }),
      ]),
    }),
  });
  let unsubscribe = () => {};
  try {
    await client.query(source.$.details({ id: 11 }));
    const observer = new QueryObserver(client, source.$.details({ id: 11 }));
    unsubscribe = observer.subscribe(() => {});
    const pending = observer.refetch();
    await started;
    await client.cancelQueries({ queryKey: source.$.details({ id: 11 }).queryKey });
    await pending;
    expect(aborted).toBe(true);
    expect(observer.getCurrentResult().data?.title).toBe("Saved title");
    expect(observer.getCurrentResult().error).toBeNull();
    expect(observer.getCurrentResult().fetchStatus).toBe("idle");
  } finally {
    release();
    unsubscribe();
    client.clear();
  }
});
