import { expect, test } from "bun:test";
import { formOptions } from "./main";

test("new shortcuts start blank and editing preserves the saved fields", () => {
  expect(formOptions.customApp(null).defaultValues).toEqual({ name: "", appId: "" });
  const app = { name: "My app", appId: "com.example.app" };
  expect(formOptions.customApp(app).defaultValues).toEqual(app);
});
