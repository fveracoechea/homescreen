import type { IncomingMessage, ServerResponse } from "node:http";
import { Access } from "./access/main";
import { Config } from "./config";
import { HomeStatus } from "./home-status/main";
import { ServerEnv } from "./env.server";

async function start(input: unknown) {
  const settings = Config.parse(input);
  const access = Access.create(settings);
  const status = HomeStatus.create(settings);
  async function dispatch(incoming: IncomingMessage, outgoing: ServerResponse) {
    const headers = new Headers();
    for (const [name, values] of Object.entries(incoming.headersDistinct))
      headers.append(name, String(values));
    const controller = new AbortController();
    const cancel = () => controller.abort();
    outgoing.once("close", cancel);
    const request = new Request(`https://127.0.0.1${incoming.url}`, {
      method: String(incoming.method),
      headers,
      signal: controller.signal,
    });
    const admission = access.admit(request);
    admission.headers.set("connection", "close");
    const body =
      admission.status === 200
        ? JSON.stringify(await status.read("primary", request.signal))
        : "Request denied";
    admission.headers.set(
      "content-type",
      admission.status === 200 ? "application/json" : "text/plain",
    );
    outgoing.writeHead(admission.status, Object.fromEntries(admission.headers));
    outgoing.end(body);
  }
  const server = await Access.listen(settings, dispatch);
  return { server, replaceCredentials: access.replaceCredentials };
}

export const Companion = { start };

if (import.meta.main) {
  try {
    if (process.argv.slice(2).includes("--tmdb")) ServerEnv.parse();
    const companion = await Companion.start(Config.environment());
    const stop = () => {
      companion.server.stop().catch(() => {
        console.error("Companion shutdown failed");
        process.exitCode = 1;
      });
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  } catch (error) {
    console.error(
      error instanceof ServerEnv.ValidationError ? error.message : "Companion startup failed",
    );
    process.exitCode = 1;
  }
}
