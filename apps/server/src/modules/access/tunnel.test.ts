import { afterEach, expect, test } from "bun:test";
import { listenerFixture, socketRead, stopFixture } from "./listener.fixture";
import { certificate, configuration } from "./security.fixture";

const servers: Awaited<ReturnType<typeof listenerFixture>>["server"][] = [];
afterEach(async () => {
  for (const server of servers.splice(0)) await stopFixture(server);
});

test("incomplete handshakes and headers close before admission", async () => {
  let calls = 0;
  const f = await listenerFixture(async (_request, response) => {
    calls++;
    response.end();
  });
  servers.push(f.server);
  expect(
    await Promise.race([
      socketRead(f.server.port, f.tls.cert, "", false).catch(() => "deadline exceeded"),
      Bun.sleep(100).then(() => "late"),
    ]),
  ).toBe("");
  expect(
    await Promise.race([
      socketRead(f.server.port, f.tls.cert, "GET / HTTP/1.1\r\nHost:").catch(
        () => "deadline exceeded",
      ),
      Bun.sleep(100).then(() => "late"),
    ]),
  ).toBe("");
  expect(calls).toBe(0);
});

test("a completed header cancels only its own deadline and late reads use a fresh connection", async () => {
  const f = await listenerFixture(async (_request, response) => {
    await Bun.sleep(70);
    response.writeHead(200, { connection: "close" });
    response.end("finished");
  });
  servers.push(f.server);
  for (let index = 0; index < 2; index++) {
    expect(
      await fetch(f.server.url, {
        tls: { ca: f.tls.cert },
        proxy: false,
        signal: AbortSignal.timeout(300),
      })
        .then((response) => response.text())
        .catch(() => "request rejected"),
    ).toBe("finished");
  }
});

test("oversized encrypted ingress, HTTP headers and expect-continue are refused without dispatch", async () => {
  let calls = 0;
  const f = await listenerFixture(async (_request, response) => {
    calls++;
    response.end();
  });
  servers.push(f.server);
  expect(
    await socketRead(f.server.port, f.tls.cert, "x".repeat(16385), false).catch(
      () => "deadline exceeded",
    ),
  ).toBe("");
  expect(
    await socketRead(
      f.server.port,
      f.tls.cert,
      `GET / HTTP/1.1\r\nHost: localhost\r\nX: ${"a".repeat(5000)}\r\n\r\n`,
    ).catch(() => "deadline exceeded"),
  ).toContain("431");
  const continued = await socketRead(
    f.server.port,
    f.tls.cert,
    "POST / HTTP/1.1\r\nHost: localhost\r\nExpect: 100-continue\r\nContent-Length: 5\r\n\r\n",
  ).catch(() => "deadline exceeded");
  expect(continued.includes("413")).toBe(true);
  expect(continued.toLowerCase().includes("connection: close")).toBe(true);
  expect(calls).toBe(0);
});

test("dispatch exceptions return only a fixed error without exposing canaries", async () => {
  const f = await listenerFixture(async () => {
    throw new Error("synthetic-dispatch-canary");
  });
  servers.push(f.server);
  expect(
    await fetch(f.server.url, { tls: { ca: f.tls.cert }, proxy: false })
      .then(async (response) => ({
        status: response.status,
        body: await response.text(),
        cache: response.headers.get("cache-control"),
        connection: response.headers.get("connection"),
      }))
      .catch(() => "request rejected"),
  ).toEqual({ status: 500, body: "Request failed", cache: "no-store", connection: "close" });
});

test("a silent response is terminated by the independent total socket deadline", async () => {
  const f = await listenerFixture(async () => {});
  servers.push(f.server);
  expect(
    await socketRead(f.server.port, f.tls.cert, "GET / HTTP/1.1\r\nHost: localhost\r\n\r\n").catch(
      () => "deadline exceeded",
    ),
  ).toBe("");
});

