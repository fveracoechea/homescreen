import type { z } from "zod";
import type { HostSettings } from "../../host-config";
import { statusOutput } from "./schemas";
import { upstream } from "./upstream";
import { HomeStatusClient, type StatusClientInput } from "./client";

interface StatusReadInput {
  key: string;
  signal?: AbortSignal | undefined;
}

export const HomeStatus = {
  client(input: StatusClientInput) {
    return HomeStatusClient.create(input);
  },
  create(settings: Pick<HostSettings, "entities" | "upstream">) {
    const readUpstream = upstream.create({
      settings: settings.upstream,
      entity: settings.entities.primary,
    });
    async function read(input: StatusReadInput): Promise<z.output<typeof statusOutput>> {
      const { key, signal } = input;
      if (key !== "primary") return { availability: "unavailable" };
      try {
        const result = await readUpstream(signal);
        if (result.state === "unavailable" || result.state === "unknown")
          return { availability: "unavailable" };
        return statusOutput.parse({ availability: "available", state: result.state });
      } catch {
        return { availability: "unavailable" };
      }
    }
    return { read };
  },
};
