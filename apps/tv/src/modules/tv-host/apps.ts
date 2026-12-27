import { Effect, Schema, Stream } from "effect";
import appInfo from "../../../webos/appinfo.json";
import { appIcons, type AppIconEntry, type IconRequest } from "./app-icons";
import { homeChooserFailure, TvHostError } from "./errors";
import type { HomeInfo, RequestInput } from "./native";

const appId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9._-]{1,128}$/));
const iconPaths = {
  icon: Schema.optionalKey(Schema.String),
  largeIcon: Schema.optionalKey(Schema.String),
};
const app = Schema.Struct({
  id: appId,
  title: Schema.optionalKey(Schema.String),
  systemApp: Schema.optionalKey(Schema.Boolean),
  visible: Schema.optionalKey(Schema.Boolean),
  version: Schema.optionalKey(Schema.String),
  ...iconPaths,
});
const launchPoint = Schema.Struct({
  id: appId,
  launchPointId: Schema.optionalKey(Schema.String),
  title: Schema.optionalKey(Schema.String),
  lptype: Schema.optionalKey(Schema.String),
  ...iconPaths,
});
const decodeApps = Schema.decodeUnknownEffect(Schema.Array(app));
const decodeLaunchPoints = Schema.decodeUnknownEffect(Schema.Array(launchPoint));

export interface InstalledApp {
  readonly appId: string;
  readonly name: string;
  readonly classification: "installed" | "system" | "unknown";
  readonly homeShortcut?: true;
  readonly icon?: string;
}

export interface InstalledAppsSnapshot {
  readonly apps: readonly InstalledApp[];
  readonly installedIds: ReadonlySet<string>;
  readonly shortcutsKnown: boolean;
}

interface InstalledAppsInput {
  homeInfo: Effect.Effect<HomeInfo, TvHostError>;
  request(input: RequestInput): Effect.Effect<Record<string, unknown>, TvHostError>;
  subscribe(input: RequestInput): Stream.Stream<Record<string, unknown>, TvHostError>;
}

const homeChooser = "luna://org.webosbrew.homechooser.service";
const invalidResponse = () => new TvHostError({ reason: "InvalidResponse" });

interface Lists {
  apps?: readonly (typeof app.Type)[];
  points?: readonly (typeof launchPoint.Type)[];
}

function defaultPoints(points: Lists["points"]) {
  const byApp = new Map<string, typeof launchPoint.Type>();
  for (const point of points ?? []) {
    const isDefault =
      point.lptype === "default" ||
      (point.lptype === undefined && point.launchPointId === `${point.id}_default`);
    if (isDefault && !byApp.has(point.id)) byApp.set(point.id, point);
  }
  return byApp;
}

interface AppMetadata {
  app: typeof app.Type;
  point: typeof launchPoint.Type | undefined;
  version: number;
}

function iconFor(metadata: AppMetadata): IconRequest | undefined {
  const { app, point } = metadata;
  const appSize = app.largeIcon ? "largeIcon" : "icon";
  if (app[appSize]) {
    return {
      key: JSON.stringify([app.id, app.version, appSize, app[appSize]]),
      item: { id: app.id, size: appSize },
    };
  }
  const pointSize = point?.largeIcon ? "largeIcon" : "icon";
  if (point?.launchPointId && point[pointSize]) {
    return {
      key: JSON.stringify([point.launchPointId, pointSize, point[pointSize]]),
      item: { launchPointId: point.launchPointId, size: pointSize },
    };
  }
}

function launchable(metadata: AppMetadata): InstalledApp | undefined {
  const { app, point, version } = metadata;
  const name = point?.title?.trim() || app.title?.trim();
  const system = version >= 3 ? app.systemApp : undefined;
  if (!name || (version >= 2 && app.visible !== true && !point && system !== false)) return;
  return {
    appId: app.id,
    name,
    classification: system === false ? "installed" : system === true ? "system" : "unknown",
    ...(point ? { homeShortcut: true } : {}),
  };
}

function visibleApps(lists: Lists, version: number) {
  const byApp = defaultPoints(lists.points);
  const visible = new Map<string, AppIconEntry>();
  for (const app of lists.apps ?? []) {
    if (app.id === appInfo.id || app.visible === false || visible.has(app.id)) continue;
    const metadata = { app, point: byApp.get(app.id), version };
    const discovered = launchable(metadata);
    if (!discovered) continue;
    const icon = version >= 2 ? iconFor(metadata) : undefined;
    visible.set(app.id, icon ? { app: discovered, icon } : { app: discovered });
  }
  return [...visible.values()];
}

function appLists(input: InstalledAppsInput, version: number) {
  const uri = `${homeChooser}/listApps`;
  const replies =
    version >= 2
      ? input.subscribe({ uri, parameters: { subscribe: true } })
      : Stream.fromEffect(input.request({ uri, parameters: {} }));
  const apps = replies.pipe(
    Stream.mapEffect(
      Effect.fnUntraced(function* (reply) {
        if (reply.returnValue !== true) return yield* homeChooserFailure(reply);
        const apps = yield* decodeApps(reply.apps).pipe(Effect.mapError(invalidResponse));
        return { apps } satisfies Lists;
      }),
    ),
  );
  if (version < 2) return apps;
  const points = input
    .subscribe({ uri: `${homeChooser}/listLaunchPoints`, parameters: { subscribe: true } })
    .pipe(
      Stream.mapEffect(
        Effect.fnUntraced(function* (reply) {
          if (reply.returnValue !== true) return yield* homeChooserFailure(reply);
          const points = yield* decodeLaunchPoints(reply.launchPoints).pipe(
            Effect.mapError(invalidResponse),
          );
          return { points } satisfies Lists;
        }),
      ),
    );
  return Stream.merge(apps, points);
}

export function installedApps(input: InstalledAppsInput) {
  const withIcons = appIcons(
    Effect.fnUntraced(function* (items) {
      const reply = yield* input.request({ uri: `${homeChooser}/getIcons`, parameters: { items } });
      if (reply.returnValue !== true) return yield* homeChooserFailure(reply);
      return reply.icons;
    }),
  );
  return Stream.unwrap(
    Effect.gen(function* () {
      const info = yield* input.homeInfo;
      const version = info.apiVersion ?? 0;
      if (version < 1) return yield* new TvHostError({ reason: "HomeChooserApiUnsupported" });
      if (!info.root || !info.permitted) return yield* new TvHostError({ reason: "RequestDenied" });
      return appLists(input, version).pipe(
        Stream.scan(
          (): Lists => ({}),
          (lists, update) => ({ ...lists, ...update }),
        ),
        Stream.filter(
          (lists) => lists.apps !== undefined && (version < 2 || lists.points !== undefined),
        ),
        Stream.map((lists) => ({
          entries: visibleApps(lists, version),
          ids: lists.apps?.map(({ id }) => id),
        })),
        Stream.changesWith((previous, next) => JSON.stringify(previous) === JSON.stringify(next)),
        Stream.switchMap(({ entries, ids }) => {
          const installedIds = new Set(ids);
          return withIcons(entries).pipe(
            Stream.map((apps): InstalledAppsSnapshot => ({
              apps,
              installedIds,
              shortcutsKnown: version >= 2,
            })),
          );
        }),
      );
    }),
  );
}
