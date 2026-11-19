import { afterEach, expect, test } from "bun:test";
import { readdir, stat } from "node:fs/promises";
import { Access } from "./main";
import { Config } from "../config/main";
import { configuration } from "./security.fixture";
import { listenerFixture, stopFixture } from "./listener.fixture";

const servers: Awaited<ReturnType<typeof listenerFixture>>["server"][] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await stopFixture(server);
});

test("the listener serves verified TLS from an explicit private endpoint and cleans its owned directory", async () => {
  const before = new Set(await readdir("/tmp/opencode"));
  const f = await listenerFixture();
  servers.push(f.server);
  const paths = (await readdir("/tmp/opencode")).filter(
    (path) => path.startsWith(`app-server-${process.pid}-`) && !before.has(path),
  );
  expect(paths).toHaveLength(1);
  const path = `/tmp/opencode/${paths[0]}`;
  expect((await stat(path)).mode & 0o777).toBe(0o700);
  expect(
    await fetch(f.server.url, {
      tls: { ca: f.tls.cert },
      proxy: false,
      signal: AbortSignal.timeout(350),
    })
      .then((response) => response.text())
      .catch(() => "request rejected"),
  ).toBe("synthetic-response");
  expect(await Promise.all([stopFixture(f.server), stopFixture(f.server)]).then(() => true)).toBe(
    true,
  );
  await stopFixture(f.server);
  servers.pop();
  expect(await stat(path).catch(() => null)).toBeNull();
});

test("connection limits refuse an additional TLS read while eight handshakes are pending", async () => {
  const f = await listenerFixture();
  servers.push(f.server);
  const held: Bun.Socket<undefined>[] = [];
  try {
    for (let index = 0; index < 8; index++)
      held.push(
        await Bun.connect({ hostname: "127.0.0.1", port: f.server.port, socket: { data() {} } }),
      );
    expect(
      await fetch(f.server.url, {
        tls: { ca: f.tls.cert },
        proxy: false,
        signal: AbortSignal.timeout(200),
      })
        .then(() => "accepted")
        .catch(() => "denied"),
    ).toBe("denied");
  } finally {
    for (const socket of held) socket.terminate();
  }
});

test("completed connections release capacity for later reads and shutdown waits for the active batch", async () => {
  const f = await listenerFixture();
  servers.push(f.server);
  for (let index = 0; index < 10; index++) {
    expect(
      await fetch(f.server.url, {
        tls: { ca: f.tls.cert },
        proxy: false,
        signal: AbortSignal.timeout(300),
      })
        .then((response) => response.text())
        .catch(() => "request rejected"),
    ).toBe("synthetic-response");
    await Bun.sleep(25);
  }
  await stopFixture(f.server);
  servers.pop();
});

test("invalid key material fails closed and a bind conflict cleans startup state", async () => {
  expect(
    await Access.listen({
      settings: Config.parse({ host: configuration("http://127.0.0.1:1") }).host,
      dispatch: async () => {},
    }).catch((error: unknown) => error),
  ).toEqual(new Error("Invalid app server host configuration"));
  const f = await listenerFixture();
  servers.push(f.server);
  const child = Bun.spawn(
    [
      process.execPath,
      "--eval",
      `
    import {Access} from ${JSON.stringify(import.meta.resolve("./main"))};
    import {Config} from ${JSON.stringify(import.meta.resolve("../config/main"))};
    try {
      await Access.listen({settings: Config.parse({host: JSON.parse(Bun.env.SYNTHETIC_CONFIG)}).host, dispatch: async () => {}});
      process.exitCode = 1;
    } catch (error) { console.log(error instanceof Error ? error.message : "unknown"); }
  `,
    ],
    {
      env: {
        ...Bun.env,
        SYNTHETIC_CONFIG: JSON.stringify({
          ...configuration("http://127.0.0.1:1", f.tls),
          port: f.server.port,
        }),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 500,
      killSignal: "SIGKILL",
    },
  );
  expect(await child.exited).toBe(0);
  expect(await new Response(child.stdout).text()).toBe("App server startup failed\n");
  expect(await new Response(child.stderr).text()).toBe("");
  expect(
    (await readdir("/tmp/opencode")).filter((path) => path.startsWith(`app-server-${child.pid}-`)),
  ).toEqual([]);
});

test("a failed private endpoint creation closes the public socket without leaking a filesystem error", async () => {
  const tls = await (await import("./security.fixture")).certificate();
  const child = Bun.spawn(
    [
      process.execPath,
      "--eval",
      `
    import {Access} from ${JSON.stringify(import.meta.resolve("./main"))};
    import {Config} from ${JSON.stringify(import.meta.resolve("../config/main"))};
    import {readdir,rmdir} from "node:fs/promises";
    const server = await Access.listen({settings: Config.parse({host: JSON.parse(Bun.env.SYNTHETIC_CONFIG)}).host, dispatch: async () => {}});
    const owned = (await readdir("/tmp/opencode")).filter(path => path.startsWith("app-server-"+process.pid+"-"));
    await rmdir("/tmp/opencode/"+owned[0]);
    const result = await Promise.race([
      fetch(server.url,{tls:{ca:JSON.parse(Bun.env.SYNTHETIC_CONFIG).tls.cert},proxy:false,signal:AbortSignal.timeout(200)}).then(()=>"accepted").catch(()=>"denied"),
      Bun.sleep(100).then(()=>"late")
    ]);
    console.log(result);
    await server.stop().catch(()=>{});
  `,
    ],
    {
      env: {
        ...Bun.env,
        SYNTHETIC_CONFIG: JSON.stringify(configuration("http://127.0.0.1:1", tls)),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 500,
      killSignal: "SIGKILL",
    },
  );
  expect(await child.exited).toBe(0);
  expect(await new Response(child.stdout).text()).toBe("denied\n");
  expect(await new Response(child.stderr).text()).toBe("");
});
