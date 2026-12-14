import { expect, test } from "bun:test";
import { renderToStaticMarkup as render } from "react-dom/server";
import { Backdrop } from "./backdrop";

test("full-width TMDB backdrops use originals with smaller screen alternatives", () => {
  const markup = render(
    <Backdrop image="https://image.tmdb.org/t/p/w780/backdrop.jpg" labelledBy="title">
      <h1 id="title">A film</h1>
    </Backdrop>,
  );
  expect(markup).toContain('src="https://image.tmdb.org/t/p/original/backdrop.jpg"');
  expect(markup).toContain('media="(max-width: 1280px)"');
  expect(markup).toContain(
    'srcSet="https://image.tmdb.org/t/p/w780/backdrop.jpg 780w, https://image.tmdb.org/t/p/w1280/backdrop.jpg 1280w"',
  );
  expect(markup).toContain('sizes="100vw"');
  expect(markup).toMatch(/fetchpriority="high"/i);
  expect(markup).toContain('aria-labelledby="title"');
});

test("bundled artwork stays local and missing artwork keeps its content", () => {
  const local = render(
    <Backdrop image="./media/backdrop.jpg" labelledBy="title">
      <h1 id="title">Offline film</h1>
    </Backdrop>,
  );
  expect(local).toContain('src="./media/backdrop.jpg"');
  expect(local).not.toContain("<source");
  expect(local).not.toContain("image.tmdb.org");
  const missing = render(
    <Backdrop image={null} labelledBy="title">
      <h1 id="title">Film without artwork</h1>
    </Backdrop>,
  );
  expect(missing).not.toContain("<img");
  expect(missing).toContain("Film without artwork");
});
