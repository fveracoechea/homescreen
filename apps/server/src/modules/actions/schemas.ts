import { z } from "zod";

const emptyQuery = z.record(z.string(), z.never());
export const actionRequest = z.strictObject({
  method: z.literal("POST"),
  path: z.literal("/actions/synthetic-press"),
  query: emptyQuery,
  body: z.null(),
});
export const actionOutput = z.strictObject({
  outcome: z.enum(["accepted", "unknown", "not_submitted"]),
});
export const actionRoutes = {
  "@post/actions/synthetic-press": {
    input: z.undefined(),
    query: emptyQuery,
    output: actionOutput,
  },
};
export const pressInput = z.strictObject({
  entity_id: z.literal("input_button.synthetic_primary"),
});
export const pressRoutes = {
  "@post/api/services/input_button/press": { input: pressInput, output: z.tuple([]) },
};
