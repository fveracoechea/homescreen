import { useSyncExternalStore } from "preact/compat";
import { tv } from "tailwind-variants";
import { Page } from "../../../components/layout/layout";
import { Text } from "../../../components/typography/typography";
import { Weather } from "../../weather/main";

const welcome = tv({
  slots: {
    section: "relative",
    page: [
      "min-h-[var(--home-welcome-height)] pb-8 pt-[clamp(2.5rem,9vh,8rem)]",
      "lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)]",
      "lg:grid-rows-[auto_1fr] lg:gap-x-10 lg:pt-[clamp(2rem,7vh,7rem)]",
      "lg:[@media(max-height:800px)]:py-3",
    ],
    greeting: "lg:col-start-1 lg:row-start-1",
    clock: ["flex items-baseline gap-3 whitespace-nowrap sm:gap-5", "font-medium tabular-nums"],
    digits: ["text-[length:var(--type-clock)]", "leading-none tracking-[-0.075em]"],
    period: "text-[length:var(--type-clock-period)] text-[var(--color-muted)]",
    date: "mt-2",
  },
});
const classes = welcome();
const minute = 60000;
const timeFormat = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});
const dateFormat = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
});

function readMinute() {
  return Math.floor(Date.now() / minute) * minute;
}

function subscribeToMinute(notify: () => void) {
  let timer: ReturnType<typeof setTimeout>;
  function update() {
    clearTimeout(timer);
    timer = setTimeout(update, minute - (Date.now() % minute));
    notify();
  }

  timer = setTimeout(update, minute - (Date.now() % minute));
  document.addEventListener("visibilitychange", update);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", update);
  };
}

function greeting(hour: number) {
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 18) return "Good afternoon";
  return "Good evening";
}

export function Welcome() {
  const now = new Date(useSyncExternalStore(subscribeToMinute, readMinute));
  const parts = timeFormat.formatToParts(now);
  const digits = parts
    .filter(({ type }) => type !== "dayPeriod")
    .map(({ value }) => value)
    .join("")
    .trim();
  const period = parts.find(({ type }) => type === "dayPeriod")?.value;
  return (
    <section aria-labelledby="home-greeting" class={classes.section()}>
      <Page class={classes.page()}>
        <div class={classes.greeting()}>
          <Text as="h1" size="caption" tone="muted" id="home-greeting">
            {greeting(now.getHours())}
          </Text>
          <time class={classes.clock()} dateTime={now.toISOString()}>
            <span class={classes.digits()}>{digits}</span>{" "}
            <span class={classes.period()}>{period}</span>
          </time>
          <Text as="p" size="caption" class={classes.date()}>
            {dateFormat.format(now)}
          </Text>
        </div>
        <Weather.UI.Outlook />
      </Page>
    </section>
  );
}
