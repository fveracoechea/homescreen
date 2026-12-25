import { defineTransformer } from "orval";
import { preserveIntegers } from "../openapi/preserve-integers";

export const transformDocument = defineTransformer((spec) =>
  Object.assign(spec, preserveIntegers(spec)),
);
