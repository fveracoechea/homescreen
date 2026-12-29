import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { installNativeBridge } from "../../testing/native-bridge";

test("Settings prefetch uses remote directions when LG All Settings is missing", async () => {
  const requests = installNativeBridge(() => ({ returnValue: true, exist: false }));
  const { TvSettings } = await import("./main");
  const client = new QueryClient();
  try {
    const destination = await client.fetchQuery(TvSettings.queryOptions.allSettingsDestination);
    expect(destination).toBe("remoteInstructions");
    expect(requests).toEqual([
      {
        uri: "luna://com.webos.applicationManager/getAppLoadStatus",
        parameters: '{"appId":"com.palm.app.settings"}',
      },
    ]);
  } finally {
    client.clear();
  }
});
