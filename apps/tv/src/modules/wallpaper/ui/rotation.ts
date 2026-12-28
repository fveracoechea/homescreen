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

function shuffledOrder(start: number) {
  const remaining = Array.from(nordWallpapers.keys()).filter((index) => index !== start);
  const order = [start];
  while (remaining.length > 0) {
    const [index] = remaining.splice(Math.floor(Math.random() * remaining.length), 1);
    if (index !== undefined) order.push(index);
  }
  return order;
}

export function startWallpaperRotation(input: RotationInput) {
  if (!Env.apiUrl && location.protocol === "file:") return;

  const { start, show } = input;
  let showingPhoto = false;
  let current = start;
  let order = shuffledOrder(current);
  let candidate = 1 % order.length;
  let first: ReturnType<typeof preparePhoto> | undefined;
  let next: ReturnType<typeof preparePhoto> | undefined;

  function display(url: string) {
    showingPhoto = true;
    show(url);
  }

  function prepareNext() {
    if (navigator.onLine) next ??= preparePhoto({ index: order[candidate] ?? start });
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
      current = order[candidate] ?? start;
      display(next.url);
    } else {
      next.cancel();
    }
    next = undefined;
    candidate = (candidate + 1) % order.length;
    prepareNext();
  }

  function resume() {
    loadSelected();
    prepareNext();
  }

  function restart() {
    clearInterval(timer);
    next?.cancel();
    next = undefined;
    order = shuffledOrder(current);
    candidate = 1 % order.length;
    resume();
    timer = setInterval(rotate, wallpaperInterval);
  }

  resume();
  let timer = setInterval(rotate, wallpaperInterval);
  window.addEventListener("online", resume);
  document.addEventListener("webOSRelaunch", restart);
  return () => {
    clearInterval(timer);
    window.removeEventListener("online", resume);
    document.removeEventListener("webOSRelaunch", restart);
    first?.cancel();
    first = undefined;
    next?.cancel();
    next = undefined;
  };
}
