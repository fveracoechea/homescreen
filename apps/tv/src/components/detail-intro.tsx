import type { ComponentChildren } from "preact";
import { tv } from "tailwind-variants";
import { Backdrop } from "./backdrop";
import { ButtonLink } from "./button";
import { Icon } from "./icon";
import { Page, Stack } from "./layout";
import { Text } from "./typography";

const styles = tv({
  slots: {
    page: "pb-14 pt-5 2xl:pb-20",
    layout: "grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_220px]",
    copy: "max-w-[55rem]",
    title: "max-w-[52rem]",
    poster: "hidden w-full rounded-[var(--radius-card)] lg:mt-24 lg:block",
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
        <div class={classes.layout()}>
          <Stack class={classes.copy()}>
            <div>
              <ButtonLink
                href={backHref}
                variant="ghost"
                data-nav-id="back-to-films"
                data-nav-row="detail-back"
                data-nav-fallback="content"
              >
                <Icon name="back" /> Back to films
              </ButtonLink>
            </div>
            <div class={classes.title()}>
              <Text as="h1" size="display" id={titleId}>
                {title}
              </Text>
            </div>
            {children}
          </Stack>
          {poster && <img src={poster} alt={`${title} poster`} class={classes.poster()} />}
        </div>
      </Page>
    </Backdrop>
  );
}
