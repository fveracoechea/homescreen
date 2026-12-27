import { useEffect, useState } from "react";
import { nordWallpapers } from "../../../design-tokens/theme";
import { startWallpaperRotation } from "./rotation";

interface WallpaperLayer {
  url: string;
  photo: boolean;
}

interface WallpaperFrame {
  current: WallpaperLayer;
  previous?: WallpaperLayer;
}

function initialWallpaper() {
  const first = document.documentElement.dataset.homeWallpaper;
  return Math.max(
    0,
    nordWallpapers.findIndex(({ id }) => String(id) === first),
  );
}

export function HomeWallpaper() {
  const [start] = useState(initialWallpaper);
  const selected = nordWallpapers[start] ?? nordWallpapers[0];
  const [{ current, previous }, setFrame] = useState<WallpaperFrame>({
    current: { url: selected.preview, photo: false },
  });

  useEffect(
    function loadWallpapers() {
      return startWallpaperRotation({
        start,
        show(url) {
          setFrame((frame) =>
            frame.current.url === url
              ? frame
              : { current: { url, photo: true }, previous: frame.current },
          );
        },
      });
    },
    [start],
  );

  return (
    <div
      data-slot="home-wallpapers"
      className="pointer-events-none absolute grid"
      aria-hidden="true"
    >
      {(previous ? [previous, current] : [current]).map((layer) => {
        const active = layer === current;
        const entering = active && previous !== undefined;

        return (
          <div
            key={layer.url}
            data-slot={active ? "home-wallpaper" : undefined}
            data-photo={layer.photo ? "" : undefined}
            className="col-start-1 row-start-1 bg-cover [background-position:center_44%]"
            data-entering={entering ? "" : undefined}
            onAnimationEnd={
              entering
                ? () => setFrame((frame) => (frame.current === current ? { current } : frame))
                : undefined
            }
            style={{ backgroundImage: `url("${layer.url}")` }}
          />
        );
      })}
    </div>
  );
}
