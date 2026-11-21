import { app } from "./main";
import { createBindings, replaceCredentials } from "./bindings";
import { Config } from "./modules/config/main";
import type { Settings } from "./modules/config/main";
import { Access } from "./modules/access/main";
import { dispatch } from "./lib/dispatch";
import { createTmdbEnv, ValidationError } from "./tmdb-env.server";

export async function startServer(settings: Settings) {
  const bindings = createBindings(settings);
  const server = await Access.listen({
    settings: bindings.settings.host,
    dispatch: (incoming, outgoing) =>
      dispatch({ fetch: (request) => app.fetch(request, bindings), incoming, outgoing }),
  });
  return { server, replaceCredentials: (input: unknown) => replaceCredentials(bindings, input) };
}

if (import.meta.main) {
  try {
    if (process.argv.slice(2).includes("--tmdb")) createTmdbEnv();
    const service = await startServer(Config.read());
    const stop = () => {
      service.server.stop().catch(() => {
        console.error("App server shutdown failed");
        process.exitCode = 1;
      });
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
  } catch (error) {
    console.error(error instanceof ValidationError ? error.message : "App server startup failed");
    process.exitCode = 1;
  }
}
