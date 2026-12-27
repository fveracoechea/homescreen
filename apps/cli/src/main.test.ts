import { expect, test } from "bun:test";
import { chmod, mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const fakeSsh = `
import { appendFileSync } from "node:fs";
const [host, probe] = Bun.argv.slice(-2);
if (host === "batched-settings")
  appendFileSync(Bun.env.HOMESCREEN_STATE_ROOT + "/probes.log", probe + "\\n");
if (!Bun.argv.includes("StrictHostKeyChecking=yes") || !Bun.argv.includes("BatchMode=yes")) {
  process.exit(90);
}
const fail = (message, code) => {
  console.error(message);
  process.exit(code);
};
if (host === "untrusted") fail("Host key verification failed. private-192.0.2.15", 255);
if (host === "unreachable") fail("ssh: connect to host 192.0.2.15 port 22: Connection refused", 255);
if (host === "unauthorized") fail("root@192.0.2.15: Permission denied (publickey).", 255);
if (probe.includes("luna-send ") && !probe.includes("</dev/null")) process.exit(0);
if (probe.includes("/getSystemInfo") && probe.includes("-m org.webosbrew.hbchannel.service")) {
  fail("LUNASERVICE ERROR -1028: Attempted to register for a service name that already exists", 1);
}

const memoryProbe = probe === "exec cat /proc/meminfo";
if (Bun.argv.includes("FingerprintHash=sha256") && host !== "no-fingerprint" &&
    !(memoryProbe && host === "missing-metric-key")) {
  const fingerprint =
    (host === "wrong-boot-key" && probe.endsWith("/boot_id")) ||
      (memoryProbe && host === "wrong-metric-key")
      ? "AyAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"
      : "GyuAKqkgJD69AM+DOP6KBBAlw4EVqPGM+IjwgTx5c1k";
  console.error("debug1: Server host key: ssh-ed25519 SHA256:" + fingerprint);
}
if (probe === "exec id -u") {
  console.log(host === "non-root" ? "1000" : "0");
} else if (probe === "exec cat /proc/meminfo") {
  if (host === "partial-metrics") console.log("MemFree: 12345 kB");
  else console.log("MemFree: 12345 kB\\nMemAvailable: " + (host === "after-cleanup" ? 360448 : 327680) +
    " kB\\nSwapTotal: 614400 kB\\nSwapFree: 327680 kB");
} else if (probe === "exec cat /proc/uptime") {
  console.log(host === "partial-metrics" ? "" : "320.50 100.12");
} else if (probe === 'test "$(id -u)" = 0 || exit 46; exec cat /proc/sys/kernel/random/boot_id') {
  if (!Bun.argv.includes("FingerprintHash=sha256")) process.exit(93);
  console.log(host === "unknown-boot"
    ? "private-invalid-boot"
    : host === "before-reboot"
      ? "1a5cb040-9775-4e85-a955-53689ad26b51"
      : "9aeb5be1-3ac2-4620-a2b9-c309f1f0c960");
} else if (probe === "exec df -kP /var /media") {
  console.log("Filesystem 1024-blocks Used Available Capacity Mounted on\\n" +
    "/dev/private-a 1000000 100000 512000 20% /var\\n" +
    "/dev/private-b 4200000 100000 4194304 10% /media");
} else if (probe === "exec ps -e -o pid=") {
  console.log(host === "partial-metrics" ? "" : "    1\\n   99\\n 3012");
} else if (probe.includes("/running")) {
  if (host === "partial-metrics") fail("private-app-manager-error", 1);
  console.log(JSON.stringify({ returnValue: true, running: [{ id: "private-app", processid: "99" }] }));
} else if (probe.includes("/getPreloadPolicy")) {
  console.log(JSON.stringify({
    returnValue: true,
    applications: [{ id: "private-app", isEnabled: host !== "after-cleanup", isAllowed: true }],
  }));
} else if (probe.includes("/getSystemInfo")) {
  console.log(JSON.stringify({
    returnValue: true,
    modelName: "OLED77C3PUA",
    firmwareVersion: "43.22.04",
    sdkVersion: "11.2.0",
    serialNumber: "private-serial",
    ipAddress: "192.0.2.15",
  }));
} else if (probe.includes("/getSystemSettings")) {
  if (host === "unmanaged") process.exit(94);
  if (!Bun.argv.includes("FingerprintHash=sha256")) process.exit(93);
  const payload = JSON.parse(probe.split("'")[1]);
  const known = {
    general: {
      homePromotion: host === "ambiguous" ? "private-native-value" : host === "before-reboot" ? "off" : "on",
      adCookie: "on",
      welcomeFeature: "off",
      sportsAlarm: undefined,
    },
    option: {
      livePromotion: "on",
      webOSPromotionVideo: "private-native-value",
      promotionStreamer: "off",
      livePlus: "off",
    },
    other: { contentRecommendation: "on" },
  };
  const { category, keys } = payload;
  if (keys.length < 1 || keys.some(key => !Object.hasOwn(known[category] ?? {}, key))) process.exit(92);
  const settings = host === "unsupported" ? {} : {
    ...Object.fromEntries(keys.map(key => [key, known[category][key]])),
    otherSetting: "private-unmanaged-value",
  };
  console.log(JSON.stringify({ returnValue: true, settings }));
} else if (probe.includes("org.webosbrew.hbchannel/appinfo.json")) {
  if (host === "missing") process.exit(44);
  console.log(JSON.stringify({
    id: "org.webosbrew.hbchannel",
    version: host === "old-homebrew" ? "0.7.1" : "0.8.0",
  }));
} else if (probe.includes("luna://org.webosbrew.hbchannel.service/getConfiguration")) {
  console.log(JSON.stringify({ returnValue: true, root: host !== "homebrew-not-root" }));
} else if (probe.includes("luna://org.webosbrew.homechooser.service/getInfo")) {
  if (host === "malformed") {
    console.log("broken private reply");
  } else if (host === "oversized") {
    console.log("private-response".repeat(2048));
  } else {
    console.log(JSON.stringify({
      returnValue: true,
      apiVersion: host === "older-api" ? 1 : 3,
      version: "0.3.1",
      root: true,
      permitted: true,
      isSelectedHome: true,
    }));
  }
} else {
  fail("unexpected probe", 91);
}
`;

async function withFakeSsh<T>(run: (directory: string) => Promise<T>) {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-cli-test-"));
  try {
    const ssh = join(directory, "ssh");
    await Bun.write(ssh, `#!${process.execPath}\n${fakeSsh}`);
    await chmod(ssh, 0o700);
    const flock = Bun.which("flock");
    if (!flock) throw new Error("The CLI requires flock");
    await symlink(flock, join(directory, "flock"));
    return await run(directory);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

async function spawnCli(directory: string, args: ReadonlyArray<string>, stateRoot = directory) {
  const cli = Bun.spawn(
    [
      process.execPath,
      "--no-env-file",
      fileURLToPath(new URL("./main.ts", import.meta.url)),
      ...args,
    ],
    { env: { PATH: directory, HOMESCREEN_STATE_ROOT: stateRoot }, stdout: "pipe", stderr: "pipe" },
  );
  const [stdout, stderr, exitCode] = await Promise.all([
    cli.stdout.text(),
    cli.stderr.text(),
    cli.exited,
  ]);
  return { stdout, stderr, exitCode };
}

function runCommand(...args: ReadonlyArray<string>) {
  return withFakeSsh((directory) => spawnCli(directory, args));
}

test("restore refuses a relative configured Recovery Journal root", () =>
  withFakeSsh(async (directory) => {
    const args = ["restore", "--host", "private-tv", "--dry-run", "--json"];
    const refused = await spawnCli(directory, args, "relative-state");
    expect(refused.exitCode).toBe(1);
    expect(refused.stderr).toContain("Use an absolute HOMESCREEN_STATE_ROOT.");
    const explicit = await spawnCli(
      directory,
      [...args, "--state-dir", join(directory, "explicit")],
      "relative-state",
    );
    expect(explicit.exitCode).toBe(0);
  }));

test("Plan batches privacy settings by native category", () =>
  withFakeSsh(async (directory) => {
    const profile = join(directory, "profile.json");
    await Bun.write(
      profile,
      '{"version":1,"privacy":{"homePromotion":false,"adCookie":false,"livePlus":true}}',
    );
    const plan = await spawnCli(directory, [
      "plan",
      "--host",
      "batched-settings",
      "--profile",
      profile,
      "--json",
    ]);
    expect(plan.exitCode).toBe(0);
    expect(JSON.parse(plan.stdout)).toMatchObject({
      operations: [{ current: true }, { current: true }, { current: false }],
    });
    const probes = await Bun.file(join(directory, "probes.log")).text();
    const settings = probes.split("\n").filter((probe) => probe.includes("/getSystemSettings"));
    expect(settings).toHaveLength(2);
    expect(probes).toContain(`{"category":"general","keys":["homePromotion","adCookie"]}`);
    expect(probes).toContain(`{"category":"option","keys":["livePlus"]}`);
  }));

test("reboot evidence needs a readable boot ID from the verified SSH host", () =>
  withFakeSsh(async (directory) => {
    const profile = join(directory, "profile.json");
    const recovery = join(directory, "recovery");
    const journal = join(recovery, "recovery.json");
    await mkdir(recovery, { mode: 0o700 });
    await Bun.write(profile, '{"version":1,"privacy":{"homePromotion":false}}');
    await Bun.write(
      journal,
      JSON.stringify({
        version: 1,
        identity: "SHA256:GyuAKqkgJD69AM+DOP6KBBAlw4EVqPGM+IjwgTx5c1k",
        review: null,
        homePromotion: { original: true, verified: false, pending: null },
      }),
    );
    await chmod(journal, 0o600);
    const run = (host: string, ...flags: string[]) =>
      spawnCli(directory, ["status", "--profile", profile, "--host", host, "--json", ...flags]);
    const recorded = await run("before-reboot", "--record-reboot-baseline");
    expect(recorded.exitCode).toBe(0);
    expect(JSON.parse(recorded.stdout)).toMatchObject({ reboot: { status: "baseline-recorded" } });
    const savedJournal = await Bun.file(journal).text();
    for (const host of ["unknown-boot", "wrong-boot-key"]) {
      const unavailable = await run(host);
      expect(unavailable.exitCode).toBe(0);
      expect(JSON.parse(unavailable.stdout)).toMatchObject({
        reboot: { status: "boot-unverified", observations: [] },
        enforcement: { effective: "manual", scheduled: [] },
      });
      const capture = await run(host, "--record-reboot-baseline");
      expect(capture.exitCode).toBe(1);
      expect(JSON.parse(capture.stdout)).toEqual({ error: "reboot-unverified" });
      expect(capture.stdout + capture.stderr).not.toContain("private-invalid-boot");
      expect(await Bun.file(journal).text()).toBe(savedJournal);
    }
    const compared = await run("after-reboot");
    expect(compared.exitCode).toBe(0);
    expect(JSON.parse(compared.stdout)).toMatchObject({
      reboot: {
        status: "different-boot",
        observations: [{ setting: "privacy.promotions", status: "drift" }],
      },
    });
    expect(compared.stdout + compared.stderr).not.toContain("9aeb5be1");
  }));

test("separate CLI processes persist and compare resource and preload observations", () =>
  withFakeSsh(async (directory) => {
    const args = ["inspect", "performance", "--workload", "idle-v1", "--json"];
    const saved = await spawnCli(directory, [
      ...args,
      "--host",
      "before-cleanup",
      "--save",
      "baseline",
    ]);
    expect(saved.exitCode).toBe(0);
    const compared = await spawnCli(directory, [
      ...args,
      "--host",
      "after-cleanup",
      "--compare",
      "baseline",
    ]);
    expect(compared.stderr).toBe("");
    expect(compared.exitCode).toBe(0);
    const metrics: unknown = expect.arrayContaining([
      { metric: "availableMemory", unit: "MiB", baseline: 320, current: 352, delta: 32 },
      { metric: "swapUsed", unit: "MiB", baseline: 280, current: 280, delta: 0 },
      { metric: "uptime", unit: "seconds", baseline: 320.5, current: 320.5, delta: 0 },
      { metric: "varAvailable", unit: "MiB", baseline: 500, current: 500, delta: 0 },
      { metric: "mediaAvailable", unit: "MiB", baseline: 4096, current: 4096, delta: 0 },
      { metric: "runningAppCount", unit: "count", baseline: 1, current: 1, delta: 0 },
      { metric: "osProcessCount", unit: "count", baseline: 3, current: 3, delta: 0 },
      { metric: "enabledPreloadPolicyCount", unit: "count", baseline: 1, current: 0, delta: -1 },
    ]);
    expect(JSON.parse(compared.stdout)).toMatchObject({
      comparison: { status: "comparable", reasons: [] },
      metrics,
    });
    expect(compared.stdout).not.toMatch(/private-|GyuAKqkg|before-cleanup|after-cleanup|idle-v1/);

    const unverified = await spawnCli(directory, [
      ...args,
      "--host",
      "no-fingerprint",
      "--compare",
      "baseline",
    ]);
    expect(unverified.exitCode).toBe(0);
    expect(JSON.parse(unverified.stdout)).toMatchObject({
      comparison: { status: "incomparable", reasons: ["device-unverified"] },
    });
    for (const host of ["wrong-metric-key", "missing-metric-key"]) {
      const refused = await spawnCli(directory, [...args, "--host", host, "--compare", "baseline"]);
      expect(refused.exitCode).toBe(1);
      expect(JSON.parse(refused.stdout)).toEqual({ error: "device-identity" });
    }
  }));

test("doctor reads a simulated C3 over noninteractive SSH without exposing identifiers", async () => {
  const { stdout, stderr, exitCode } = await runCommand("doctor", "--host", "private-tv", "--json");
  expect(exitCode).toBe(0);
  expect(stderr).toBe("");
  expect(JSON.parse(stdout)).toEqual({
    connectivity: "reachable",
    access: "root",
    system: { status: "available", model: "OLED77C3PUA", firmware: "43.22.04", platform: "11.2.0" },
    homebrewChannel: { status: "available", version: "0.8.0" },
    homeChooser: { status: "available", version: "0.3.1", apiLevel: 3, root: true },
    launcherPermission: { status: "unknown" },
    defaultHome: { status: "unknown" },
  });
});

test("human performance output identifies apps and policies and reports unsupported metrics", async () => {
  const result = await runCommand("inspect", "performance", "--host", "partial-metrics");
  expect(result.exitCode).toBe(0);
  expect(result.stdout).toContain("Available memory: unavailable");
  expect(result.stdout).toContain("Running app-manager applications: unavailable");
  expect(result.stdout).toContain("Uptime: unavailable");
  expect(result.stdout).toContain("OS processes: unavailable");
  expect(result.stdout).toContain("private-app: enabled, allowed");
  expect(`${result.stdout}${result.stderr}`).not.toContain("private-app-manager-error");
});

test.each([
  ["untrusted", "host-verification", "known_hosts"],
  ["unreachable", "unreachable", "reach the TV"],
  ["unauthorized", "unauthorized", "configured key"],
  ["non-root", "insufficient-access", "without root access"],
] as const)("doctor reports SSH failure for %s with a nonzero exit", async (host, reason, hint) => {
  const { exitCode, stdout, stderr } = await runCommand("doctor", "--host", host, "--json");
  expect(exitCode).toBe(1);
  expect(JSON.parse(stdout)).toEqual({ error: reason });
  expect(stderr).toContain(hint);
  expect(stderr).not.toContain("192.0.2.15");
});

test.each([
  ["missing", "homebrewChannel", { status: "unavailable", reason: "missing" }, "Homebrew Channel"],
  [
    "old-homebrew",
    "homebrewChannel",
    { status: "unsupported", reason: "version", version: "0.7.1" },
    "Homebrew Channel",
  ],
  [
    "homebrew-not-root",
    "homebrewChannel",
    { status: "unavailable", reason: "not-ready", version: "0.8.0" },
    "Homebrew Channel",
  ],
  [
    "older-api",
    "homeChooser",
    { status: "unsupported", reason: "api-level", version: "0.3.1", apiLevel: 1, root: true },
    "Home Chooser",
  ],
  ["malformed", "homeChooser", { status: "unknown", reason: "invalid-response" }, "Home Chooser"],
  ["oversized", "homeChooser", { status: "unknown", reason: "invalid-response" }, "Home Chooser"],
] as const)(
  "inspect reports %s and doctor fails its prerequisite check",
  async (host, field, observation, hint) => {
    const [inspect, doctor] = await Promise.all([
      runCommand("inspect", "--host", host, "--json"),
      runCommand("doctor", "--host", host, "--json"),
    ]);
    expect(inspect.exitCode).toBe(0);
    expect(doctor.exitCode).toBe(1);
    expect(JSON.parse(inspect.stdout)).toMatchObject({ [field]: observation });
    expect(doctor.stdout).toBe(inspect.stdout);
    expect(doctor.stderr).toContain(hint);
    expect(`${inspect.stdout}${doctor.stderr}`).not.toContain("private");
  },
);

test("plan only proposes writes for recognized settings on an identified TV", async () => {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-plan-test-"));
  try {
    const profile = join(directory, "living-room.json");
    await Bun.write(profile, '{"version":1,"privacy":{"homePromotion":false}}');
    for (const [host, status, operation, current] of [
      ["private-tv", "change-required", "set", true],
      ["unsupported", "unsupported", "skip", null],
      ["ambiguous", "unknown", "skip", null],
    ] as const) {
      const result = await runCommand("plan", "--host", host, "--profile", profile, "--json");
      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe("");
      expect(JSON.parse(result.stdout)).toMatchObject({
        blocked: false,
        operations: [{ status, operation, current, desired: false }],
      });
      expect(result.stdout).not.toMatch(/private|SHA256:/);
    }
    const result = await runCommand(
      "plan",
      "--host",
      "no-fingerprint",
      "--profile",
      profile,
      "--json",
    );
    expect(result.exitCode).toBe(1);
    expect(JSON.parse(result.stdout)).toEqual({ error: "device-identity" });

    await Bun.write(profile, '{"version":1,"privacy":{}}');
    const plan = await runCommand("plan", "--host", "unmanaged", "--profile", profile, "--json");
    expect(plan.exitCode).toBe(0);
    expect(JSON.parse(plan.stdout)).toMatchObject({
      profileVersion: 1,
      blocked: false,
      operations: [],
    });
    const unverified = await runCommand(
      "plan",
      "--host",
      "no-fingerprint",
      "--profile",
      profile,
      "--json",
    );
    expect(unverified.exitCode).toBe(1);
    expect(JSON.parse(unverified.stdout)).toEqual({ error: "device-identity" });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("the standalone CLI leaves the device write path disabled", async () => {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-read-only-"));
  try {
    const profile = fileURLToPath(
      new URL("../examples/conservative-privacy.json", import.meta.url),
    );
    const state = ["--host", "private-tv", "--state-dir", join(directory, "journal"), "--json"];
    expect((await runCommand("plan", "--profile", profile, ...state)).exitCode).toBe(0);
    const apply = await runCommand("apply", "--profile", profile, ...state);
    expect(apply.exitCode).toBe(1);
    expect(JSON.parse(apply.stdout)).toEqual({ error: "writes-disabled" });
    const restore = await runCommand("restore", "--dry-run", ...state);
    expect(restore.exitCode).toBe(0);
    expect(JSON.parse(restore.stdout)).toMatchObject({ status: "unmanaged" });
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("the standalone CLI recognizes the nine allowlisted native settings and skips ambiguous voice controls", async () => {
  const profile = fileURLToPath(new URL("../examples/conservative-privacy.json", import.meta.url));
  const args = ["plan", "--profile", profile];
  const { stdout, exitCode } = await runCommand(...args, "--json");
  expect(exitCode).toBe(0);
  const expected = [
    ["general", "homePromotion", "change-required", true],
    ["general", "adCookie", "change-required", true],
    ["option", "livePlus", "compliant", false],
    ["general", "welcomeFeature", "compliant", false],
    ["general", "sportsAlarm", "unsupported", null],
    ["option", "livePromotion", "change-required", true],
    ["option", "webOSPromotionVideo", "unknown", null],
    ["option", "promotionStreamer", "compliant", false],
    ["other", "contentRecommendation", "change-required", true],
  ].map(([category, key, status, current]) => ({
    nativeSetting: { category, key },
    current,
    desired: false,
    status,
  }));
  expect(JSON.parse(stdout)).toMatchObject({
    operations: [
      ...expected,
      {
        setting: "privacy.handsFreeVoice",
        nativeSetting: null,
        status: "unsupported",
        operation: "skip",
        reason: "voice-not-separable",
      },
    ],
  });
  expect(stdout).not.toMatch(/private|SHA256:/);
  const human = await runCommand(...args);
  expect(human.exitCode).toBe(0);
  expect(human.stdout).toContain("combined voice settings are unchanged");
  expect(human.stdout).toContain("Dictation may use network speech services.");
});
