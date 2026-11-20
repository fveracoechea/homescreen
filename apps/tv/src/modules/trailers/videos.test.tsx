import { expect, test } from "bun:test";
import { render } from "preact-render-to-string";
import { Trailers } from "./main";

test("detail trailers use artwork cards in the official trailer carousel", () => {
  const markup = render(
    <Trailers.UI.Videos
      title="Dune: Part Two"
      artwork="/media/dune-backdrop.jpg"
      videos={[
        { key: "X1aFkAkFASk", name: "Official trailer" },
        { key: "Way9Dexny3w", name: "Official trailer 2" },
      ]}
    />,
  );
  expect(markup).toContain('aria-label="Official trailers"');
  expect(markup.match(/src="\/media\/dune-backdrop.jpg"/g) ?? []).toHaveLength(2);
  expect(markup).toContain("aspect-video");
  expect(markup).toContain("Watch Dune: Part Two: Official trailer on YouTube (new tab)");
  expect(markup).toContain('data-nav-id="video-X1aFkAkFASk"');
  expect(markup).toContain('data-nav-id="video-Way9Dexny3w"');
  expect(markup).toContain('data-nav-row="videos"');
  expect(markup).toContain("https://www.youtube.com/watch?v=X1aFkAkFASk");
  expect(markup).toContain('target="_blank"');
  expect(markup).toContain("noopener noreferrer");
  expect(markup).not.toContain("Open YouTube link");
});

test("detail trailers handle missing artwork and empty video collections", () => {
  const withoutArtwork = render(
    <Trailers.UI.Videos
      title="Dune: Part Two"
      artwork={null}
      videos={[{ key: "X1aFkAkFASk", name: "Official trailer" }]}
    />,
  );
  expect(withoutArtwork).not.toContain("<img");
  expect(withoutArtwork).toContain("https://www.youtube.com/watch?v=X1aFkAkFASk");
  const empty = render(<Trailers.UI.Videos title="Dune: Part Two" artwork={null} videos={[]} />);
  expect(empty).toContain("No official YouTube trailers available.");
  expect(empty).not.toContain("<ol");
});

test("live trailers each use their own YouTube thumbnail without loading embedded players", () => {
  const markup = render(
    <Trailers.UI.Videos
      title="Dune"
      artwork="/media/dune-backdrop.jpg"
      source="live"
      videos={[
        { key: "X1aFkAkFASk", name: "Official trailer" },
        { key: "Way9Dexny3w", name: "Official trailer 2" },
      ]}
    />,
  );
  expect(markup).toContain('src="https://i.ytimg.com/vi/X1aFkAkFASk/maxresdefault.jpg"');
  expect(markup).toContain('src="https://i.ytimg.com/vi/Way9Dexny3w/maxresdefault.jpg"');
  expect(markup).not.toContain("<iframe");
});
