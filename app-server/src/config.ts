import { z } from "zod";
import { HostConfig } from "./host-config";
import { Recommendations } from "./modules/recommendations/main";
import { Actions } from "./modules/actions/main";

const configuration = z.strictObject({
  host: z.unknown(),
  recommendations: z.unknown().optional(),
  action: z.unknown().optional(),
});

export const AppConfig = {
  parse(input: unknown) {
    try {
      const parsed = configuration.parse(input);
      return {
        host: HostConfig.parse(parsed.host),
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
};
