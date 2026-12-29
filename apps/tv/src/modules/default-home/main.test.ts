import "../../testing/dom";
import { expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { DefaultHome } from "./main";

test("Settings can prefetch the simulated Default Home status", async () => {
  const status = DefaultHome.queryOptions.status;
  expect(status.enabled).toBe(true);

  const client = new QueryClient();
  try {
    expect(await client.query(status)).toEqual({
      apiVersion: 3,
      root: true,
      permitted: true,
      isSelectedHome: false,
    });
  } finally {
    client.clear();
  }
});
