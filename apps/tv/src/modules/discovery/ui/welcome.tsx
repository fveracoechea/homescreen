import { useSyncExternalStore } from "preact/compat";
import { tv } from "tailwind-variants";
import { Page } from "../../../components/layout/layout";
import { Text } from "../../../components/typography/typography";
import { Weather } from "../../weather/main";

const welcome = tv({
  slots: {
    page: [
      "relative min-h-[var(--home-welcome-height)] pb-6 pt-[clamp(1rem,4vh,3.5rem)]",
      "lg:grid lg:grid-cols-2 [@media(max-height:800px)]:pt-3",
    ],
    section: "min-w-0 lg:pr-6",
    greeting: "flex flex-wrap items-center gap-x-4 gap-y-1",
    clock: "mt-2 flex items-baseline gap-2 whitespace-nowrap font-medium tabular-nums",
    digits: "text-[length:var(--type-clock)] leading-none tracking-[-0.045em]",
    period: "text-[length:var(--type-clock-period)] text-[var(--color-muted)]",
    date: "mt-1",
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
  const timestamp = useSyncExternalStore(subscribeToMinute, readMinute);
  const now = new Date(timestamp);
  const parts = timeFormat.formatToParts(now);
  const digits = parts
    .filter(({ type }) => type !== "dayPeriod")
    .map(({ value }) => value)
    .join("")
    .trim();
  const period = parts.find(({ type }) => type === "dayPeriod")?.value;
  return (
    <Page data-slot="home-welcome-content" class={classes.page()}>
      <section data-slot="home-welcome" aria-labelledby="home-greeting" class={classes.section()}>
        <div data-slot="home-greeting-row" class={classes.greeting()}>
          <Text as="h1" size="caption" id="home-greeting">
            {greeting(now.getHours())}
          </Text>
          <Weather.UI.CurrentConditions />
        </div>
        <div data-slot="home-time-and-date">
          <time data-slot="home-clock" class={classes.clock()} dateTime={now.toISOString()}>
            <span class={classes.digits()}>{digits}</span>{" "}
            <span class={classes.period()}>{period}</span>
          </time>
          <Text as="p" size="caption" tone="muted" class={classes.date()} data-slot="home-date">
            {dateFormat.format(now)}
          </Text>
        </div>
        <Weather.UI.Forecast now={timestamp} />
      </section>
    </Page>
  );
}
