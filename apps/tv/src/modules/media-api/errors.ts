import { Schema } from "effect";

export class InvalidMediaId extends Schema.TaggedError<
  InvalidMediaId,
  { readonly brand: unique symbol }
>()("MediaApi.InvalidMediaId", {}) {}
