import { expect, test } from "bun:test";
import { renderToStaticMarkup as render } from "react-dom/server";
import { MediaImage } from "./media-image";

test("posters offer larger sources for TV screens and preserve native image attributes", () => {
  const markup = render(
    <MediaImage
      src="https://image.tmdb.org/t/p/w500/poster.jpg"
      kind="poster"
      sizes="360px"
      alt="Film poster"
      className="rounded"
      loading="lazy"
      width={360}
      height={540}
    />,
  );
  expect(markup).toContain("https://image.tmdb.org/t/p/w780/poster.jpg 780w");
  expect(markup).toContain("https://image.tmdb.org/t/p/w342/poster.jpg 342w");
  expect(markup).toContain('sizes="360px"');
  expect(markup).toContain('alt="Film poster"');
  expect(markup).toContain('class="rounded"');
  expect(markup).toContain('loading="lazy"');
  expect(markup).toContain('width="360"');
  expect(markup).toContain('height="540"');
  expect(markup).toContain(
    'srcSet="https://image.tmdb.org/t/p/w185/poster.jpg 185w, https://image.tmdb.org/t/p/w342/poster.jpg 342w, https://image.tmdb.org/t/p/w500/poster.jpg 500w, https://image.tmdb.org/t/p/w780/poster.jpg 780w"',
  );
});

test("backdrops use originals above 1280px without discarding smaller screen sources", () => {
  const markup = render(
    <MediaImage src="https://image.tmdb.org/t/p/w780/backdrop.jpg" kind="backdrop" alt="" />,
  );
  expect(markup).toContain('src="https://image.tmdb.org/t/p/original/backdrop.jpg"');
  expect(markup).toContain('media="(max-width: 1280px)"');
  expect(markup).toContain('sizes="100vw"');
  expect(markup).toContain('loading="lazy"');
  expect(markup).toContain(
    'srcSet="https://image.tmdb.org/t/p/w780/backdrop.jpg 780w, https://image.tmdb.org/t/p/w1280/backdrop.jpg 1280w"',
  );
});

test("all image kinds use native lazy loading by default", () => {
  for (const kind of ["backdrop", "poster", "portrait", "thumbnail"] as const) {
    expect(render(<MediaImage src="./media/local.jpg" kind={kind} alt="" />)).toContain(
      'loading="lazy"',
    );
  }
});

test("trailer thumbnails stay resized instead of downloading original backdrops", () => {
  const markup = render(
    <MediaImage
      src="https://image.tmdb.org/t/p/w780/backdrop.webp"
      kind="thumbnail"
      sizes="25vw"
      alt=""
    />,
  );
  expect(markup).toContain("https://image.tmdb.org/t/p/w1280/backdrop.webp 1280w");
  expect(markup).toContain("https://image.tmdb.org/t/p/w300/backdrop.webp 300w");
  expect(markup).not.toContain("/original/");
});

test("cast portraits are not limited to tiny profile thumbnails", () => {
  expect(
    render(
      <MediaImage
        src="https://image.tmdb.org/t/p/w185/portrait.png"
        kind="portrait"
        alt=""
        loading="lazy"
      />,
    ),
  ).toContain('src="https://image.tmdb.org/t/p/original/portrait.png"');
});

test("local and non-TMDB images are never rewritten into CDN URLs", () => {
  for (const src of [
    "./media/local.jpg",
    "prefixhttps://image.tmdb.org/t/p/w780/art.jpg",
    "https://example.com/t/p/w780/art.jpg",
    "https://image.tmdb.org.evil.example/t/p/w780/art.jpg",
    "https://image.tmdb.org/t/p/w780/art.jpg?token=private",
  ]) {
    const markup = render(<MediaImage src={src} kind="poster" alt="" />);
    expect(markup).toContain(`src="${src}"`);
    expect(markup).not.toContain("srcset");
  }
});
