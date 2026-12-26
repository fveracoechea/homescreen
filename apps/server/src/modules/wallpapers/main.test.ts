import { afterAll, expect, test } from "bun:test";
import { HttpRouter } from "effect/http";
import { Wallpapers } from "./main";

const server = HttpRouter.toWebHandler(Wallpapers.layer, { disableLogger: true });
afterAll(server.dispose);

test("serves only the prepared Home photo at its immutable URL", async () => {
  const base = "http://localhost/wallpapers/";
  const file = await new Bun.Glob("*.webp").scan({ cwd: `${import.meta.dir}/photos` }).next();
  const url = `${base}${String(file.value)}`;
  const response = await server.handler(new Request(url));
  const bytes = await response.bytes();
  const hash = new Bun.CryptoHasher("sha256").update(bytes).digest("hex");

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toBe("image/webp");
  expect(response.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  expect(file.value).toBe(`${hash.slice(0, 16)}.webp`);
  expect(await new Bun.Image(bytes).metadata()).toEqual({
    format: "webp",
    width: 1920,
    height: 1080,
  });

  for (const path of ["", "0000000000000000.webp", "source.jpeg"]) {
    expect((await server.handler(new Request(base + path))).status).toBe(404);
  }
  for (const method of ["HEAD", "POST"]) {
    expect((await server.handler(new Request(url, { method }))).status).toBe(404);
  }
});
