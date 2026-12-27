import { Effect, Result, Schema, Stream } from "effect";
import type { InstalledApp } from "./apps";
import type { TvHostError } from "./errors";

type IconTarget = { id: string } | { launchPointId: string };

export interface IconRequest {
  key: string;
  item: IconTarget & { size: "icon" | "largeIcon" };
}

export interface AppIconEntry {
  app: InstalledApp;
  icon?: IconRequest;
}

const readIcon = Schema.decodeUnknownResult(
  Schema.Struct({
    dataUrl: Schema.optionalKey(
      Schema.String.check(
        Schema.isMaxLength(1_398_200),
        Schema.isPattern(/^data:image\/[a-z0-9.+-]+;base64,[A-Za-z0-9+/]+={0,2}$/i),
      ),
    ),
    errorCode: Schema.optionalKey(Schema.String),
  }),
);
const batchSize = 64;
const cacheLimit = 128;
const cacheBudget = 4 * 1024 * 1024;

export function appIcons(
  read: (items: readonly IconRequest["item"][]) => Effect.Effect<unknown, TvHostError>,
) {
  const cache = new Map<string, string | null>();
  let characters = 0;

  function remember(key: string, icon: string | null) {
    characters -= cache.get(key)?.length ?? 0;
    cache.delete(key);
    cache.set(key, icon);
    characters += icon?.length ?? 0;
    for (const [oldest, value] of cache) {
      if (cache.size <= cacheLimit && characters <= cacheBudget) break;
      cache.delete(oldest);
      characters -= value?.length ?? 0;
    }
  }

  const batch = Effect.fnUntraced(function* (requests: readonly IconRequest[]) {
    const icons = yield* read(requests.map((request) => request.item)).pipe(Effect.option);
    if (
      icons._tag === "None" ||
      !Array.isArray(icons.value) ||
      icons.value.length !== requests.length
    )
      return [];
    const deferred: IconRequest[] = [];
    for (const [index, request] of requests.entries()) {
      const decoded = readIcon(icons.value[index]);
      if (Result.isFailure(decoded)) continue;
      const icon = decoded.success;
      if (icon.errorCode === "overBudget") deferred.push(request);
      else if (!icon.errorCode && icon.dataUrl) remember(request.key, icon.dataUrl);
      else if (icon.errorCode === "noIcon" || icon.errorCode === "iconTooLarge")
        remember(request.key, null);
    }
    return deferred;
  });

  const fill = Effect.fnUntraced(function* (requests: readonly IconRequest[]) {
    for (let start = 0; start < requests.length; start += batchSize) {
      let pending = requests.slice(start, start + batchSize);
      while (pending.length > 0) {
        const deferred = yield* batch(pending);
        if (deferred.length === pending.length) break;
        pending = deferred;
      }
    }
  });

  return function withIcons(entries: readonly AppIconEntry[]) {
    const keys = new Set(entries.map(({ icon }) => icon?.key));
    for (const [key, value] of cache) {
      if (keys.has(key)) continue;
      cache.delete(key);
      characters -= value?.length ?? 0;
    }
    const snapshot = () =>
      entries.map(({ app, icon }) => {
        const dataUrl = icon && cache.get(icon.key);
        return dataUrl ? { ...app, icon: dataUrl } : app;
      });
    const pending = entries.reduce<IconRequest[]>((missing, { icon }) => {
      if (icon && !cache.has(icon.key)) missing.push(icon);
      return missing;
    }, []);
    const initial = Stream.make(snapshot());
    return pending.length
      ? Stream.concat(initial, Stream.fromEffect(fill(pending).pipe(Effect.map(snapshot))))
      : initial;
  };
}
