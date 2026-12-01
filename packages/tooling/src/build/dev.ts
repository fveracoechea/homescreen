// Vite middleware writes to Node HTTP streams, not Web Responses.
import type { ServerResponse } from "node:http";
import { pipeline } from "node:stream/promises";
import { createServer, type Plugin } from "vite";
import { createMediaProxy, isMediaProxyPath } from "./media-proxy";
import { tvConfig, tvEntry } from "./vite-config";
import { z } from "zod";

function developmentEntry(): Plugin {
  return {
    name: "homescreen-dev-entry",
    transformIndexHtml: {
      order: "pre",
      handler: (html) =>
        html
          .replace('<link rel="stylesheet" href="./styles.css" />', "")
          .replace('<script defer src="./main.js">', `<script type="module" src="${tvEntry}">`),
    },
  };
}

function sameOrigin(host: string | undefined, origin: string | undefined, port: number) {
  return (
    (host === `127.0.0.1:${port}` || host === `localhost:${port}`) &&
    (origin === undefined || origin === `http://${host}`)
  );
}

async function sendMedia(
  read: ReturnType<typeof createMediaProxy>,
  path: string,
  response: ServerResponse,
) {
  const abort = new AbortController();
  response.once("close", () => abort.abort());
  const { status, headers, body } = await read(path, abort.signal);
  if (abort.signal.aborted) {
    await body?.cancel();
    return;
  }
  response.writeHead(status, Object.fromEntries(headers));
  if (body) await pipeline(body.values(), response);
  else response.end();
}

function mediaProxy(mediaPort: number): Plugin {
  const read = createMediaProxy(mediaPort);
  return {
    name: "homescreen-media-proxy",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const base = "http://127.0.0.1";
        const url = URL.parse(request.url ?? "/", base);
        if (!url || !isMediaProxyPath(url.pathname)) return next();

        const address = server.httpServer?.address();
        if (
          url.origin !== base ||
          !address ||
          typeof address === "string" ||
          !sameOrigin(request.headers.host, request.headers.origin, address.port)
        ) {
          response.writeHead(403).end("Request denied");
          return;
        }
        if (
          request.method !== "GET" ||
          Number(request.headers["content-length"] ?? 0) !== 0 ||
          request.headers["transfer-encoding"]
        ) {
          response.writeHead(405).end("Method not allowed");
          return;
        }

        sendMedia(read, url.pathname + url.search, response).catch((error: unknown) => {
          response.destroy(error instanceof Error ? error : undefined);
        });
      });
    },
  };
}

export async function startDev(port = 3001, mediaPort = 3002) {
  const config = tvConfig("development");
  const server = await createServer({
    ...config,
    appType: "mpa",
    plugins: [...(config.plugins ?? []), developmentEntry(), mediaProxy(mediaPort)],
    optimizeDeps: { entries: [tvEntry.slice(1)] },
    server: {
      host: "127.0.0.1",
      port: z.int().min(0).max(65535).parse(port),
      strictPort: true,
      cors: false,
    },
  });
  try {
    await server.listen();
    const url = server.resolvedUrls?.local[0];
    if (!url) throw new Error("TV development server has no local URL");
    return { url: new URL(url), stop: () => server.close() };
  } catch (error) {
    await server.close();
    throw error;
  }
}

if (import.meta.main) {
  const server = await startDev(
    Number(process.env.PORT ?? "3001"),
    Number(process.env.MEDIA_PORT ?? "3002"),
  );
  console.log(`Desktop preview: ${server.url.href}`);
}
