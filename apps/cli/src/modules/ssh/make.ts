import { Effect, Redacted, Stream, type Duration, type PlatformError } from "effect";
import { ChildProcess, ChildProcessSpawner } from "effect/process";
import { SshReadFailed } from "./errors";
import type { SshShape } from "./main";
import { promotionalAppProbes } from "./promotional-apps";
import { isSystemSetting, readSystemSetting, type SystemSettingKey } from "./system-settings";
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

export const make = (host: string, timeout: Duration.Input) =>
  Effect.gen(function* () {
    const processes = yield* ChildProcessSpawner.ChildProcessSpawner;
    const read = Effect.fn("Ssh.read")(
      function* (probe: SshProbe) {
        const systemSetting = isSystemSetting(probe);
        const promotionalProbe = Object.hasOwn(promotionalAppProbes, probe);
        const observeHostKey = promotionalProbe || systemSetting || hostKeyProbes.has(probe);
        const command = systemSetting ? readSystemSetting(probe) : commands[probe];
        const extendedOutput = promotionalProbe || probe === "installedApps";
        const options = observeHostKey ? ["-v", "-o", "FingerprintHash=sha256"] : [];
        const process = yield* processes.spawn(
          ChildProcess.make("ssh", [...options, ...sshOptions, "--", host, command], {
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
    );
    return { read } satisfies SshShape;
  });
