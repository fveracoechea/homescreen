import { Schema } from "effect";

export class MediaUnavailable extends Schema.TaggedError<
  MediaUnavailable,
  { readonly brand: unique symbol }
>()("MediaUnavailable", {}) {}
