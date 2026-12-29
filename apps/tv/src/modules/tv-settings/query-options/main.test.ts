import { expect, test } from "bun:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { installNativeBridge } from "../../../testing/native-bridge";

test("opening LG All Settings launches the Settings app without a panel override", async () => {
  const requests = installNativeBridge(() => ({ returnValue: true }));
  const { openAllSettings } = await import("./main");
  const client = new QueryClient();
  try {
    await new MutationObserver(client, openAllSettings).mutate(undefined);
    expect(requests).toEqual([
      {
        uri: "luna://com.webos.applicationManager/launch",
        parameters: '{"id":"com.palm.app.settings"}',
      },
    ]);
  } finally {
    client.clear();
  }
});
