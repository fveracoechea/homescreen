import { Effect, Equal, Option, Schema } from "effect";
import { Ssh, type SshProbe, type SshShape } from "../ssh/main";
import { membershipRange } from "./block-list-members";
import { InspectionFailed, SettingWriteFailed } from "./errors";
import type { SettingChange, WebOsShape } from "./main";
import {
  BlockListDocument,
  PromotionalListKind,
  PromotionalMembership,
  PromotionalTarget,
  Region,
  type PromotionalSetting,
} from "./promotional-schemas";
import { AppId, LunaFailure, type SettingObservation } from "./schemas";

const { promotionalListDirectories } = Ssh;

const targets = {
  advertisingApp: "com.webos.app.adapp",
  brandShop: "com.webos.app.brandshop",
  storeDemo: "com.webos.app.store-demo",
  syncDemo: "com.webos.app.sync-demo",
} satisfies Record<typeof PromotionalTarget.Type, string>;

const listKeys = {
  application: "blocked_applist",
  system: "blocked_system_applist",
} as const;

type ListKind = typeof PromotionalListKind.Type;

interface BlockList {
  readonly region: string;
  readonly path: string;
  readonly source: string;
  readonly range: { readonly start: number; readonly end: number };
  readonly members: readonly string[];
}

const parseMembers = Schema.decodeUnknownOption(Schema.Array(AppId));
const inventoryFailure = Schema.decodeOption(Schema.fromJsonString(LunaFailure));
const decodeInventory = Schema.decodeOption(
  Schema.fromJsonString(
    Schema.Struct({
      returnValue: Schema.Literal(true),
      apps: Schema.Array(Schema.Struct({ id: AppId })),
    }),
  ),
);
const invalid = { status: "conflict", reason: "invalid-block-lists" } as const;
const ambiguous = { status: "conflict", reason: "ambiguous-block-lists" } as const;
const missing = { status: "unsupported", reason: "missing-block-list" } as const;
const notInstalled = { status: "unsupported", reason: "app-not-installed" } as const;

function decodeList(path: string, source: string) {
  const kind = PromotionalListKind.literals.find((kind) =>
    path.startsWith(`${promotionalListDirectories[kind]}/`),
  );
  if (!kind || !path.endsWith(".json")) return null;
  const region = path.slice(promotionalListDirectories[kind].length + 1, -5);
  if (!Schema.is(Region)(region)) return null;
  const document = Schema.decodeOption(BlockListDocument)(source);
  if (Option.isNone(document)) return null;
  const key = listKeys[kind];
  const members = parseMembers(document.value[key]);
  if (Option.isNone(members)) return null;
  if (new Set(members.value).size !== members.value.length) return null;
  const range = membershipRange(source, key);
  if (!range) return null;
  return { kind, list: { region, path, source, range, members: members.value } };
}

function decodeLists(stdout: string) {
  const [prefix, ...records] = stdout.split("\x1e");
  if (prefix !== "") return { failure: invalid };
  const lists = new Map<ListKind, BlockList>();
  let region: string | null = null;
  for (const record of records) {
    const [path, source, extra] = record.split("\x1f");
    if (!path || !source || extra !== undefined) return { failure: invalid };
    const decoded = decodeList(path, source);
    if (!decoded) return { failure: invalid };
    if (lists.has(decoded.kind) || (region !== null && region !== decoded.list.region))
      return { failure: ambiguous };
    region = decoded.list.region;
    lists.set(decoded.kind, decoded.list);
  }
  return { lists, region };
}

function membershipName(
  kind: ListKind,
  target: typeof PromotionalTarget.Type,
  region: string | null,
): PromotionalSetting {
  return `applications.${kind}.${target}.${region ?? "-"}`;
}

