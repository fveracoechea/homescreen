// Bun has no directory creation API.
import { mkdir } from "node:fs/promises";

function command(args: string[], directory: string) {
  const child = Bun.spawnSync(args, {
    cwd: directory,
    stdout: "pipe",
    stderr: "pipe",
    timeout: 10000,
  });
  if (child.exitCode !== 0) throw new Error(`Disposable TLS command failed: ${args[0]}`);
}

export async function createTestCertificate(directory: string, home = `${directory}/trusted-home`) {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  command(
    [
      "openssl",
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      "ca.key",
      "-out",
      "ca.pem",
      "-days",
      "1",
      "-subj",
      "/CN=Homescreen disposable test CA",
      "-addext",
      "basicConstraints=critical,CA:TRUE",
    ],
    directory,
  );
  command(
    [
      "openssl",
      "req",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      "leaf.key",
      "-out",
      "leaf.csr",
      "-subj",
      "/CN=127.0.0.1",
    ],
    directory,
  );
  await Bun.write(
    `${directory}/extensions.txt`,
    "subjectAltName=IP:127.0.0.1\nextendedKeyUsage=serverAuth\nbasicConstraints=CA:FALSE\n",
  );
  command(
    [
      "openssl",
      "x509",
      "-req",
      "-in",
      "leaf.csr",
      "-CA",
      "ca.pem",
      "-CAkey",
      "ca.key",
      "-CAcreateserial",
      "-out",
      "leaf.pem",
      "-days",
      "1",
      "-extfile",
      "extensions.txt",
    ],
    directory,
  );
  const database = `${home}/.local/share/pki/nssdb`;
  await mkdir(database, { recursive: true });
  command(["certutil", "-N", "--empty-password", "-d", `sql:${database}`], directory);
  command(
    [
      "certutil",
      "-A",
      "-d",
      `sql:${database}`,
      "-n",
      "homescreen-disposable-ca",
      "-t",
      "C,,",
      "-i",
      `${directory}/ca.pem`,
    ],
    directory,
  );
  return {
    home,
    caPath: `${directory}/ca.pem`,
    tls: { key: Bun.file(`${directory}/leaf.key`), cert: Bun.file(`${directory}/leaf.pem`) },
  };
}

export async function createTlsFixture(directory: string) {
  const certificate = await createTestCertificate(directory);
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: 0,
    tls: certificate.tls,
    fetch: () =>
      new Response(
        "<!doctype html><title>Disposable HTTPS fixture</title><h1>Disposable HTTPS fixture</h1>",
        { headers: { "Content-Type": "text/html" } },
      ),
  });
  return { url: server.url.href, home: certificate.home, stop: () => server.stop(true) };
}
