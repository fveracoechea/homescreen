import { expect, test } from "bun:test";
import { Account } from "./main";

test("account username selector does not invent a missing wire value", () => {
  expect(Account.selectors.username({ username: "Alice" })).toBe("Alice");
  expect(Account.selectors.username({})).toBe("Unnamed account");
});
