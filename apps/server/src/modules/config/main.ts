import { z } from "zod";
import { credentials, hostConfiguration } from "./validation";
import { readConfigInput } from "./env.server";
import { Recommendations } from "../recommendations/main";
import { Actions } from "../actions/main";

const configuration = z.strictObject({
  host: hostConfiguration,
  recommendations: z.unknown().optional(),
  action: z.unknown().optional(),
});

export type HostSettings = z.output<typeof hostConfiguration>;
export type Settings = ReturnType<typeof Config.parse>;

export const Config = {
  read() {
    return Config.parse(readConfigInput());
  },

  parse(input: unknown) {
    try {
      const parsed = configuration.parse(input);
      return {
        host: parsed.host,
        action: parsed.action === undefined ? undefined : Actions.parseConfig(parsed.action),
        recommendations:
          parsed.recommendations === undefined
            ? undefined
            : Recommendations.parseConfig(parsed.recommendations),
      };
    } catch {
      throw new Error("Invalid app server configuration");
    }
  },

  parseCredentials(input: unknown) {
    const result = credentials.safeParse(input);
    if (!result.success) throw new Error("Invalid app server host configuration");
    return result.data;
  },
};
