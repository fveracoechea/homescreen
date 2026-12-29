import { expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const simulatedCli = `
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Effect, Equal, Layer, Redacted } from "effect";
import { Command } from "effect/cli";
import { createCommand } from "./command.ts";
import { WebOs, SettingWriteFailed } from "./modules/web-os/main.ts";

const [file, pause, ...args] = Bun.argv.slice(1);
const device = Redacted.make(pause === "wrong-tv" ? "wrong-device" : "private-process-simulation");
const pauseAt = async (point) => {
  if (pause !== point) return;
  console.log("paused");
  await Bun.sleep(60_000);
};
const setHomePromotion = ({ state, before, value }) => Effect.promise(async () => {
  if (state.value !== before) throw Error("Incorrect simulated write precondition");
  await pauseAt("before");
  await Bun.write(file, JSON.stringify({ ...state, value, writes: [...state.writes, value] }));
  await pauseAt("after");
});
const observeSetting = (setting) => Effect.promise(async () => {
  const state = await Bun.file(file).json();
  if (setting === "autoUpdate") return { device, observation: { status: "unsupported", reason: "not-supported" } };
  const value = state.settings ? state.settings[setting] : state.value;
  const observation = typeof value === "boolean" ? { status: "available", value } : value;
  return { device, observation };
});
const setSetting = (setting, { device: expected, before, value }) => Effect.gen(function* () {
  const state = yield* Effect.promise(() => Bun.file(file).json());
  if (!Equal.equals(device, expected)) throw Error("Wrong device");
  if (!state.settings) return yield* setHomePromotion({ state, before, value });
  if (state.settings[setting] !== before) throw Error("Incorrect simulated write precondition");
  const settings = { ...state.settings, [setting]: value };
  if (pause === "stale-second" && setting === "promotions") settings.adCookie = false;
  yield* Effect.promise(() => Bun.write(file, JSON.stringify({
    ...state,
    settings,
    writes: [...state.writes, [setting, value]],
  })));
  if (pause === "lose-second" && setting === "adCookie")
    return yield* new SettingWriteFailed({ reason: "write-unconfirmed" });
});
const cli = createCommand(() => Layer.mock(WebOs, {
  identify: Effect.succeed(device),
  observeUpdateProtection: () => Effect.succeed({
    softwareUpdateEnable: null, homebrewFlag: null, localHosts: "unknown", changedThisBoot: null,
  }),
  observeSetting,
  setSetting,
}));
Command.runWith(cli, { version: "0.0.0" })(args).pipe(Effect.provide(BunServices.layer), BunRuntime.runMain);
`;

function multiSettingCli(directory: string) {
  const profile = join(directory, "profile.json");
  const device = join(directory, "device.json");
  async function run(
    command: string[],
    flags: string[] = [],
    mode = "normal",
    stateDir = join(directory, "journal"),
  ) {
    const child = Bun.spawn(
      [
        process.execPath,
        "--no-env-file",
        "--eval",
        simulatedCli,
        device,
        mode,
        ...command,
        "--state-dir",
        stateDir,
        "--json",
        ...flags,
      ],
      {
        cwd: fileURLToPath(new URL("./", import.meta.url)),
        stdout: "pipe",
        stderr: "pipe",
        timeout: 4_000,
      },
    );
    const [exit, out, error] = await Promise.all([
      child.exited,
      child.stdout.text(),
      child.stderr.text(),
    ]);
    return { exit, out, error };
  }

  return { run, profile, device };
}

test("the conservative privacy profile previews native settings and restores first originals across CLI processes", async () => {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-privacy-recovery-"));
  const { run, profile, device } = multiSettingCli(directory);
  const flags = ["--profile", profile];
  const settings = {
    promotions: true,
    adCookie: true,
    livePlus: false,
    welcomeFeature: false,
    sportsAlarm: { status: "unsupported", reason: "not-supported" },
    livePromotion: true,
    webOSPromotionVideo: { status: "unknown", reason: "invalid-response" },
    promotionStreamer: false,
    contentRecommendation: true,
    handsFreeVoice: { status: "unsupported", reason: "voice-not-separable" },
    agreements: "accepted",
    combinedVoice: "on",
  };
  try {
    await Bun.write(
      profile,
      Bun.file(new URL("../examples/conservative-privacy.json", import.meta.url)),
    );
    await Bun.write(device, JSON.stringify({ settings, writes: [] }));
    const plan = await run(["plan"], flags);
    expect(plan.exit).toBe(0);
    expect(JSON.parse(plan.out)).toMatchObject({
      blocked: false,
      operations: [
        { setting: "privacy.promotions", status: "change-required" },
        { setting: "privacy.adCookie", status: "change-required" },
        { setting: "privacy.livePlus", status: "compliant" },
        { setting: "privacy.welcomeFeature", status: "compliant" },
        { setting: "privacy.sportsAlarm", status: "unsupported" },
        { setting: "privacy.livePromotion", status: "change-required" },
        { setting: "privacy.webOSPromotionVideo", status: "unknown" },
        { setting: "privacy.promotionStreamer", status: "compliant" },
        { setting: "privacy.contentRecommendation", status: "change-required" },
        { setting: "privacy.handsFreeVoice", status: "unsupported", reason: "voice-not-separable" },
      ],
    });
    expect(await Bun.file(device).json()).toEqual({ settings, writes: [] });

    const apply = await run(["apply"], flags);
    expect(apply.exit).toBe(0);
    const appliedSettings = {
      ...settings,
      promotions: false,
      adCookie: false,
      livePromotion: false,
      contentRecommendation: false,
    };
    const writes = [
      ["promotions", false],
      ["adCookie", false],
      ["livePromotion", false],
      ["contentRecommendation", false],
    ];
    expect(await Bun.file(device).json()).toEqual({ settings: appliedSettings, writes });

    await Bun.write(
      device,
      JSON.stringify({ settings: { ...appliedSettings, promotions: true }, writes }),
    );
    const status = await run(["status"]);
    expect(status.exit).toBe(0);
    expect(JSON.parse(status.out)).toMatchObject({
      operations: [
        { setting: "privacy.promotions", status: "drift", current: true, desired: false },
        { status: "compliant" },
        { status: "compliant" },
        { status: "compliant" },
        { status: "unsupported" },
        { status: "compliant" },
        { status: "unknown" },
        { status: "compliant" },
        { status: "compliant" },
        { status: "unsupported" },
      ],
    });
    expect((await run(["plan"], flags)).exit).toBe(0);
    expect((await run(["apply"], flags)).exit).toBe(0);
    const preview = await run(["restore"], ["--dry-run"]);
    expect(preview.exit).toBe(0);
    expect(JSON.parse(preview.out)).toMatchObject({
      operations: [
        { setting: "privacy.promotions", original: true },
        { setting: "privacy.adCookie", original: true },
        { setting: "privacy.livePromotion", original: true },
        { setting: "privacy.contentRecommendation", original: true },
      ],
    });
    expect((await run(["restore"])).exit).toBe(0);
    expect(await Bun.file(device).json()).toEqual({
      settings,
      writes: [
        ...writes,
        ["promotions", false],
        ["promotions", true],
        ["adCookie", true],
        ["livePromotion", true],
        ["contentRecommendation", true],
      ],
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test.each(["apply", "restore"])(
  "a restarted CLI can %s after losing change two of three",
  async (recovery) => {
    const directory = await mkdtemp(join(tmpdir(), "homescreen-multi-recovery-"));
    const { run, profile, device } = multiSettingCli(directory);
    try {
      await Bun.write(
        profile,
        '{"version":1,"privacy":{"homePromotion":false,"adCookie":false,"livePlus":false}}',
      );
      await Bun.write(
        device,
        '{"settings":{"promotions":true,"adCookie":true,"livePlus":true,"unrelated":"keep"},"writes":[]}',
      );
      const flags = ["--profile", profile];
      expect(await run(["plan"], flags)).toMatchObject({ exit: 0, error: "" });
      const failure = await run(["apply"], flags, "lose-second");
      expect(failure.exit).toBe(1);
      expect(JSON.parse(failure.out)).toEqual({
        error: "write-unconfirmed",
        progress: [
          { setting: "privacy.promotions", status: "verified" },
          { setting: "privacy.adCookie", status: "uncertain" },
          { setting: "privacy.livePlus", status: "untouched" },
        ],
      });
      expect(await Bun.file(device).json()).toMatchObject({
        settings: {
          promotions: false,
          adCookie: false,
          livePlus: true,
          unrelated: "keep",
        },
      });
      expect(await run([recovery], recovery === "apply" ? flags : [])).toMatchObject({
        exit: 0,
        error: "",
      });
      expect(await Bun.file(device).json()).toEqual(
        recovery === "apply"
          ? {
              settings: { promotions: false, adCookie: false, livePlus: false, unrelated: "keep" },
              writes: [
                ["promotions", false],
                ["adCookie", false],
                ["livePlus", false],
              ],
            }
          : {
              settings: { promotions: true, adCookie: true, livePlus: true, unrelated: "keep" },
              writes: [
                ["promotions", false],
                ["adCookie", false],
                ["promotions", true],
                ["adCookie", true],
              ],
            },
      );
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
);

test("a precondition that changes during execution invalidates the remaining reviewed Plan", async () => {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-stale-recovery-"));
  const { run, profile, device } = multiSettingCli(directory);
  const flags = ["--profile", profile];
  try {
    await Bun.write(
      profile,
      '{"version":1,"privacy":{"homePromotion":false,"adCookie":false,"livePlus":false}}',
    );
    await Bun.write(
      device,
      '{"settings":{"promotions":true,"adCookie":true,"livePlus":true},"writes":[]}',
    );
    expect((await run(["plan"], flags)).exit).toBe(0);
    const failure = await run(["apply"], flags, "stale-second");
    expect(failure.exit).toBe(1);
    expect(JSON.parse(failure.out)).toEqual({
      error: "stale-precondition",
      progress: [
        { setting: "privacy.promotions", status: "verified" },
        { setting: "privacy.adCookie", status: "untouched" },
        { setting: "privacy.livePlus", status: "untouched" },
      ],
    });
    await Bun.write(
      device,
      '{"settings":{"promotions":false,"adCookie":true,"livePlus":true},"writes":[["promotions",false]]}',
    );
    expect(await run(["apply"], flags)).toMatchObject({
      exit: 1,
      out: '{"error":"review-required"}\n',
    });
    expect((await run(["plan"], flags)).exit).toBe(0);
    expect((await run(["apply"], flags)).exit).toBe(0);
    expect(await Bun.file(device).json()).toMatchObject({
      writes: [
        ["promotions", false],
        ["adCookie", false],
        ["livePlus", false],
      ],
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("status distinguishes Drift from a revised profile, unsupported, unknown and conflicting observations", async () => {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-drift-"));
  const { run, profile, device } = multiSettingCli(directory);
  const flags = ["--profile", profile];
  try {
    await Bun.write(
      profile,
      '{"version":1,"privacy":{"homePromotion":{"value":false,"required":true},"adCookie":true,"livePlus":false}}',
    );
    await Bun.write(
      device,
      '{"settings":{"promotions":true,"adCookie":false,"livePlus":false},"writes":[]}',
    );
    expect((await run(["plan"], flags)).exit).toBe(0);
    expect((await run(["apply"], flags)).exit).toBe(0);
    expect(JSON.parse((await run(["status"])).out)).toMatchObject({
      operations: [{ status: "compliant" }, { status: "compliant" }, { status: "compliant" }],
    });
    await Bun.write(
      profile,
      '{"version":1,"privacy":{"homePromotion":true,"adCookie":true,"livePlus":false}}',
    );
    expect(JSON.parse((await run(["status"], flags)).out)).toMatchObject({
      operations: [
        { status: "change-required", current: false, desired: true },
        { status: "compliant" },
        { status: "compliant" },
      ],
    });
    await Bun.write(
      device,
      JSON.stringify({
        settings: {
          promotions: true,
          adCookie: { status: "unsupported", reason: "not-supported" },
          livePlus: { status: "unknown", reason: "read-failed" },
        },
        writes: [],
      }),
    );
    const status = await run(["status"]);
    expect(status.exit).toBe(1);
    expect(JSON.parse(status.out)).toMatchObject({
      blocked: true,
      operations: [
        { status: "drift", blocked: true, current: true, desired: false },
        { status: "unsupported", blocked: false },
        { status: "unknown", blocked: false },
      ],
    });
    await Bun.write(
      device,
      '{"settings":{"promotions":true,"adCookie":true,"livePlus":{"status":"conflict","reason":"conflicting-values"}},"writes":[]}',
    );
    const conflict = await run(["status"]);
    expect(conflict.exit).toBe(1);
    expect(JSON.parse(conflict.out)).toMatchObject({
      operations: [
        { status: "drift" },
        { status: "compliant" },
        { status: "conflict", operation: "skip", blocked: true },
      ],
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("portable recovery restores first originals and only managed fields in a fresh CLI process", async () => {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-portable-recovery-"));
  const { run, profile, device } = multiSettingCli(directory);
  const flags = ["--profile", profile];
  const backup = join(directory, "backup.json");
  const modified = join(directory, "modified.json");
  const fresh = join(directory, "fresh");
  const from = ["--from", backup];
  try {
    await Bun.write(profile, '{"version":1,"privacy":{"homePromotion":false,"adCookie":true}}');
    await Bun.write(
      device,
      '{"settings":{"promotions":true,"adCookie":false,"livePlus":true,"unrelated":"initial"},"writes":[]}',
    );
    expect((await run(["plan"], flags)).exit).toBe(0);
    expect((await run(["apply"], flags)).exit).toBe(0);
    expect((await run(["apply"], flags)).exit).toBe(0);
    expect(await Bun.file(device).json()).toMatchObject({
      writes: [
        ["promotions", false],
        ["adCookie", true],
      ],
    });
    await Bun.write(profile, '{"version":1,"privacy":{"homePromotion":true}}');
    expect((await run(["plan"], flags)).exit).toBe(0);
    expect((await run(["apply"], flags)).exit).toBe(0);
    await Bun.write(
      device,
      '{"settings":{"promotions":false,"adCookie":true,"livePlus":false,"unrelated":"later edit"},"writes":[]}',
    );
    expect((await run(["apply"], flags)).exit).toBe(1);
    expect((await run(["plan"], flags)).exit).toBe(0);
    expect((await run(["apply"], flags)).exit).toBe(0);
    expect(await Bun.file(device).json()).toMatchObject({ writes: [["promotions", true]] });
    await Bun.write(
      device,
      '{"settings":{"promotions":false,"adCookie":true,"livePlus":false,"unrelated":"later edit"},"writes":[]}',
    );

    const output = await run(["recovery", "export"], ["--output", backup]);
    expect(output).toEqual({ exit: 0, out: '{"status":"exported"}\n', error: "" });
    expect((await stat(backup)).mode & 0o777).toBe(0o600);
    const originalBackup = await Bun.file(backup).text();
    expect(await run(["recovery", "export"], ["--output", backup])).toMatchObject({ exit: 1 });
    expect(await Bun.file(backup).text()).toBe(originalBackup);
    const preview = await run(["restore"], [...from, "--dry-run"], "normal", fresh);
    expect(preview.exit).toBe(0);
    expect(preview.out).not.toContain("private");
    expect(JSON.parse(preview.out)).toMatchObject({
      dryRun: true,
      defaultHome: "separate",
      operations: [
        {
          setting: "privacy.promotions",
          current: false,
          original: true,
          status: "change-required",
        },
        { setting: "privacy.adCookie", current: true, original: false, status: "change-required" },
      ],
    });
    expect(await Bun.file(join(fresh, "recovery.json")).exists()).toBe(false);
    expect(await run(["restore"], from, "wrong-tv", fresh)).toMatchObject({
      exit: 1,
      out: '{"error":"wrong-device"}\n',
    });
    await writeFile(modified, originalBackup.replace('"version":1', '"version":99'), {
      mode: 0o600,
    });
    expect(await run(["restore"], ["--from", modified], "normal", fresh)).toMatchObject({
      exit: 1,
      out: '{"error":"invalid-backup"}\n',
    });
    await Bun.write(modified, originalBackup.replace('"adCookie":', '"unrecognizedSetting":'));
    expect(await run(["restore"], ["--from", modified], "normal", fresh)).toMatchObject({
      exit: 1,
      out: '{"error":"invalid-backup"}\n',
    });
    expect(await Bun.file(device).json()).toMatchObject({ writes: [] });
    expect(await run(["restore"], from, "normal", fresh)).toMatchObject({ exit: 0, error: "" });
    expect(await run(["restore"], [], "normal", fresh)).toMatchObject({ exit: 0, error: "" });
    expect(await Bun.file(device).json()).toEqual({
      settings: { promotions: true, adCookie: false, livePlus: false, unrelated: "later edit" },
      writes: [
        ["promotions", true],
        ["adCookie", false],
      ],
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("the first original remains restorable from a version-one Recovery Journal", async () => {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-legacy-recovery-"));
  const { run, device } = multiSettingCli(directory);
  const journal = join(directory, "journal");
  try {
    await Bun.write(device, '{"value":false,"writes":[],"unrelated":"keep"}');
    await mkdir(journal, { mode: 0o700 });
    await writeFile(
      join(journal, "recovery.json"),
      '{"version":1,"identity":"private-process-simulation","review":null,"homePromotion":{"original":true,"verified":null,"pending":{"action":"apply","before":true,"target":false}}}',
      { mode: 0o600 },
    );
    expect(await run(["restore"])).toMatchObject({ exit: 0, error: "" });
    expect(await run(["restore"])).toMatchObject({ exit: 0, error: "" });
    expect(await Bun.file(device).json()).toEqual({
      value: true,
      writes: [true],
      unrelated: "keep",
    });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test.each([
  ["before", true, []],
  ["after", false, [false]],
] as const)(
  "a fresh CLI recovers after its writer process is killed %s the simulated write",
  async (pause, value, writes) => {
    const directory = await mkdtemp(join(tmpdir(), "homescreen-recovery-process-"));
    const state = join(directory, "device.json");
    const profile = join(directory, "profile.json");
    const start = (mode: string, command: string) =>
      Bun.spawn(
        [
          process.execPath,
          "--no-env-file",
          "--eval",
          simulatedCli,
          state,
          mode,
          command,
          "--state-dir",
          join(directory, "journal"),
          ...(command === "restore" ? [] : ["--profile", profile]),
          "--json",
        ],
        {
          cwd: fileURLToPath(new URL("./", import.meta.url)),
          stdout: "pipe",
          stderr: "pipe",
          timeout: 4_000,
        },
      );
    async function run(command: string) {
      const child = start("never", command);
      const [exit, out, error] = await Promise.all([
        child.exited,
        child.stdout.text(),
        child.stderr.text(),
      ]);
      return { exit, out, error };
    }

    try {
      await Bun.write(profile, '{"version":1,"privacy":{"homePromotion":false}}');
      await Bun.write(state, '{"value":true,"writes":[],"unrelated":"retained"}');
      expect(await run("plan")).toMatchObject({ exit: 0, error: "" });
      const writer = start(pause, "apply");
      try {
        const reader = writer.stdout.getReader();
        const ready = await reader.read();
        reader.releaseLock();
        expect(new TextDecoder().decode(ready.value)).toContain("paused");
        expect(await Bun.file(state).json()).toEqual({ value, writes, unrelated: "retained" });
        expect(await run("apply")).toMatchObject({ exit: 1, out: '{"error":"locked"}\n' });
      } finally {
        writer.kill("SIGKILL");
        await writer.exited;
      }
      expect(await run("apply")).toMatchObject({ exit: 0, error: "" });
      expect(await Bun.file(state).json()).toEqual({
        value: false,
        writes: [false],
        unrelated: "retained",
      });
      expect(await run("restore")).toMatchObject({ exit: 0, error: "" });
      expect(await Bun.file(state).json()).toEqual({
        value: true,
        writes: [false, true],
        unrelated: "retained",
      });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
);
