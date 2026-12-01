import { useEffect, useState } from "react";
import { nordWallpapers } from "../../../design-tokens/theme";

const wallpaperInterval = 8_000;

interface WallpaperFrame {
  current: number;
  previous?: number;
}

function wallpaperUrl(file: string) {
  return `./media/${file}`;
}

function initialWallpaper() {
  const first = document.documentElement.dataset.homeWallpaper;
  return Math.max(
    0,
    nordWallpapers.findIndex(({ file }) => file === first),
  );
}

export function HomeWallpaper() {
  const [start] = useState(initialWallpaper);
  const [{ current, previous }, setFrame] = useState<WallpaperFrame>({ current: start });

  useEffect(
    function rotateWallpapers() {
      let candidate = start;
      let timeout: ReturnType<typeof setTimeout>;

      function scheduleNext() {
        const next = (candidate + 1) % nordWallpapers.length;
        candidate = next;
        const wallpaper = nordWallpapers[next] ?? nordWallpapers[0];
        const image = new window.Image();
        image.src = wallpaperUrl(wallpaper.file);
        let ready = false;
        image.decode().then(
          () => {
            ready = true;
          },
          () => {},
        );
        timeout = setTimeout(() => {
          if (ready) {
            setFrame((frame) =>
              frame.current === next ? frame : { current: next, previous: frame.current },
            );
          }
          scheduleNext();
        }, wallpaperInterval);
      }

      scheduleNext();
      return () => clearTimeout(timeout);
    },
    [start],
  );

  return (
    <div className="home-wallpapers pointer-events-none absolute grid" aria-hidden="true">
      {(previous === undefined ? [current] : [previous, current]).map((index) => {
        const { file, width, height } = nordWallpapers[index] ?? nordWallpapers[0];
        const entering = index === current && previous !== undefined;

        return (
          <div
            key={file}
            className="home-wallpaper-frame"
            data-entering={entering ? "" : undefined}
            onAnimationEnd={entering ? () => setFrame({ current }) : undefined}
          >
            <div
              data-slot={index === current ? "home-wallpaper" : undefined}
              className="home-wallpaper relative"
              style={{
                aspectRatio: `${width} / ${height}`,
                backgroundImage: `url("${wallpaperUrl(file)}")`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
