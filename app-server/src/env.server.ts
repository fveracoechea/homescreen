import { AppConfig } from "./config";
import { HostConfig } from "./host-config";

export const AppServerEnv = {
  read() {
    try {
      const raw = Bun.env.APP_SERVER_CONFIG;
      if (!raw || raw.length > 65536) throw new Error();
      const input: unknown = JSON.parse(raw);
      return AppConfig.parse(input);
    } catch {
      throw new Error("Invalid app server configuration");
    }
  },
  readHost() {
    try {
      const raw = Bun.env.APP_SERVER_HOST_CONFIG;
      if (!raw || raw.length > 65536) throw new Error();
      const input: unknown = JSON.parse(raw);
      return HostConfig.parse(input);
    } catch {
      throw new Error("Invalid app server host configuration");
    }
  },
};