export function makePromotionalApps(ssh: SshShape) {
  const read = Effect.fn("WebOs.readPromotionalAppProbe")(function* (probe: SshProbe) {
    const reply = yield* ssh.read(probe).pipe(
      Effect.mapError(
        ({ reason }) =>
          new InspectionFailed({
            reason: reason === "output-limit" ? "invalid-response" : reason,
          }),
      ),
    );
    if (reply.exitCode === 46)
      return yield* new InspectionFailed({ reason: "insufficient-access" });
    if (!reply.hostKey) return yield* new InspectionFailed({ reason: "device-identity" });
    return { ...reply, hostKey: reply.hostKey };
  });

  const readLayout = Effect.gen(function* () {
    const blocks = yield* read("promotionalBlockLists");
    const layout = blocks.exitCode === 0 ? decodeLists(blocks.stdout) : { failure: invalid };
    if (layout.failure || layout.lists.size === 0) {
      return { ...layout, device: blocks.hostKey, installed: new Set<string>() };
    }
    let inventory = yield* read("promotionalInventory");
    const failure = inventoryFailure(inventory.stdout);
    if (
      Option.isSome(failure) &&
      /unknown service|service does not exist|unknown method/i.test(failure.value.errorText ?? "")
    ) {
      if (!Equal.equals(blocks.hostKey, inventory.hostKey))
        return yield* new InspectionFailed({ reason: "device-identity" });
      inventory = yield* read("promotionalInventoryFallback");
    }
    if (!Equal.equals(blocks.hostKey, inventory.hostKey))
      return yield* new InspectionFailed({ reason: "device-identity" });
    const apps = decodeInventory(inventory.stdout);
    if (inventory.exitCode !== 0 || Option.isNone(apps))
      return yield* new InspectionFailed({ reason: "invalid-response" });
    return {
      ...layout,
      device: blocks.hostKey,
      installed: new Set(apps.value.apps.map(({ id }) => id)),
    };
  });

  const observe = Effect.fn("WebOs.observePromotionalApps")(function* () {
    const layout = yield* readLayout;
    const observations = PromotionalListKind.literals.flatMap((kind) =>
      PromotionalTarget.literals.map((target) => {
        const setting = membershipName(kind, target, layout.region ?? null);
        const list = layout.lists?.get(kind);
        const app = targets[target];
        const observation: typeof SettingObservation.Type =
          layout.failure ??
          (!list
            ? missing
            : layout.installed.has(app)
              ? { status: "available", value: list.members.includes(app) }
              : notInstalled);
        return { setting, observation };
      }),
    );
    return { device: layout.device, observations };
  });

  const write = ssh.compareAndSwapPromotionalList;
  const update = Effect.fn("WebOs.setPromotionalMembership")(function* (
    setting: PromotionalSetting,
    change: SettingChange,
  ) {
    const { device, before, value } = change;
    const failed = new SettingWriteFailed({ reason: "write-unconfirmed" });
    const address = Schema.decodeOption(PromotionalMembership)(setting);
    if (!write || Option.isNone(address)) return yield* failed;
    const [, kind, , target, , region] = address.value;
    const layout = yield* readLayout.pipe(Effect.mapError(() => failed));
    const list = layout.lists?.get(kind);
    const app = targets[target];
    if (
      !Equal.equals(layout.device, device) ||
      list?.region !== region ||
      !layout.installed.has(app)
    )
      return yield* failed;
    if (list.members.includes(app) !== before || before === value) return yield* failed;
    const members = value ? [...list.members, app] : list.members.filter((entry) => entry !== app);
    const after =
      list.source.slice(0, list.range.start) +
      JSON.stringify(members) +
      list.source.slice(list.range.end);
    yield* write({ device, path: list.path, before: list.source, after }).pipe(
      Effect.mapError(() => failed),
    );
  });

  return {
    observePromotionalApps: observe(),
    ...(write ? { setPromotionalMembership: update } : {}),
  } satisfies Pick<WebOsShape, "observePromotionalApps" | "setPromotionalMembership">;
}
