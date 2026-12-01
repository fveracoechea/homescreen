import { createFileRoute } from "@tanstack/react-router";
import { Schema } from "effect";
import { Discovery } from "../modules/discovery/main";

const homeSearch = Schema.Struct({
  trending: Schema.optionalKey(Schema.String),
  trailers: Schema.optionalKey(Schema.String),
  popular: Schema.optionalKey(Schema.String),
});

export const Route = createFileRoute("/")({
  validateSearch: Schema.toStandardSchemaV1(homeSearch),
  component: Discovery.UI.Home,
});
