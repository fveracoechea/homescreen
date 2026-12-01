import type { ReactNode } from "react";
import { tv } from "tailwind-variants";
import { Backdrop } from "../backdrop/backdrop";
import { Page, Stack } from "../layout/layout";
import { Text } from "../typography/typography";
import { MediaImage } from "../media-image/media-image";

const styles = tv({
  slots: {
    page: "pb-24 pt-5",
    layout: "mt-8 flex flex-col items-start gap-10 lg:flex-row lg:gap-14",
    copy: "min-w-0 max-w-[75ch] flex-1",
    loading: "min-h-[38rem]",
    poster: [
      "hidden aspect-[2/3] w-[18rem] shrink-0 object-cover lg:block",
      "rounded-[var(--radius-card)] shadow-2xl",
      "bg-[var(--color-panel)]",
    ],
  },
});
const classes = styles();
interface DetailIntroProps {
  title: string;
  titleId: string;
  label: string;
  subtitle?: ReactNode;
  image: string | null;
  poster: string | null;
  actions?: ReactNode;
  children: ReactNode;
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
              sizes={["(min-width: 3840px) 540px", "(min-width: 2048px) 14.0625vw", "288px"].join(
                ", ",
              )}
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
                <Text as="h1" size="title" id={titleId} data-slot="detail-title">
                  {title}
                </Text>
                {subtitle}
              </Stack>
            </header>
            {children}
          </Stack>
        </div>
      </Page>
    </Backdrop>
  );
}

export function DetailIntroLoading() {
  return (
    <Backdrop image={null} labelledBy="detail-loading">
      <Page data-slot="detail-loading" className={classes.page()}>
        <div data-slot="detail-layout" className={classes.layout()}>
          <div className={classes.copy({ class: classes.loading() })}>
            <span id="detail-loading" className="sr-only">
              Loading movie details
            </span>
          </div>
        </div>
      </Page>
    </Backdrop>
  );
}
