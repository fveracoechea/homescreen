import { Hono } from "hono";
import { Access } from "../../companion/src/access/main";
import { AppConfig } from "./config";
import { HomeStatus } from "../../companion/src/home-status/main";
import { statusOutput } from "../../companion/src/home-status/schemas";
import { healthOutput } from "./health/schemas";
import { dispatch } from "./dispatch";
import { AppServerEnv } from "./env.server";
import { ServerEnv } from "../../companion/src/env.server";
import { Recommendations } from "./recommendations/main";
import { Actions } from "./actions/main";

function create(input: unknown) {
  const settings = AppConfig.parse(input);
  const status = HomeStatus.create(settings.host);
  const recommendations = Recommendations.create(settings.recommendations);
  const actions = Actions.create(settings.action);
  const app = new Hono();
  app.use("*", async (context, next) => {
    const admission = access.admit(context.req.raw);
    for (const [name, value] of admission.headers) context.header(name, value);
    if (admission.status !== 200)
      return new Response(admission.status === 204 ? null : "Request denied", admission);
    await next();
  });
  app.onError(
    () =>
      new Response("Request failed", {
        status: 500,
        headers: { "cache-control": "no-store" },
      }),
  );
  app.get("/health", (context) =>
    context.json(healthOutput.parse({ availability: "available", version: 1 })),
  );
  app.get("/status/primary", async (context) =>
    context.json(statusOutput.parse(await status.read("primary", context.req.raw.signal))),
  );
  app.get("/recommendations/movies", async (context) =>
    context.json(
      await recommendations.read(
        context.req.raw,
        () => access.admit(context.req.raw).status === 200,
      ),
    ),
  );
  app.post("/actions/synthetic-press", async (context) =>
    context.json(
      await actions.execute(context.req.raw, () => access.admit(context.req.raw).status === 200),
    ),
  );
  const access = Access.create(
    settings.host,
    app.routes.filter((route) => route.method === "GET").map((route) => route.path),
    "/actions/synthetic-press",
  );
  return {
    app,
    replaceCredentials: (input: unknown) => {
      access.replaceCredentials(input);
      recommendations.retire();
    },
  };
}

async function start(input: unknown) {
  const settings = AppConfig.parse(input);
  const service = create(settings);
  const server = await Access.listen(settings.host, (incoming, outgoing) =>
    dispatch(service.app.fetch, incoming, outgoing),
  );
  return { server, replaceCredentials: service.replaceCredentials };
}

export const AppServer = { create, start };

if (import.meta.main) {
  try {
    if (process.argv.slice(2).includes("--tmdb")) ServerEnv.parse();
    const service = await AppServer.start(AppServerEnv.read());
    const stop = () => {
      service.server.stop().catch(() => {
        console.error("App server shutdown failed");
        process.exitCode = 1;
      });
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  } catch (error) {
    console.error(
      error instanceof ServerEnv.ValidationError ? error.message : "App server startup failed",
    );
    process.exitCode = 1;
  }
}
