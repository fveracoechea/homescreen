import { expect, test } from "bun:test";
import { MutationObserver, QueryClient } from "@tanstack/react-query";
import { installNativeBridge } from "../../../testing/native-bridge";

test("selecting the picker opens the TV overlay without resolving an HDMI input", async () => {
  const requests = installNativeBridge(() => ({ returnValue: true }));
  const { selectInput } = await import("./main");
  const client = new QueryClient();
  try {
    await new MutationObserver(client, selectInput).mutate({
      selection: { kind: "picker" },
      signal: new AbortController().signal,
    });
    expect(requests).toEqual([
      { uri: "luna://com.webos.surfacemanager/showInputPicker", parameters: "{}" },
    ]);
  } finally {
    client.clear();
  }
});
