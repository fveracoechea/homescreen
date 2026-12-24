import { expect, test } from "bun:test";
import { mutationOptions, queryOptions, type TvAdapter } from "./main";

test("different launch adapters do not share check or mutation keys", () => {
  const adapter = { scope: "shared", kind: "demo" } satisfies TvAdapter;
  const input = { adapter, appId: "com.example.app" };
  const other = { ...input, adapter: { ...adapter } };
  expect(queryOptions.check(input).queryKey).not.toEqual(queryOptions.check(other).queryKey);
  expect(mutationOptions.launch(input).mutationKey).not.toEqual(
    mutationOptions.launch(other).mutationKey,
  );
  expect(queryOptions.checkCustom(input).enabled).toBe(false);
  expect(queryOptions.checkCustom(input).queryKey).not.toEqual(queryOptions.check(input).queryKey);
});
