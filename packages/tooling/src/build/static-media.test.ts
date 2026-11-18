import { expect, test } from "bun:test";
import { StaticMedia } from "./static-media";

test("preview media serving accepts only generated image paths", () => {
  expect(StaticMedia.response("/media/abcd1234.jpg")).toBeInstanceOf(Response);
  for (const path of [
    "/.env",
    "/media/../main.js",
    "/media/abc.js",
    "/media/abc.jpg/extra",
    "/media/%2e%2e/env",
    "/other/abc.jpg",
  ]) {
    expect(StaticMedia.response(path)).toBeUndefined();
  }
});
