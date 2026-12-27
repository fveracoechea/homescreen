import { expect, test } from "bun:test";
import { chmod, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const fakeSsh = `
const [host, probe] = Bun.argv.slice(-2);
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

if (Bun.argv.includes("FingerprintHash=sha256") && host !== "no-fingerprint") {
  console.error("debug1: Server host key: ssh-ed25519 SHA256:GyuAKqkgJD69AM+DOP6KBBAlw4EVqPGM+IjwgTx5c1k");
}
if (probe === "exec id -u") {
  console.log(host === "non-root" ? "1000" : "0");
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
  if (!probe.includes('"category":"general","keys":["homePromotion"]')) process.exit(92);
  if (!Bun.argv.includes("FingerprintHash=sha256")) process.exit(93);
  const settings = host === "unsupported" ? {} : {
    homePromotion: host === "ambiguous" ? "private-native-value" : "on",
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

async function runCommand(...args: ReadonlyArray<string>) {
  const directory = await mkdtemp(join(tmpdir(), "homescreen-cli-test-"));
  try {
    const ssh = join(directory, "ssh");
    await Bun.write(ssh, `#!${process.execPath}\n${fakeSsh}`);
    await chmod(ssh, 0o700);
    const flock = Bun.which("flock");
    if (!flock) throw new Error("The CLI requires flock");
    await symlink(flock, join(directory, "flock"));
    const cli = Bun.spawn(
      [
        process.execPath,
        "--no-env-file",
        fileURLToPath(new URL("./main.ts", import.meta.url)),
        ...args,
      ],
      {
        env: { PATH: directory, HOMESCREEN_STATE_DIR: join(directory, "state") },
        stdout: "pipe",
        stderr: "pipe",
      },
    );
    const [stdout, stderr, exitCode] = await Promise.all([
      cli.stdout.text(),
      cli.stderr.text(),
      cli.exited,
    ]);
    return { stdout, stderr, exitCode };
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}

test("the standalone CLI inspects a simulated C3 without exposing identifiers", async () => {
  const { stdout, stderr, exitCode } = await runCommand(
    "inspect",
    "--host",
    "private-tv",
    "--json",
  );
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
    await Bun.write(profile, '{"version":1,"privacy":{"promotions":false}}');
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
    expect(JSON.parse(plan.stdout)).toEqual({ profileVersion: 1, blocked: false, operations: [] });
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
    const profile = join(directory, "living-room.json");
    const state = ["--host", "private-tv", "--state-dir", join(directory, "journal"), "--json"];
    await Bun.write(profile, '{"version":1,"privacy":{"promotions":false}}');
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
