import "../../testing/dom";
import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { DefaultHome } from "./main";

test("Settings can prefetch the simulated Default Home status", async () => {
  const client = new QueryClient();
  try {
    const status = await client.fetchQuery(DefaultHome.queryOptions.status);
    expect(status).toEqual({
      apiVersion: 3,
      root: true,
      permitted: true,
      isSelectedHome: false,
    });
  } finally {
    client.clear();
  }
});
