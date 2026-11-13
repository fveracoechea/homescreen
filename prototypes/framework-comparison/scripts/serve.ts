export function serve(port = 4173) {
  return Bun.serve({
    hostname: "127.0.0.1",
    port,
    async fetch(request) {
      const path = new URL(request.url).pathname;
      if (path === "/") {
        return new Response(
          '<h1>Throwaway framework comparison</h1><p><a href="/react/">React</a></p><p><a href="/preact/">Preact</a></p>',
          {
            headers: { "Content-Type": "text/html" },
          },
        );
      }
      if (!/^\/(react|preact)\/(assets\/[\w.-]+|index\.html)?$/.test(path)) {
        return new Response("Not found", { status: 404 });
      }
      const file = Bun.file(
        `${import.meta.dir}/../dist${path.endsWith("/") ? `${path}index.html` : path}`,
      );
      return (await file.exists())
        ? new Response(file, { headers: { "Cache-Control": "no-store" } })
        : new Response("Build the prototypes first", { status: 404 });
    },
  });
}

if (import.meta.main) console.log(`Prototypes: ${serve().url}`);
