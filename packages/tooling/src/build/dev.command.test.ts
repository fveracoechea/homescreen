import { expect, test } from "bun:test";

function terminate(pid: number) {
  try {
    process.kill(-pid, "SIGKILL");
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ESRCH")) throw error;
  }
}

test("bun dev starts both filtered workspaces in parallel and serves the UI through the separate API", async () => {
  const reservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
  const apiReservation = Bun.serve({ hostname: "127.0.0.1", port: 0, fetch: () => new Response() });
  const port = reservation.port;
  const mediaPort = apiReservation.port;
  await reservation.stop(true);
  await apiReservation.stop(true);
  const child = Bun.spawn([process.execPath, "--no-env-file", "run", "dev"], {
    detached: true,
    env: {
      ...process.env,
      PORT: String(port),
      MEDIA_PORT: String(mediaPort),
      TMDB_API_KEY: "synthetic-filter-key",
      TMDB_API_ACCESS_TOKEN: "synthetic-filter-token",
    },
    stdout: "pipe",
    stderr: "pipe",
    timeout: 15000,
  });
  let output = "";
  const ready = Promise.withResolvers<void>();
  async function observe(stream: ReadableStream<Uint8Array>) {
    for await (const chunk of stream) {
      output += new TextDecoder().decode(chunk);
      if (output.includes("Movie API:") && output.includes("Desktop preview:")) ready.resolve();
    }
  }
  const logs = Promise.all([observe(child.stdout), observe(child.stderr)]);
  try {
    await Promise.race([
      ready.promise,
      child.exited.then(() => {
        throw new Error(`Development startup failed: ${output}`);
      }),
    ]);
    const origin = `http://127.0.0.1:${port}`;
    const html = await (await fetch(origin)).text();
    expect(html).toContain('<meta name="homescreen-media" content="live"');
    expect(html).not.toContain("synthetic-filter-token");
    expect(await (await fetch(`http://127.0.0.1:${mediaPort}/media/config`)).json()).toEqual({
      live: true,
    });
    expect((await fetch(`${origin}/media/movies/0`)).status).toBe(400);
    expect(output).toContain("@homescreen/server");
    expect(output).toContain("@homescreen/tv");
    expect(output).not.toContain("synthetic-filter-token");
  } finally {
    terminate(child.pid);
    await child.exited;
    await logs;
  }
}, 20000);
