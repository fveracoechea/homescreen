import type { ComponentProps } from "preact";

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

export function MediaImage(props: MediaImageProps) {
  const { src, kind, sizes, alt, ...rest } = props;
  const path = src.match(
    /^https:\/\/image\.tmdb\.org\/t\/p\/(?:w[1-9]\d*|original)(\/[A-Za-z0-9]+\.(?:jpg|png|webp))$/,
  )?.[1];
  if (!path) return <img {...rest} src={src} alt={alt} />;
  const base = "https://image.tmdb.org/t/p";
  if (kind === "backdrop")
    return (
      <picture>
        <source
          media="(max-width: 1280px)"
          srcSet={`${base}/w780${path} 780w, ${base}/w1280${path} 1280w`}
          sizes="100vw"
        />
        <img {...rest} src={`${base}/original${path}`} alt={alt} />
      </picture>
    );
  if (kind === "portrait") return <img {...rest} src={`${base}/original${path}`} alt={alt} />;
  return (
    <img
      {...rest}
      src={src}
      alt={alt}
      srcSet={widths[kind].map((width) => `${base}/w${width}${path} ${width}w`).join(", ")}
      sizes={sizes}
    />
  );
}
