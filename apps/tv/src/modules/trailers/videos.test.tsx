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
  expect(markup.match(/src="https:\/\/i.ytimg.com\/vi\//g) ?? []).toHaveLength(2);
  expect(markup).toContain("aspect-video");
  expect(markup).toContain("Watch Dune: Part Two: Official trailer on YouTube (new tab)");
  expect(markup).toContain('data-nav-id="video-X1aFkAkFASk"');
  expect(markup).toContain('data-nav-id="video-Way9Dexny3w"');
  expect(markup).toContain('data-nav-row="videos"');
  expect(markup).toContain("https://www.youtube.com/watch?v=X1aFkAkFASk");
  expect(markup).toContain('target="_blank"');
  expect(markup).toContain("noopener noreferrer");
  expect(markup).not.toContain("Open YouTube link");
  expect(markup).not.toContain('aria-label="Previous videos"');
  expect(markup).not.toContain('aria-label="Next videos"');
});

test.each([0, 1, 2, 3, 4])("%i videos use native scrolling without navigation buttons", (count) => {
  const videos = [
    { key: "X1aFkAkFASk", name: "Trailer 1" },
    { key: "Way9Dexny3w", name: "Trailer 2" },
    { key: "dQw4w9WgXcQ", name: "Trailer 3" },
    { key: "aqz-KE-bpKQ", name: "Trailer 4" },
  ].slice(0, count);
  const markup = render(<Trailers.UI.Videos title="A film" artwork={null} videos={videos} />);
  expect(markup).not.toContain("<button");
  expect(markup.match(/data-nav-row="videos"/g) ?? []).toHaveLength(count);
  if (count > 0) {
    expect(markup).toContain('id="official-trailers"');
    expect(markup).toContain("snap-mandatory");
    expect(markup).toContain("overflow-x-auto");
  }
});

test("detail trailers handle missing artwork and empty video collections", () => {
  const withoutArtwork = render(
    <Trailers.UI.Videos
      title="Dune: Part Two"
      artwork={null}
      videos={[{ key: "X1aFkAkFASk", name: "Official trailer" }]}
    />,
  );
  expect(withoutArtwork).toContain('src="https://i.ytimg.com/vi/X1aFkAkFASk/maxresdefault.jpg"');
  expect(withoutArtwork).toContain("https://www.youtube.com/watch?v=X1aFkAkFASk");
  const empty = render(<Trailers.UI.Videos title="Dune: Part Two" artwork={null} videos={[]} />);
  expect(empty).not.toContain("No official YouTube trailers available.");
  expect(empty).toContain("No videos yet");
  expect(empty).toContain("There are no trailers or clips listed for this title.");
  expect(empty).toContain("<h3");
  expect(empty).not.toContain("<ol");
});

test("live trailers each use their own YouTube thumbnail without loading embedded players", () => {
  const markup = render(
    <Trailers.UI.Videos
      title="Dune"
      artwork="/media/dune-backdrop.jpg"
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
