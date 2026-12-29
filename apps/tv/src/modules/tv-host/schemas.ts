import { Schema } from "effect";

export const HdmiInputId = Schema.NonEmptyString.pipe(Schema.brand("HdmiInputId"));

export const LaunchAppId = Schema.NonEmptyString.pipe(Schema.brand("LaunchAppId"));
