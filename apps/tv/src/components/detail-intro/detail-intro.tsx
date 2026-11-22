import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { Backdrop } from "../backdrop/backdrop";
import { Page, Stack } from "../layout/layout";
import { Text } from "../typography/typography";
import { MediaImage } from "../media-image/media-image";

const styles = tv({
  slots: {
    page: "pb-16 pt-5",
    layout: "mt-8 flex flex-col items-start gap-10 lg:flex-row lg:gap-14",
    copy: "min-h-[38rem] min-w-0 max-w-[60rem] flex-1",
    title: "min-h-[2.1em] text-[length:var(--type-display)]",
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
  image: string | null;
  poster: string | null;
  actions?: ComponentChildren;
  children: ComponentChildren;
}

export function DetailIntro(props: DetailIntroProps) {
  const { title, titleId, image, poster, actions, children } = props;
  return (
    <Backdrop image={image} labelledBy={titleId}>
      <Page class={classes.page()}>
        {actions}
        <div class={classes.layout()}>
          {poster ? (
            <MediaImage
              src={poster}
              kind="poster"
              sizes={["(min-width: 3840px) 540px", "(min-width: 2048px) 14.0625vw", "288px"].join(
                ", ",
              )}
              alt={`${title} poster`}
              class={classes.poster()}
              width={360}
              height={540}
            />
          ) : (
            <div class={classes.poster({ class: "invisible" })} aria-hidden="true" />
          )}
          <Stack class={classes.copy()}>
            <div class={classes.title()}>
              <Text as="h1" size="display" id={titleId}>
                {title}
              </Text>
            </div>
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
      <Page class={classes.page()}>
        <div class={classes.layout()}>
          <div class={classes.copy()}>
            <span id="detail-loading" class="sr-only">
              Loading movie details
            </span>
          </div>
        </div>
      </Page>
    </Backdrop>
  );
}
