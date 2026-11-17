import { z } from "zod";
import { Config } from "../../companion/src/config";
import { Recommendations } from "./recommendations/main";

const configuration = z.strictObject({
  host: z.unknown(),
  recommendations: z.unknown().optional(),
});

function parse(input: unknown) {
  try {
    const parsed = configuration.parse(input);
    return {
      host: Config.parse(parsed.host),
      recommendations:
        parsed.recommendations === undefined
          ? undefined
          : Recommendations.parseConfig(parsed.recommendations),
    };
  } catch {
    throw new Error("Invalid app server configuration");
  }
}

export const AppConfig = { parse };
