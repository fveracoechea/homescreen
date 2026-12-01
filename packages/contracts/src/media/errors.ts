import { Schema } from "effect";
import { MediaIdText } from "./schemas";
import { ShowInput } from "./show";

export class MediaUnavailable extends Schema.TaggedError<
  MediaUnavailable,
  { readonly brand: unique symbol }
>()("MediaUnavailable", {}) {}

export class MediaNotFound extends Schema.TaggedError<
  MediaNotFound,
  { readonly brand: unique symbol }
>()("MediaNotFound", { id: Schema.Union([MediaIdText, ShowInput.fields.id]) }) {}
