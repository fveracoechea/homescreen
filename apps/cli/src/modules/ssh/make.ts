import {
  Effect,
  Equal,
  Redacted,
  Schema,
  Semaphore,
  Stream,
  type Duration,
  type PlatformError,
} from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { SshReadFailed } from "./errors";
import type { SshShape } from "./main";
import { promotionalAppProbes } from "./promotional-apps";
import {
  HostFingerprint,
  isSystemSetting,
  readSystemSetting,
  readSystemSettings,
  writeSystemSetting,
  type SystemSettingKey,
} from "./system-settings";
import { updateProbes } from "./update-probes";

const homebrewManifest =
  "/media/developer/apps/usr/palm/applications/org.webosbrew.hbchannel/appinfo.json";
const readUserId = "exec id -u";
const preloadFile = "/var/preferences/webos-preload-manager-conf.json";
const rootOnly = `test "$(id -u)" = 0 || exit 46; `;
const commands = {
  ...promotionalAppProbes,
  ...updateProbes,
  identity: readUserId,
  profileIdentity: readUserId,
  system:
    `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
    `luna://com.webos.service.tv.systemproperty/getSystemInfo '{"keys":["modelName","firmwareVersion","sdkVersion"]}'`,
  homebrew:
    `test -f ${homebrewManifest} || exit 44; cat ${homebrewManifest} || exit $?; ` +
    `test -x /var/lib/webosbrew/startup.sh || exit 45`,
  homebrewRoot:
    `exec luna-send -w 5000 -n 1 -a org.webosbrew.hbchannel ` +
    `luna://org.webosbrew.hbchannel.service/getConfiguration '{}'`,
  homeChooser:
    `exec luna-send -w 5000 -n 1 -a org.webosbrew.homechooser ` +
    `luna://org.webosbrew.homechooser.service/getInfo '{}'`,
  memory: "exec cat /proc/meminfo",
  uptime: "exec cat /proc/uptime",
  bootId: rootOnly + "exec cat /proc/sys/kernel/random/boot_id",
  storage: "exec df -kP /var /media",
  processes: "exec ps -e -o pid=",
  runningApps:
    `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
    `luna://com.webos.applicationManager/running '{}'`,
  preloadPolicies:
    rootOnly +
    `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
    `luna://com.webos.service.preloadmanager/getPreloadPolicy '{}'`,
  installedApps:
    rootOnly +
    `exec luna-send -w 5000 -n 1 -m org.webosbrew.hbchannel.service ` +
    `luna://com.webos.applicationManager/listApps '{}'`,
  preloadConfiguration:
    rootOnly +
    `test ! -L ${preloadFile} || exit 47; test -e ${preloadFile} || exit 44; ` +
    `test -f ${preloadFile} || exit 47; exec cat ${preloadFile}`,
} as const;

export type SshProbe = keyof typeof commands | SystemSettingKey;

const hostKeyProbes = new Set([
  "profileIdentity",
  "system",
  "memory",
  "uptime",
  "storage",
  "processes",
  "runningApps",
  "bootId",
  "installedApps",
  "preloadPolicies",
  "preloadConfiguration",
  ...Object.keys(updateProbes),
]);

export interface SshReply {
  readonly stdout: string;
  readonly exitCode: number;
  readonly hostKey?: Redacted.Redacted<string>;
}

const sshOptions = [
  "-n",
  "-T",
  "-o",
  "BatchMode=yes",
  "-o",
  "PreferredAuthentications=publickey",
  "-o",
  "StrictHostKeyChecking=yes",
  "-o",
  "UpdateHostKeys=no",
  "-o",
  "ConnectTimeout=5",
  "-o",
  "ConnectionAttempts=1",
  "-o",
  "ControlPath=none",
  "-o",
  "ClearAllForwardings=yes",
  "-o",
  "ForwardAgent=no",
  "-o",
  "ForwardX11=no",
  "-o",
  "PermitLocalCommand=no",
  "-o",
  "RemoteCommand=none",
  "-l",
  "root",
];

