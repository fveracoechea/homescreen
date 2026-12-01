import { expect, test } from "bun:test";
import { renderToStaticMarkup as render } from "react-dom/server";
import { Trailers } from "./main";

test("trailer actions allow only a YouTube video key and build the exact watch URL", () => {
  expect(Trailers.watchUrl("X1aFkAkFASk")).toBe("https://www.youtube.com/watch?v=X1aFkAkFASk");
  for (const key of [
    "",
    "short",
    "https://evil.test",
    "abcdefghijk?next=x",
    "abcdefghij!",
    "abcdefghijkl",
  ])
    expect(Trailers.watchUrl(key)).toBeUndefined();
  const markup = render(
    <Trailers.UI.VideoLink
      video={{ key: "X1aFkAkFASk", name: "Official trailer" }}
      navId="trailer"
      row="videos"
    />,
  );
  expect(markup).toContain("https://www.youtube.com/watch?v=X1aFkAkFASk");
  expect(markup).toContain("Open YouTube link");
  expect(markup).toContain('target="_blank"');
  expect(markup).toContain("noopener noreferrer");
  expect(
    render(
      <Trailers.UI.VideoLink
        video={{ key: "invalid", name: "Invalid" }}
        navId="bad"
        row="videos"
      />,
    ),
  ).toBe("");
});
