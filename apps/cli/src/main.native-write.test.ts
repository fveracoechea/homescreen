import { expect, setDefaultTimeout, test } from "bun:test";
import { chmod, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

setDefaultTimeout(15_000);

const deviceKey = "SHA256:GyuAKqkgJD69AM+DOP6KBBAlw4EVqPGM+IjwgTx5c1k";
const otherKey = "SHA256:AyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
const categories = {
  homePromotion: "general",
  adCookie: "general",
  welcomeFeature: "general",
  sportsAlarm: "general",
  livePromotion: "option",
  webOSPromotionVideo: "option",
  promotionStreamer: "option",
  livePlus: "option",
  contentRecommendation: "other",
  automaticUpdate: "support",
};

const fakeSsh = String.raw`
const [host, command] = Bun.argv.slice(-2);
const root = process.env.HOMESCREEN_STATE_ROOT;
const device = Bun.file(root + "/device.json");
const state = await device.json();
const categories = ${JSON.stringify(categories)};
const key = "${deviceKey}";
const requiredOptions = ["StrictHostKeyChecking=yes", "BatchMode=yes",
  "ControlPath=none", "FingerprintHash=sha256", "RemoteCommand=none"];
if (host !== "simulated-tv" || !requiredOptions.every((option) => Bun.argv.includes(option))) {
  process.exit(90);
}
const writing = command.includes("/setSystemSettings");
const peer = writing && state.mode === "swapped-peer" ? "${otherKey}" : key;
if (writing) {
  const options = ["UserKnownHostsFile=none", "GlobalKnownHostsFile=none",
    "VerifyHostKeyDNS=no", "CheckHostIP=no", "NoHostAuthenticationForLocalhost=no"];
  const helper = Bun.argv.find((arg) => arg.startsWith("KnownHostsCommand="));
  const pin = /^KnownHostsCommand=\/bin\/sh -c '(.*)' -- %I %f %t %K$/.exec(helper)?.[1];
  const alias = Bun.argv.find((arg) => arg.startsWith("HostKeyAlias="))?.split("=")[1];
  if (!alias || !pin || !options.every((option) => Bun.argv.includes(option))) process.exit(92);
  const result = Bun.spawnSync(["/bin/sh", "-c", pin, "--", "HOSTNAME", peer, "ssh-ed25519", "test-key"]);
  if (result.exitCode !== 0 || result.stdout.toString() !== alias + " ssh-ed25519 test-key\n") {
    console.error("Host key verification failed.");
    process.exit(255);
  }
}
console.error("debug1: Server host key: ssh-ed25519 " + peer);
if (command === "exec id -u") {
  console.log("0");
  process.exit(0);
}
const rootCheck = 'test "$(id -u)" = 0 || exit 46; ';
const luna = "exec </dev/null luna-send -w 5000 -n 1 ";
if (command === rootCheck + luna + "-a org.webosbrew.hbchannel luna://org.webosbrew.hbchannel.service/getConfiguration '{}'") {
  console.log('{"returnValue":true,"root":true,"blockUpdates":false,"failsafe":false}');
  process.exit(0);
}
const settingsService = "luna://com.webos.settingsservice";
if (writing && command.includes("-m org.webosbrew.hbchannel.service")) {
  console.error("LUNASERVICE ERROR -1028: Attempted to register for a service name that already exists");
  process.exit(1);
}
if (writing && !command.includes("</dev/null")) process.exit(0);
const method = writing ? "setSystemSettings" : "getSystemSettings";
const start = rootCheck + luna + settingsService + "/" + method + " '";
if (!command.startsWith(start) || !command.endsWith("'")) process.exit(93);
const request = JSON.parse(command.slice(start.length, -1));
const [setting] = writing ? Object.keys(request.settings) : request.keys;
if (!Object.hasOwn(categories, setting)) process.exit(94);
const category = categories[setting];
if (!writing) {
  if (JSON.stringify(request) !== JSON.stringify({ category, keys: [setting] })) process.exit(95);
  console.log(JSON.stringify({
    returnValue: true, category: state.mode === "wrong-category" ? "other" : category,
    settings: { [setting]: state.values[setting] },
  }));
  process.exit(0);
}
const value = request.settings[setting];
if (JSON.stringify(request) !== JSON.stringify({ category, settings: { [setting]: value } })) process.exit(96);
if (value !== "on" && value !== "off") process.exit(97);
const journal = await Bun.file(root + "/recovery/recovery.json").json();
const journalName = { homePromotion: "promotions", automaticUpdate: "autoUpdate" }[setting] ?? setting;
const pending = journal.settings[journalName]?.pending;
if (journal.identity !== key || !pending || pending.before !== (state.values[setting] === "on") ||
  pending.target !== (value === "on")) process.exit(98);
state.writes.push([setting, value]);
if (state.mode !== "ack-only") state.values[setting] = value;
await Bun.write(device, JSON.stringify(state));
if (state.mode === "lost-reply") process.exit(255);
console.log('{"returnValue":true,"method":"setSystemSettings"}');
`;

type Setting = keyof typeof categories;
type Mode = "normal" | "swapped-peer" | "lost-reply" | "ack-only" | "wrong-category";

interface Device {
  mode: Mode;
  values: Partial<Record<Setting, string>>;
  writes: ReadonlyArray<readonly [Setting, string]>;
}

const authorize = ["--authorize-native-writes", deviceKey];

interface Fixture {
  readonly run: (
    command: string,
    ...flags: string[]
  ) => Promise<{ exitCode: number; stdout: string }>;
  readonly read: () => Promise<Device>;
  readonly save: (state: Device) => Promise<number>;
}

async function fixture(desired: string, exercise: (input: Fixture) => Promise<void>) {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-native-writes-"));
  try {
    const profile = join(directory, "profile.json");
    const ssh = join(directory, "ssh");
    const device = Bun.file(join(directory, "device.json"));
    await Bun.write(profile, desired);
    await Bun.write(ssh, `#!${process.execPath}\n${fakeSsh}`);
    await chmod(ssh, 0o700);
    const flock = Bun.which("flock");
    if (!flock) throw new Error("The CLI requires flock");
    await symlink(flock, join(directory, "flock"));
    const save = async (state: Device) => Bun.write(device, JSON.stringify(state));
    await save({
      mode: "normal",
      values: Object.fromEntries(Object.keys(categories).map((setting) => [setting, "on"])),
      writes: [],
    });
    const run = async (command: string, ...flags: string[]) => {
      const cli = Bun.spawn(
        [
          process.execPath,
          "--no-env-file",
          fileURLToPath(new URL("./main.ts", import.meta.url)),
          command,
          "--host",
          "simulated-tv",
          "--json",
          ...(command === "plan" || command === "apply" ? ["--profile", profile] : []),
          ...flags,
        ],
        {
          env: { PATH: directory, HOMESCREEN_STATE_ROOT: directory },
          stdout: "pipe",
          stderr: "pipe",
        },
      );
      const [exitCode, stdout, stderr] = await Promise.all([
        cli.exited,
        cli.stdout.text(),
        cli.stderr.text(),
      ]);
      expect(stdout + stderr).not.toContain(deviceKey);
      expect(stdout + stderr).not.toContain(otherKey);
      return { exitCode, stdout };
    };
    await exercise({ run, read: () => device.json(), save });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

const homePromotion = '{"version":1,"privacy":{"homePromotion":false}}';

test("the owner can apply and restore Home Promotion through the standalone CLI", () =>
  fixture(homePromotion, async ({ run, read }) => {
    expect(await run("plan")).toMatchObject({ exitCode: 0 });
    const disabled = { exitCode: 1, stdout: '{"error":"writes-disabled"}\n' };
    expect(await run("apply")).toEqual(disabled);
    expect(await run("apply", "--authorize-native-writes", otherKey)).toEqual(disabled);
    expect((await read()).writes).toEqual([]);
    expect(await run("apply", ...authorize)).toMatchObject({ exitCode: 0 });
    expect((await read()).writes).toEqual([["homePromotion", "off"]]);
    expect(await run("restore")).toEqual(disabled);
    expect(await run("restore", "--dry-run", ...authorize)).toMatchObject({ exitCode: 0 });
    expect((await read()).writes).toEqual([["homePromotion", "off"]]);
    expect(await run("restore", ...authorize)).toMatchObject({ exitCode: 0 });
    expect((await read()).writes).toEqual([
      ["homePromotion", "off"],
      ["homePromotion", "on"],
    ]);
  }));

test("the production adapter scopes all ten setters and leaves Homebrew and combined voice unbound", async () => {
  const profile = JSON.stringify({
    version: 1,
    privacy: {
      promotions: false,
      recommendations: false,
      contentRecognition: false,
      handsFreeVoice: false,
    },
    updates: { firmware: false },
  });
  await fixture(profile, async ({ run, read }) => {
    const plan = await run("plan");
    expect(plan.exitCode).toBe(0);
    expect(plan.stdout).toContain('"reason":"irreversible-side-effects"');
    expect(plan.stdout).toContain('"reason":"voice-not-separable"');
    expect(await run("apply", ...authorize)).toMatchObject({ exitCode: 0 });
    const applied = (await read()).writes;
    expect(applied).toHaveLength(10);
    expect(Object.fromEntries(applied)).toEqual(
      Object.fromEntries(Object.keys(categories).map((key) => [key, "off"])),
    );
    expect(await run("restore", ...authorize)).toMatchObject({ exitCode: 0 });
    const restored = (await read()).writes.slice(applied.length);
    expect(restored).toHaveLength(10);
    expect(Object.fromEntries(restored)).toEqual(
      Object.fromEntries(Object.keys(categories).map((key) => [key, "on"])),
    );
  });
});

test("a changed SSH peer is refused before dispatch even after precondition reads on the approved TV", () =>
  fixture(homePromotion, async ({ run, read, save }) => {
    expect(await run("plan")).toMatchObject({ exitCode: 0 });
    await save({ ...(await read()), mode: "swapped-peer" });
    const result = await run("apply", ...authorize);
    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stdout)).toMatchObject({ error: "write-unconfirmed" });
    expect((await read()).writes).toEqual([]);
  }));

test.each([
  [
    "ack-only",
    "unverified",
    "on",
    [
      ["homePromotion", "off"],
      ["homePromotion", "off"],
    ],
  ],
  ["lost-reply", "write-unconfirmed", "off", [["homePromotion", "off"]]],
] as const)(
  "the production CLI stops on %s and reconciles before continuing",
  (mode, error, value, attempted) =>
    fixture(
      '{"version":1,"privacy":{"homePromotion":false,"adCookie":false}}',
      async ({ run, read, save }) => {
        expect(await run("plan")).toMatchObject({ exitCode: 0 });
        await save({ ...(await read()), mode });
        const failed = await run("apply", ...authorize);
        expect(failed.exitCode).toBe(1);
        expect(JSON.parse(failed.stdout)).toMatchObject({
          error,
          progress: [{ status: "uncertain" }, { status: "untouched" }],
        });
        const interrupted = await read();
        expect(interrupted.values).toMatchObject({ homePromotion: value, adCookie: "on" });
        expect(interrupted.writes).toEqual([["homePromotion", "off"]]);
        await save({ ...interrupted, mode: "normal" });
        expect(await run("apply", ...authorize)).toMatchObject({ exitCode: 0 });
        expect((await read()).writes).toEqual([...attempted, ["adCookie", "off"]]);
        expect(await run("restore", ...authorize)).toMatchObject({ exitCode: 0 });
        expect((await read()).values).toMatchObject({ homePromotion: "on", adCookie: "on" });
      },
    ),
);

test.each(["wrong-category", "unexpected-value"] as const)(
  "a reviewed native setting becomes read-only after %s",
  (mode) =>
    fixture(homePromotion, async ({ run, read, save }) => {
      expect(await run("plan")).toMatchObject({ exitCode: 0 });
      const state = await read();
      await save(
        mode === "wrong-category"
          ? { ...state, mode }
          : { ...state, values: { ...state.values, homePromotion: "unknown" } },
      );
      expect(await run("apply", ...authorize)).toEqual({
        exitCode: 1,
        stdout: '{"error":"review-required"}\n',
      });
      const plan = await run("plan");
      expect(JSON.parse(plan.stdout)).toMatchObject({
        operations: [{ status: "unknown", operation: "skip" }],
      });
      expect(await run("apply", ...authorize)).toMatchObject({ exitCode: 0 });
      expect((await read()).writes).toEqual([]);
    }),
);
