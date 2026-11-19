export function readConfigInput(): unknown {
  try {
    const raw = Bun.env.APP_SERVER_CONFIG;
    if (!raw || raw.length > 65536) throw new Error();
    return JSON.parse(raw);
  } catch {
    throw new Error("Invalid app server configuration");
  }
}
