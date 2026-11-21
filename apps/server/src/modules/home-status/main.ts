import type { z } from "zod";
import type { HostSettings } from "../config/main";
import { statusOutput } from "@homescreen/contracts/home-status/schemas";
import { readUpstream } from "./upstream";
import { createStatusClient, type StatusClientInput } from "./client";

export interface StatusReadInput {
  settings: Pick<HostSettings, "entities" | "upstream">;
  key: string;
  signal?: AbortSignal | undefined;
}

export const HomeStatus = {
  client(input: StatusClientInput) {
    return createStatusClient(input);
  },
  async read(input: StatusReadInput): Promise<z.output<typeof statusOutput>> {
    const { settings, key, signal } = input;
    if (key !== "primary") return { availability: "unavailable" };
    try {
      const result = await readUpstream({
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
