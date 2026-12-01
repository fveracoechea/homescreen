import { MediaUnavailable, type MediaNotFound } from "@homescreen/contracts/media/main";
import { Cause, Exit, Option, Schema } from "effect";
import type { RpcClientError } from "effect/rpc/RpcClientError";

export class InvalidMediaId extends Schema.TaggedError<
  InvalidMediaId,
  { readonly brand: unique symbol }
>()("InvalidMediaId", {}) {}

export type DetailQueryError = InvalidMediaId | MediaNotFound | MediaUnavailable;

export function detailValue<A>(
  exit: Exit.Exit<A, MediaNotFound | MediaUnavailable | RpcClientError>,
): A {
  if (Exit.isSuccess(exit)) return exit.value;
  const error = Option.getOrUndefined(Cause.findErrorOption(exit.cause));
  if (error?._tag === "MediaNotFound" || error?._tag === "MediaUnavailable") throw error;
  throw new MediaUnavailable();
}
