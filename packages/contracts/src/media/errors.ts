import { Schema } from "effect";
import { FilmId } from "./film";

export class MediaUnavailable extends Schema.TaggedError<
  MediaUnavailable,
  { readonly brand: unique symbol }
>()("MediaUnavailable", {}) {}

export class MediaNotFound extends Schema.TaggedError<
  MediaNotFound,
  { readonly brand: unique symbol }
>()("MediaNotFound", { id: FilmId }) {}
