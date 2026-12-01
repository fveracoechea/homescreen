import { Schema } from "effect";

export class MediaUnavailable extends Schema.TaggedError<
  MediaUnavailable,
  { readonly brand: unique symbol }
>()("MediaUnavailable", {}) {}

export class MediaNotFound extends Schema.TaggedError<
  MediaNotFound,
  { readonly brand: unique symbol }
>()("MediaNotFound", { id: Schema.Int.check(Schema.isGreaterThan(0)) }) {}
