import { Hono } from "hono";
import { Access } from "./modules/access/main";
import { AppConfig } from "./config";
import { HomeStatus } from "./modules/home-status/main";
import { statusOutput } from "@homescreen/contracts/home-status/schemas";
import { healthOutput } from "./modules/health/schemas";
import { dispatch } from "./dispatch";
import { AppServerEnv } from "./env.server";
import { ServerEnv } from "./tmdb-env.server";
import { Recommendations } from "./modules/recommendations/main";
import { Actions } from "./modules/actions/main";

export const AppServer = {
  /** Owns independent credentials and recommendation generations, without opening a listener. */
  create(input: unknown) {
    const settings = AppConfig.parse(input);
    const recommendations = Recommendations.create(settings.recommendations);
    const access = Access.create({
      ...settings.host,
      readPaths: ["/health", "/status/primary", "/recommendations/movies"],
      actionPath: "/actions/synthetic-press",
    });
    const app = new Hono();
    app.use("*", access.middleware);
    app.onError((_error, context) =>
      context.text("Request failed", 500, { "cache-control": "no-store" }),
    );
    app.get("/health", (context) =>
      context.json(healthOutput.parse({ availability: "available", version: 1 })),
    );
    app.get("/status/primary", async (context) =>
      context.json(
        statusOutput.parse(
          await HomeStatus.read({
            settings: settings.host,
            key: "primary",
            signal: context.req.raw.signal,
          }),
        ),
      ),
    );
    app.get("/recommendations/movies", async (context) =>
      context.json(
        await recommendations.read({
          request: context.req.raw,
          isCurrent: () => access.admit(context.req.raw).status === 200,
        }),
      ),
    );
    app.post("/actions/synthetic-press", async (context) =>
      context.json(
        await Actions.execute({
          settings: settings.action,
          request: context.req.raw,
          isCurrent: () => access.admit(context.req.raw).status === 200,
        }),
      ),
    );
    return {
      app,
      replaceCredentials: (input: unknown) => {
        access.replaceCredentials(input);
        recommendations.retire();
      },
    };
  },

  async start(input: unknown) {
    const settings = AppConfig.parse(input);
    const service = AppServer.create(settings);
    const server = await Access.listen({
      settings: settings.host,
      dispatch: (incoming, outgoing) => dispatch({ fetch: service.app.fetch, incoming, outgoing }),
    });
    return { server, replaceCredentials: service.replaceCredentials };
  },
};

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
