import { mkdir, readdir, lstat, unlink, rmdir } from "node:fs/promises";

await mkdir("/tmp/opencode", { recursive: true, mode: 0o700 });

export const clientSecret = "synthetic-client-secret-0123456789";
export const upstreamSecret = "synthetic-upstream-secret-0123456789";
export const fixtureCredential = {
  id: "fixture",
  sha256: new Bun.CryptoHasher("sha256").update(clientSecret).digest("hex"),
};

export async function certificate() {
  const path = `/tmp/opencode/security-fixture-${crypto.randomUUID()}.pem`;
  try {
    const generated = Bun.spawnSync(
      [
        "openssl",
        "req",
        "-x509",
        "-newkey",
        "ec",
        "-pkeyopt",
        "ec_paramgen_curve:prime256v1",
        "-nodes",
        "-keyout",
        path,
        "-days",
        "1",
        "-subj",
        "/CN=127.0.0.1",
        "-addext",
        "subjectAltName=IP:127.0.0.1",
      ],
      { stderr: "pipe", timeout: 5000 },
    );
    if (generated.exitCode !== 0) throw new Error("Synthetic certificate generation failed");
    return { key: await Bun.file(path).text(), cert: generated.stdout.toString() };
  } finally {
    if (await Bun.file(path).exists()) await Bun.file(path).delete();
  }
}

export function configuration(origin: string, tls = { key: "synthetic", cert: "synthetic" }) {
  return {
    hostname: "127.0.0.1",
    port: 0,
    ingressMs: 50,
    socketMs: 200,
    tls,
    credentials: [fixtureCredential],
    origins: ["null", "https://development.invalid"],
    entities: { primary: "sensor.synthetic_primary" },
    upstream: { origin, token: upstreamSecret, totalMs: 100, bodyMs: 50 },
  };
}

export async function cleanupDirectories(pid: number, previous: ReadonlySet<string>) {
  for (const name of await readdir("/tmp/opencode")) {
    if (!name.startsWith(`app-server-${pid}-`) || previous.has(name)) continue;
    const directory = `/tmp/opencode/${name}`;
    for (const entry of await readdir(directory)) {
      const path = `${directory}/${entry}`;
      if (!/^[0-9a-f-]{36}\.sock$/.test(entry) || !(await lstat(path)).isSocket())
        throw new Error("Unexpected fixture directory content");
      await unlink(path);
    }
    await rmdir(directory);
  }
}
