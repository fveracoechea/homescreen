import { nordWallpapers } from "../../../design-tokens/theme";
import { Env } from "../../../env";

const wallpaperInterval = 8_000;

interface PreparePhotoInput {
  index: number;
  onDecoded?: (ready: boolean) => void;
}

function preparePhoto(input: PreparePhotoInput) {
  const { index, onDecoded } = input;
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

interface RotationInput {
  start: number;
  show: (url: string) => void;
}

export function startWallpaperRotation(input: RotationInput) {
  if (!Env.apiUrl && location.protocol === "file:") return;

  const { start, show } = input;
  let showingPhoto = false;
  let candidate = (start + 1) % nordWallpapers.length;
  let first: ReturnType<typeof preparePhoto> | undefined;
  let next: ReturnType<typeof preparePhoto> | undefined;

  function display(url: string) {
    showingPhoto = true;
    show(url);
  }

  function prepareNext() {
    if (navigator.onLine) next ??= preparePhoto({ index: candidate });
  }

  function loadSelected() {
    if (showingPhoto || !navigator.onLine || first) return;
    const selected = preparePhoto({
      index: start,
      onDecoded(ready) {
        if (first !== selected) return;
        first = undefined;
        if (ready) display(selected.url);
      },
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

  function resume() {
    loadSelected();
    prepareNext();
  }

  resume();
  const timer = setInterval(rotate, wallpaperInterval);
  window.addEventListener("online", resume);
  return () => {
    clearInterval(timer);
    window.removeEventListener("online", resume);
    first?.cancel();
    first = undefined;
    next?.cancel();
    next = undefined;
  };
}
