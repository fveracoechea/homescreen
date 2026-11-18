import * as zod from "zod";

/**
 * Add items to a list.
 * @summary Add Items
 */
export const ListAddItemsParams = zod.strictObject({
  list_id: zod.int(),
});

export const ListAddItemsBody = zod.strictObject({
  items: zod
    .array(
      zod.strictObject({
        media_type: zod.string().optional(),
        media_id: zod.int().optional(),
      }),
    )
    .optional(),
});

export const ListAddItemsResponse = zod.object({
  status_message: zod.string().optional(),
  results: zod
    .array(
      zod.object({
        media_type: zod.string().optional(),
        media_id: zod.int().optional(),
        success: zod.boolean().optional(),
      }),
    )
    .optional(),
  success: zod.boolean().optional(),
  status_code: zod.int().optional(),
});
