import { ViewTransition, useState, type ReactNode } from "react";
import { tv } from "tailwind-variants";
import { Backdrop } from "../backdrop/backdrop";
import { Page, Stack } from "../layout/layout";
import { Text } from "../typography/typography";
import { MediaImage } from "../media-image/media-image";
import type { DetailPreview } from "../../lib/detail-preview";
import { allowsNavigationMotion } from "../../lib/navigation-motion";

const styles = tv({
  slots: {
    page: "pb-24 pt-5",
    layout: "mt-8 flex items-start gap-14",
    copy: "min-w-0 max-w-[75ch] flex-1",
    loading: "min-h-[38rem]",
    poster: [
      "aspect-[2/3] w-[18rem] shrink-0 object-cover",
      "rounded-[var(--radius-card)] shadow-2xl",
      "bg-[var(--color-panel)]",
    ],
  },
});
const classes = styles();
interface DetailIntroProps extends DetailPreview {
  titleId: string;
  label: string;
  subtitle?: ReactNode;
  image: string | null;
  actions?: ReactNode;
  children?: ReactNode;
}

export function DetailIntro(props: DetailIntroProps) {
  const { title, titleId, label, subtitle, image, poster, actions, children } = props;
  return (
    <Backdrop image={image} labelledBy={titleId}>
      <Page data-slot="detail-intro" className={classes.page()}>
        {actions}
        <div data-slot="detail-layout" className={classes.layout()}>
          {poster ? (
            <MediaImage
              src={poster}
              kind="poster"
              sizes="15vw"
              alt={`${title} poster`}
              data-slot="detail-poster"
              className={classes.poster()}
              width={360}
              height={540}
            />
          ) : (
            <div
              data-slot="detail-poster-placeholder"
              className={classes.poster({ class: "invisible" })}
              aria-hidden="true"
            />
          )}
          <Stack data-slot="detail-content" className={classes.copy()}>
            <header data-slot="detail-header">
              <Stack space="tight">
                <Text
                  as="p"
                  size="caption"
                  tone="muted"
                  className="font-semibold"
                  data-slot="detail-kind"
                >
                  {label}
                </Text>
                <Text as="h1" size="title" id={titleId} data-slot="detail-title" className="w-fit">
                  {title}
                </Text>
                {subtitle && <div className="detail-content-reveal">{subtitle}</div>}
              </Stack>
            </header>
            {children && <Stack className="detail-content-reveal">{children}</Stack>}
          </Stack>
        </div>
      </Page>
    </Backdrop>
  );
}

interface DetailLoadingProps {
  preview?: DetailPreview | undefined;
  label: string;
}

export function DetailIntroLoading(props: DetailLoadingProps) {
  const { preview, label } = props;
  if (preview)
    return <DetailIntro {...preview} titleId="detail-loading" label={label} image={null} />;

  return (
    <Backdrop image={null} labelledBy="detail-loading">
      <Page data-slot="detail-loading" className={classes.page()}>
        <div data-slot="detail-layout" className={classes.layout()}>
          <div className={classes.copy({ class: classes.loading() })}>
            <span id="detail-loading" className="sr-only">
              Loading {label.toLowerCase()} details
            </span>
          </div>
        </div>
      </Page>
    </Backdrop>
  );
}

interface DetailContentProps {
  preview?: DetailPreview | undefined;
  children: ReactNode;
}

export function DetailContent(props: DetailContentProps) {
  const { preview, children } = props;
  const [reveal] = useState(
    () =>
      Boolean(preview) &&
      "activeViewTransition" in document &&
      allowsNavigationMotion(window) &&
      !document.activeViewTransition &&
      !window.navigation?.transition,
  );
  if (!reveal) return <div className="detail-content-reveal">{children}</div>;
  return (
    <ViewTransition default="none" enter="detail-reveal">
      <div>{children}</div>
    </ViewTransition>
  );
}
