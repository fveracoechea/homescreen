import { Hono } from "hono";
import { Access } from "./modules/access/main";
import { HostConfig } from "./host-config";
import { HomeStatus } from "./modules/home-status/main";
import { ServerEnv } from "./tmdb-env.server";
import { AppServerEnv } from "./env.server";
import { dispatch } from "./dispatch";

export const StatusServer = {
  async start(input: unknown) {
    const settings = HostConfig.parse(input);
    const access = Access.create(settings);
    const status = HomeStatus.create(settings);
    const app = new Hono();
    app.use("*", async (context, next) => {
      await next();
      if (context.res.status !== 200) context.header("content-type", "text/plain");
    });
    app.use("*", access.middleware);
    app.get("/status/primary", async (context) =>
      context.json(await status.read({ key: "primary", signal: context.req.raw.signal })),
    );
    app.onError((_error, context) =>
      context.text("Request failed", 500, { "cache-control": "no-store" }),
    );
    const server = await Access.listen({
      settings,
      dispatch: (incoming, outgoing) => dispatch({ fetch: app.fetch, incoming, outgoing }),
    });
    return { server, replaceCredentials: access.replaceCredentials };
  },
};

if (import.meta.main) {
  try {
    if (process.argv.slice(2).includes("--tmdb")) ServerEnv.parse();
    const service = await StatusServer.start(AppServerEnv.readHost());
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
