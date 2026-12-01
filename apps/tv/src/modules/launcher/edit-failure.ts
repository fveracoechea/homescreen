import { Data } from "effect";

type Failures = Data.TaggedEnum<{
  InvalidFavorite: {};
  AlreadyPinned: {};
  SupportedAppAlreadyPinned: {};
  PinLimitReached: { limit: number };
  CustomAppRemoved: {};
  AppIdInUse: {};
  CustomAppLimitReached: { limit: number };
  NotPinned: {};
  CannotMove: {};
  UnsupportedTarget: {};
}>;

export type EditFailure<Tag extends Failures["_tag"] = Failures["_tag"]> = Extract<
  Failures,
  { _tag: Tag }
>;

export const EditFailure = Data.taggedEnum<Failures>();
