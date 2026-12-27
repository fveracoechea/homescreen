import { $, Glob, spawn } from "bun";
import { Schema } from "effect";
import appInfo from "../../../apps/tv/webos/appinfo.json";

const installReply = Schema.fromJsonString(
  Schema.Struct({
    returnValue: Schema.optionalKey(Schema.Boolean),
    statusValue: Schema.optionalKey(Schema.Number),
    details: Schema.optionalKey(
      Schema.Struct({
        errorCode: Schema.optionalKey(Schema.Unknown),
        packageId: Schema.optionalKey(Schema.String),
        state: Schema.optionalKey(Schema.String),
      }),
    ),
  }),
);

const installedStatus = 30;
const host = Bun.argv[3] ?? "";
const identityFile = Bun.argv[4];
const ssh = [
  "ssh",
  "-T",
  "-o",
  "BatchMode=yes",
  "-o",
  "PreferredAuthentications=publickey",
  "-o",
  "ConnectTimeout=5",
  "-o",
  "ServerAliveInterval=5",
  "-o",
  "ServerAliveCountMax=3",
  "-l",
  "root",
  ...(identityFile ? ["-i", identityFile] : []),
  "--",
  host,
];

function isInstallConfirmation(line: string): boolean {
  const reply = Schema.decodeUnknownSync(installReply)(line);
  const state = (reply.details?.state ?? "").toUpperCase();
  if (
    reply.returnValue === false ||
    reply.details?.errorCode !== undefined ||
    state.includes("FAILED")
  ) {
    throw new Error(`webOS rejected the install: ${line}`);
  }
  if (
    reply.statusValue !== installedStatus &&
    state !== "INSTALLED" &&
    !state.startsWith("SUCCESS")
  ) {
    return false;
  }
  const packageId = reply.details?.packageId;
  if (packageId !== undefined && packageId !== appInfo.id) {
    throw new Error(`webOS reported an unexpected installed package: ${line}`);
  }
  return true;
}

async function confirmInstall(output: ReadableStream<string>): Promise<void> {
  let pending = "";
  for await (const chunk of output) {
    const lines = (pending + chunk).split("\n");
    pending = lines.pop() ?? "";
    for (const line of lines) {
      if (isInstallConfirmation(line)) return;
    }
  }
  throw new Error("No install confirmation from webOS");
}

async function install(remoteIpk: string): Promise<void> {
  const request = JSON.stringify({
    id: "com.ares.defaultName",
    ipkUrl: remoteIpk,
    subscribe: true,
  });
  const command = `luna-send-pub -i -w 120000 luna://com.webos.appInstallService/dev/install '${request}'`;
  const child = spawn([...ssh, command], { stdin: "pipe", stdout: "pipe", stderr: "inherit" });

  let exitCode: number;
  try {
    await confirmInstall(child.stdout.pipeThrough(new TextDecoderStream()));
  } finally {
    await child.stdin.end();
    exitCode = await child.exited;
  }
  if (exitCode !== 0) throw new Error(`Install SSH session exited with status ${exitCode}`);
}

async function deploy(directory: string): Promise<void> {
  const [path, ...extra] = new Glob("*.ipk").scanSync({ cwd: directory, absolute: true });
  if (!path || extra.length > 0) {
    throw new Error(`Expected exactly one IPK in ${directory}`);
  }

  const ipk = Bun.file(path);
  const { size } = await ipk.stat();
  if (size === 0) throw new Error(`Empty IPK: ${path}`);

  const staging = `/tmp/homescreen-${crypto.randomUUID()}`;
  const remoteIpk = `${staging}/homescreen.ipk`;
  console.log(`Uploading ${path} to ${host}`);
  try {
    const upload = `umask 022; mkdir '${staging}' && cat > '${remoteIpk}' && test "$(wc -c < '${remoteIpk}')" -eq ${size}`;
    await $`${ssh} ${upload} < ${ipk}`;
    await install(remoteIpk);
    console.log(`Installed ${appInfo.id} on ${host}`);
  } finally {
    const cleanup = await $`${ssh} ${`rm -f '${remoteIpk}' && rmdir '${staging}'`}`
      .quiet()
      .nothrow();
    if (cleanup.exitCode !== 0) console.warn(`Could not remove ${staging} from ${host}`);
  }
}

try {
  const directory = Bun.argv[2];
  if (!directory) throw new Error("Usage: just tv-install");
  if (!host.trim()) throw new Error("Expected a nonempty SSH destination");
  await deploy(directory);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
