import type { IncomingMessage, ServerResponse } from "node:http";
import { arrayBuffer } from "node:stream/consumers";
import { pipeline } from "node:stream/promises";
import { createServer, type Plugin } from "vite";
import { MediaRpcs } from "@homescreen/contracts/media/main";
import { Schema } from "effect";
import { createMediaProxy } from "./media-proxy";
import { tvConfig, tvEntry } from "./vite-config";

const decodePreviewConfig = Schema.decodeUnknownSync(
  Schema.Struct({ PORT: Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 65535 })) }),
);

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
  request: IncomingMessage,
  response: ServerResponse,
) {
  const abort = new AbortController();
  response.once("close", () => abort.abort());
  const bodyToForward = await arrayBuffer(request);
  const { status, headers, body } = await read(bodyToForward, abort.signal);
  if (abort.signal.aborted) {
    await body?.cancel();
    return;
  }
  response.writeHead(status, Object.fromEntries(headers));
  if (body) await pipeline(body.values(), response);
  else response.end();
}

function rejectMediaRequest(request: IncomingMessage) {
  const length = Number(request.headers["content-length"] ?? 0);
  if (request.method !== "POST" || request.headers["transfer-encoding"])
    return { status: 405, message: "Method not allowed" };
  if (length > MediaRpcs.maxBodySize) return { status: 413, message: "RPC body is too large" };
  const contentType = request.headers["content-type"]?.split(";", 1)[0]?.trim().toLowerCase();
  if (contentType !== "application/json") return { status: 415, message: "Expected JSON" };
}

function mediaProxy(mediaPort: number): Plugin {
  const read = createMediaProxy(mediaPort);
  return {
    name: "homescreen-media-proxy",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const base = "http://127.0.0.1";
        const url = URL.parse(request.url ?? "/", base);
        if (!url || url.pathname !== MediaRpcs.path) return next();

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
        const rejection = rejectMediaRequest(request);
        if (rejection) {
          response.writeHead(rejection.status).end(rejection.message);
          return;
        }

        sendMedia(read, request, response).catch((error: unknown) => {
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
    define: {
      ...config.define,
      __EXPLORE_MEDIA__: JSON.stringify(`/@fs/${import.meta.dir}/../testing/data/media/`),
    },
    appType: "mpa",
    plugins: [...(config.plugins ?? []), developmentEntry(), mediaProxy(mediaPort)],
    optimizeDeps: { entries: [tvEntry.slice(1)] },
    server: {
      host: "127.0.0.1",
      port: decodePreviewConfig({ PORT: port }).PORT,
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
