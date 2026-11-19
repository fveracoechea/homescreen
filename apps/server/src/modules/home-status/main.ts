import type { z } from "zod";
import type { HostSettings } from "../config/main";
import { statusOutput } from "@homescreen/contracts/home-status/schemas";
import { upstream } from "./upstream";
import { createStatusClient, type StatusClientInput } from "./client";

export interface StatusReadInput {
  key: string;
  signal?: AbortSignal | undefined;
}

export const HomeStatus = {
  client(input: StatusClientInput) {
    return createStatusClient(input);
  },
  /** Binds validation and transport once to this instance's synthetic entity and credential. */
  create(settings: Pick<HostSettings, "entities" | "upstream">) {
    const read = upstream.create({
      settings: settings.upstream,
      entity: settings.entities.primary,
    });
    return {
      async read(input: StatusReadInput): Promise<z.output<typeof statusOutput>> {
        const { key, signal } = input;
        if (key !== "primary") return { availability: "unavailable" };
        try {
          const result = await read({ signal });
          if (result.state === "unavailable" || result.state === "unknown")
            return { availability: "unavailable" };
          return statusOutput.parse({ availability: "available", state: result.state });
        } catch {
          return { availability: "unavailable" };
        }
      },
    };
  },
};
