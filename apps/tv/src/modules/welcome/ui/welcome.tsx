import { useSyncExternalStore } from "react";
import { tv } from "tailwind-variants";
import { Page } from "../../../components/layout/layout";
import { Text } from "../../../components/typography/typography";
import { Weather } from "../../weather/main";

const welcome = tv({
  slots: {
    page: "relative pt-8",
    section: [
      "grid grid-cols-2 items-end gap-y-12 leading-tight [text-shadow:var(--wallpaper-text-shadow)]",
      "grid-rows-[var(--welcome-row)_var(--forecast-row)]",
    ],
    clock: "flex items-baseline gap-3 whitespace-nowrap tabular-nums",
    digits: "text-[length:var(--type-clock)] font-light leading-none tracking-[-0.055em]",
    period: "text-[length:var(--type-clock-period)] font-medium",
    date: "mt-2 text-[length:var(--type-welcome-caption)]",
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

export function Greeting() {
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
    <Page data-slot="home-welcome-content" className={classes.page()}>
      <section
        data-slot="home-welcome"
        aria-labelledby="home-heading"
        className={classes.section()}
      >
        <h1 id="home-heading" className="sr-only">
          Home
        </h1>
        <div data-slot="home-time-and-date">
          <time data-slot="home-clock" className={classes.clock()} dateTime={now.toISOString()}>
            <span className={classes.digits()}>{digits}</span>{" "}
            <span className={classes.period()}>{period}</span>
          </time>
          <Text as="p" className={classes.date()} data-slot="home-date">
            {dateFormat.format(now)}
          </Text>
        </div>
        <Weather.UI.Forecast now={timestamp} />
      </section>
    </Page>
  );
}