test("the encrypted byte ceiling closes a large body before the total socket deadline", async () => {
  const f = await listenerFixture(async () => {});
  servers.push(f.server);
  const read = socketRead(
    f.server.port,
    f.tls.cert,
    `POST / HTTP/1.1\r\nHost: localhost\r\nContent-Length: 20000\r\n\r\n${"x".repeat(20000)}`,
  )
    .then(() => "closed")
    .catch(() => "rejected");
  expect(await Promise.race([read, Bun.sleep(100).then(() => "late")])).toBe("closed");
});

test("startup interruption and connection resets do not crash the service process", async () => {
  const tls = await certificate();
  const child = Bun.spawn(
    [
      process.execPath,
      "--eval",
      `
    import {Access} from ${JSON.stringify(import.meta.resolve("./main"))};
    import {Config} from ${JSON.stringify(import.meta.resolve("../config/main"))};
    import {connect} from "node:net";
    const server = await Access.listen({settings: Config.parse({host: JSON.parse(Bun.env.SYNTHETIC_CONFIG)}).host, dispatch: async () => {}});
    const sockets=[];
    for(let i=0;i<8;i++) {
      const socket=connect({host:"127.0.0.1",port:server.port});
      socket.on("error",()=>{});
      await new Promise(resolve=>socket.once("connect",resolve));
      socket.write("x"); sockets.push(socket);
    }
    for(const socket of sockets) socket.resetAndDestroy();
    await server.stop();
    await Bun.sleep(20);
    console.log("closed");
  `,
    ],
    {
      env: {
        ...Bun.env,
        SYNTHETIC_CONFIG: JSON.stringify({
          ...configuration("http://127.0.0.1:1", tls),
          ingressMs: 1000,
          socketMs: 6000,
        }),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 300,
      killSignal: "SIGKILL",
    },
  );
  expect(await child.exited).toBe(0);
  expect(await new Response(child.stdout).text()).toBe("closed\n");
  expect(await new Response(child.stderr).text()).toBe("");
});

test("a pipelined second request cannot dispatch a second read on the same TLS connection", async () => {
  let calls = 0;
  const f = await listenerFixture(async (_request, response) => {
    calls++;
    await Bun.sleep(20);
    response.writeHead(200, { connection: "close" });
    response.end("synthetic-response");
  });
  servers.push(f.server);
  await socketRead(
    f.server.port,
    f.tls.cert,
    "GET /first HTTP/1.1\r\nHost: localhost\r\n\r\nGET /second HTTP/1.1\r\nHost: localhost\r\n\r\n",
  );
  expect(calls).toBe(1);
});

test("a missing private directory fails the guarded connection closed without crashing", async () => {
  const tls = await certificate();
  const child = Bun.spawn(
    [
      process.execPath,
      "--eval",
      `
    import {Access} from ${JSON.stringify(import.meta.resolve("./main"))};
    import {Config} from ${JSON.stringify(import.meta.resolve("../config/main"))};
    import {readdir,rmdir} from "node:fs/promises";
    const input=JSON.parse(Bun.env.SYNTHETIC_CONFIG);
    const server=await Access.listen({settings: Config.parse({host:input}).host, dispatch: async()=>{}});
    const paths=(await readdir("/tmp/opencode")).filter(path=>path.startsWith("app-server-"+process.pid+"-"));
    await rmdir("/tmp/opencode/"+paths[0]);
    await fetch(server.url,{tls:{ca:input.tls.cert},proxy:false,signal:AbortSignal.timeout(100)}).catch(()=>{});
    await server.stop().catch(()=>{});
    console.log("closed");
  `,
    ],
    {
      env: {
        ...Bun.env,
        SYNTHETIC_CONFIG: JSON.stringify(configuration("http://127.0.0.1:1", tls)),
      },
      stdout: "pipe",
      stderr: "pipe",
      timeout: 300,
      killSignal: "SIGKILL",
    },
  );
  expect(await child.exited).toBe(0);
  expect(await new Response(child.stdout).text()).toBe("closed\n");
  expect(await new Response(child.stderr).text()).toBe("");
});
