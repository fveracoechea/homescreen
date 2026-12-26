import { nordWallpapers } from "../../design-tokens/theme";
import { Env } from "../../env";

const wallpaperInterval = 8_000;

function preparePhoto(index: number, onDecoded?: (ready: boolean) => void) {
  const { file } = nordWallpapers[index] ?? nordWallpapers[0];
  const url = `${Env.apiUrl}/wallpapers/${file}`;
  const image = new window.Image();
  let ready = false;
  image.src = url;
  image.decode().then(
    () => {
      ready = true;
      onDecoded?.(true);
    },
    () => onDecoded?.(false),
  );
  return {
    url,
    get ready() {
      return ready;
    },
    cancel: () => image.removeAttribute("src"),
  };
}

export function startWallpaperRotation(start: number, show: (url: string) => void) {
  if (!Env.apiUrl && location.protocol === "file:") return;

  let shown: string | undefined;
  let candidate = (start + 1) % nordWallpapers.length;
  let first: ReturnType<typeof preparePhoto> | undefined;
  let next: ReturnType<typeof preparePhoto> | undefined;

  function display(url: string) {
    shown = url;
    show(url);
  }

  function prepareNext() {
    if (navigator.onLine) next ??= preparePhoto(candidate);
  }

  function loadSelected() {
    if (shown || !navigator.onLine || first) return;
    const selected = preparePhoto(start, (ready) => {
      if (first !== selected) return;
      first = undefined;
      if (ready && !shown) display(selected.url);
      prepareNext();
    });
    first = selected;
  }

  function rotate() {
    if (!next) {
      prepareNext();
      return;
    }
    if (next.ready) {
      first?.cancel();
      first = undefined;
      display(next.url);
    } else {
      next.cancel();
    }
    next = undefined;
    candidate = (candidate + 1) % nordWallpapers.length;
    prepareNext();
  }

  loadSelected();
  const timer = setInterval(rotate, wallpaperInterval);
  window.addEventListener("online", loadSelected);
  return () => {
    clearInterval(timer);
    window.removeEventListener("online", loadSelected);
    first?.cancel();
    first = undefined;
    next?.cancel();
  };
}
