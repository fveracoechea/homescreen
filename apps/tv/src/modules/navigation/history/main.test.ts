import { expect, test } from "bun:test";
import { createMemoryHistory } from "@tanstack/history";
import { History } from "./main";

test("traversal identifies the destination entry when two entries have the same URL", () => {
  const history = createMemoryHistory({ initialEntries: ["/explore"] });
  try {
    const isTraversal = History.trackTraversal(history);
    const first = history.location.state;
    history.push("/explore");
    const second = history.location.state;
    expect(isTraversal(second)).toBe(false);

    history.back();
    expect(isTraversal(first)).toBe(true);
    expect(isTraversal(second)).toBe(false);

    history.forward();
    expect(isTraversal(second)).toBe(true);
    expect(isTraversal(first)).toBe(false);

    history.replace("/explore");
    expect(isTraversal(history.location.state)).toBe(false);
  } finally {
    history.destroy();
  }
});
