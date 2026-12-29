import { expect, test } from "bun:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { installNativeBridge } from "../../../testing/native-bridge";

test("opening Home Chooser targets the installed Home Chooser app", async () => {
  const requests = installNativeBridge(() => ({ returnValue: true }));
  const { openHomeChooser } = await import("./main");
  const client = new QueryClient();
  try {
    await new MutationObserver(client, openHomeChooser).mutate(undefined);
    expect(requests).toEqual([
      {
        uri: "luna://com.webos.applicationManager/launch",
        parameters: '{"id":"org.webosbrew.homechooser"}',
      },
    ]);
  } finally {
    client.clear();
  }
});
