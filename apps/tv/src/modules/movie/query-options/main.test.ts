import { expect, spyOn, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";
import { queryOptions } from "./main";

test.each([undefined, "", "01", "1000000000"])(
  "movie details reject invalid IDs (%s) without a request",
  async (id) => {
    const queries = new QueryClient();
    const wire = spyOn(globalThis, "fetch");
    try {
      const result = queries.query(queryOptions.detail({ id }));
      await expect(result).rejects.toHaveProperty("_tag", "MediaApi.InvalidMediaId");
      expect(wire).not.toHaveBeenCalled();
    } finally {
      wire.mockRestore();
      queries.clear();
    }
  },
);