function classify(stderr: string): SshReadFailed["reason"] {
  if (/Host key verification failed|REMOTE HOST IDENTIFICATION HAS CHANGED/i.test(stderr))
    return "host-verification";
  if (/Permission denied \(|Too many authentication failures/i.test(stderr)) return "unauthorized";
  if (/timed out/i.test(stderr)) return "timeout";
  if (/resolve hostname|No route to host|Network is unreachable|Connection refused/i.test(stderr))
    return "unreachable";
  return "ssh-failed";
}

const outputLimit = 16 * 1024;

const readOutput = Effect.fn("Ssh.readOutput")(function* (
  output: Stream.Stream<Uint8Array, PlatformError.PlatformError>,
  limit = outputLimit,
) {
  const buffer = new Uint8Array(limit);
  let offset = 0;
  yield* output.pipe(
    Stream.runForEach((chunk) =>
      Effect.suspend(() => {
        if (chunk.byteLength > buffer.length - offset)
          return Effect.fail(new SshReadFailed({ reason: "output-limit" }));
        buffer.set(chunk, offset);
        offset += chunk.byteLength;
        return Effect.void;
      }),
    ),
  );
  return new TextDecoder().decode(buffer.subarray(0, offset));
});

function pinnedHostOptions(fingerprint: string) {
  const alias = "homescreen-authorized-tv";
  const match =
    `if [ "$1" = HOSTNAME ] && [ "$2" = "${fingerprint}" ]; ` + `then echo ${alias} "$3" "$4"; fi`;
  return [
    "-o",
    "UserKnownHostsFile=none",
    "-o",
    "GlobalKnownHostsFile=none",
    "-o",
    "VerifyHostKeyDNS=no",
    "-o",
    "NoHostAuthenticationForLocalhost=no",
    "-o",
    "CheckHostIP=no",
    "-o",
    `HostKeyAlias=${alias}`,
    "-o",
    `KnownHostsCommand=/bin/sh -c '${match}' -- %I %f %t %K`,
  ];
}

const fingerprintOptions = ["-v", "-o", "FingerprintHash=sha256"];

interface RunInput {
  readonly command: string;
  readonly observeHostKey: boolean;
  readonly extendedOutput?: boolean;
  readonly pin?: ReadonlyArray<string>;
}

export const make = (
  host: string,
  timeout: Duration.Input,
  authorizedDevice?: Redacted.Redacted<string>,
) =>
  Effect.gen(function* () {
    const processes = yield* ChildProcessSpawner.ChildProcessSpawner;
    const connections = yield* Semaphore.make(2);
    const run = Effect.fn("Ssh.run")(
      function* (input: RunInput) {
        const { command, observeHostKey, extendedOutput, pin = [] } = input;
        const options = observeHostKey ? fingerprintOptions : [];
        const process = yield* processes.spawn(
          ChildProcess.make("ssh", [...pin, ...options, ...sshOptions, "--", host, command], {
            env: { LC_ALL: "C" },
            extendEnv: true,
            stdin: "ignore",
            detached: true,
            forceKillAfter: "500 millis",
          }),
        );
        const [stdout, stderr, exitCode] = yield* Effect.all(
          [
            readOutput(process.stdout, extendedOutput ? 512 * 1024 : outputLimit),
            readOutput(process.stderr),
            process.exitCode,
          ],
          { concurrency: 3 },
        );
        if (exitCode === 255) return yield* new SshReadFailed({ reason: classify(stderr) });
        if (observeHostKey) {
          const fingerprint = /^debug1: Server host key: \S+ (SHA256:[A-Za-z0-9+/]{43})\r?$/m.exec(
            stderr,
          )?.[1];
          if (fingerprint) return { stdout, exitCode, hostKey: Redacted.make(fingerprint) };
        }
        return { stdout, exitCode };
      },
      Effect.scoped,
      Effect.mapError((error) =>
        error._tag === "Ssh.SshReadFailed" ? error : new SshReadFailed({ reason: "ssh-failed" }),
      ),
      Effect.timeoutOrElse({
        duration: timeout,
        orElse: () => Effect.fail(new SshReadFailed({ reason: "timeout" })),
      }),
      (effect) => connections.withPermit(effect),
    );
    const read = (probe: SshProbe) => {
      const systemSetting = isSystemSetting(probe);
      const promotionalProbe = Object.hasOwn(promotionalAppProbes, probe);
      return run({
        command: systemSetting ? readSystemSetting(probe) : commands[probe],
        observeHostKey: promotionalProbe || systemSetting || hostKeyProbes.has(probe),
        extendedOutput: promotionalProbe || probe === "installedApps",
      });
    };
    const readSettings: NonNullable<SshShape["readSettings"]> = (category, keys) =>
      run({ command: readSystemSettings(category, keys), observeHostKey: true });
    const fingerprint = authorizedDevice && Redacted.value(authorizedDevice);
    if (!Schema.is(HostFingerprint)(fingerprint)) return { read, readSettings } satisfies SshShape;
    const pin = pinnedHostOptions(fingerprint);
    const write: NonNullable<SshShape["writeSystemSetting"]> = (input) => {
      const { setting, value, device } = input;
      if (!Equal.equals(authorizedDevice, device)) return undefined;
      if (!isSystemSetting(setting) || typeof value !== "boolean") return undefined;
      return run({ command: writeSystemSetting(setting, value), observeHostKey: true, pin });
    };
    return { read, readSettings, writeSystemSetting: write } satisfies SshShape;
  });
