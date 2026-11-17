import { z } from "zod";
import { Config } from "../../companion/src/config";

const configuration = z.strictObject({ host: z.unknown() });

function parse(input: unknown) {
  try {
    const parsed = configuration.parse(input);
    return { host: Config.parse(parsed.host) };
  } catch {
    throw new Error("Invalid app server configuration");
  }
}

export const AppConfig = { parse };
