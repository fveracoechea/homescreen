import { configuration, plainInput } from "./validation";
import { hc } from "hono/client";
import type { AppType } from "@homescreen/server/rpc";
import { z } from "zod";
import { statusOutput } from "@homescreen/contracts/home-status/schemas";
import { createTransport } from "./transport";

interface ReadInput {
  signal?: AbortSignal | undefined;
}

const readInput = z.preprocess(
  plainInput,
  z.strictObject({ signal: z.instanceof(AbortSignal).optional() }),
);

/** Keeps the RPC client, credential and bounded transport local to one status scope. */
export function createStatusClient(input: unknown) {
  let settings: z.output<typeof configuration>;
  try {
    settings = configuration.parse(input);
  } catch {
    throw new Error("Invalid synthetic configuration");
  }
  const client = hc<AppType>(settings.origin, {
    headers: { authorization: `Bearer ${settings.credential}` },
    fetch: createTransport(settings),
  });
  return async function read(input: ReadInput) {
    try {
      const { signal } = readInput.parse(input);
      const response = await client.status.primary.$get(
        { query: {} },
        { init: { signal: signal ?? null } },
      );
      if (!response.ok) throw new Error();
      // RPC infers JSON types; the shared contract still validates untrusted wire data.
      return statusOutput.parse(await response.json());
    } catch (error) {
      if (error instanceof Error && error.message === "Status access rejected") throw error;
      throw new Error("Status request failed");
    }
  };
}
