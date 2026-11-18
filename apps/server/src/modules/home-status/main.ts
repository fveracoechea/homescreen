import type { z } from "zod";
import type { HostSettings } from "../../host-config";
import { statusOutput } from "@homescreen/contracts/home-status/schemas";
import { upstream } from "./upstream";
import { HomeStatusClient, type StatusClientInput } from "./client";

interface StatusReadInput {
  settings: Pick<HostSettings, "entities" | "upstream">;
  key: string;
  signal?: AbortSignal | undefined;
}

export const HomeStatus = {
  client(input: StatusClientInput) {
    return HomeStatusClient.create(input);
  },
  /** Reads only the public synthetic key using this caller's startup-validated settings. */
  async read(input: StatusReadInput): Promise<z.output<typeof statusOutput>> {
    const { settings, key, signal } = input;
    if (key !== "primary") return { availability: "unavailable" };
    try {
      const result = await upstream.read({
        settings: settings.upstream,
        entity: settings.entities.primary,
        signal,
      });
      if (result.state === "unavailable" || result.state === "unknown")
        return { availability: "unavailable" };
      return statusOutput.parse({ availability: "available", state: result.state });
    } catch {
      return { availability: "unavailable" };
    }
  },
};
