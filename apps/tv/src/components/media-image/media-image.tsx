import type { ComponentProps } from "preact";
import { useState } from "preact/hooks";

interface MediaImageProps extends Omit<
  ComponentProps<"img">,
  "src" | "srcSet" | "srcset" | "alt" | "role"
> {
  src: string;
  alt: string;
  kind: "backdrop" | "poster" | "portrait" | "thumbnail";
}

const widths = {
  poster: [185, 342, 500, 780],
  thumbnail: [300, 780, 1280],
};

interface ImageProps extends Omit<ComponentProps<"img">, "alt" | "role"> {
  alt: string;
}

function Image(props: ImageProps) {
  const { onLoad, onError, ref, alt, loading = "lazy", ...rest } = props;
  const [state, setState] = useState<"pending" | "ready" | "failed">("pending");
  return (
    <img
      {...rest}
      alt={alt}
      loading={loading}
      data-media-state={state}
      ref={(element) => {
        if (element?.complete && element.naturalWidth > 0) setState("ready");
        if (typeof ref === "function") ref(element);
        else if (ref) ref.current = element;
      }}
      onLoad={(event) => {
        setState("ready");
        onLoad?.(event);
      }}
      onError={(event) => {
        setState("failed");
        onError?.(event);
      }}
    />
  );
}

export function MediaImage(props: MediaImageProps) {
  const { src, kind, sizes, alt, ...rest } = props;
  const path = src.match(
    /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w[1-9]\d*|original)(\/[A-Za-z0-9]+\.(?:jpg|png|webp))$/,
  )?.[1];
  if (!path) return <Image key={src} {...rest} src={src} alt={alt} />;
  const base = "https://image.tmdb.org/t/p";
  if (kind === "backdrop")
    return (
      <picture>
        <source
          media="(max-width: 1280px)"
          srcSet={`${base}/w780${path} 780w, ${base}/w1280${path} 1280w`}
          sizes="100vw"
        />
        <Image key={src} {...rest} src={`${base}/original${path}`} alt={alt} />
      </picture>
    );
  if (kind === "portrait")
    return <Image key={src} {...rest} src={`${base}/original${path}`} alt={alt} />;
  return (
    <Image
      key={src}
      {...rest}
      src={src}
      alt={alt}
      srcSet={widths[kind].map((width) => `${base}/w${width}${path} ${width}w`).join(", ")}
      sizes={sizes}
    />
  );
}
