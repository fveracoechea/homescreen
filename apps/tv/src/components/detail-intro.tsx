import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { Backdrop } from "./backdrop";
import { ButtonLink } from "./button";
import { Icon } from "./icon";
import { Page, Stack } from "./layout";
import { Text } from "./typography";
import { MediaImage } from "./media-image";

const styles = tv({
  slots: {
    page: "pb-16 pt-5",
    layout: "mt-8 flex flex-col items-start gap-10 lg:flex-row lg:gap-14",
    copy: "min-w-0 max-w-[60rem] flex-1",
    poster: [
      "hidden aspect-[2/3] w-[18rem] shrink-0 object-cover lg:block",
      "rounded-[var(--radius-card)] shadow-2xl",
    ],
  },
});
const classes = styles();
interface DetailIntroProps {
  title: string;
  titleId: string;
  image: string | null;
  poster: string | null;
  backHref: string;
  children: ComponentChildren;
}

export function DetailIntro(props: DetailIntroProps) {
  const { title, titleId, image, poster, backHref, children } = props;
  return (
    <Backdrop image={image} labelledBy={titleId}>
      <Page class={classes.page()}>
        <ButtonLink
          href={backHref}
          variant="ghost"
          data-nav-id="back-to-films"
          data-nav-row="detail-back"
          data-nav-fallback="content"
        >
          <Icon name="back" /> Back to films
        </ButtonLink>
        <div class={classes.layout()}>
          {poster && (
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
          )}
          <Stack class={classes.copy()}>
            <Text as="h1" size="display" id={titleId}>
              {title}
            </Text>
            {children}
          </Stack>
        </div>
      </Page>
    </Backdrop>
  );
}
