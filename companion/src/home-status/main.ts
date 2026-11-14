import type { z } from "zod";
import type { CompanionConfig } from "../config";
import { statusOutput } from "./schemas";
import { upstream } from "./upstream";

function create(settings: Pick<CompanionConfig, "entities" | "upstream">) {
  const readUpstream = upstream.create(settings.upstream, settings.entities.primary);
  async function read(key: string, signal?: AbortSignal): Promise<z.output<typeof statusOutput>> {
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
}

export const HomeStatus = { create };
