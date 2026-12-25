import { Suspense, useSyncExternalStore } from "react";
import { tv } from "tailwind-variants";
import { Page } from "../../../components/layout/layout";
import { Text } from "../../../components/typography/typography";
import { Weather } from "../../weather/main";

const welcome = tv({
  slots: {
    page: ["relative min-h-[var(--home-welcome-height)] pb-6 pt-2", "lg:grid lg:grid-cols-2"],
    section: "min-w-0 lg:pr-6",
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

export function useClock() {
  const timestamp = useSyncExternalStore(subscribeToMinute, readMinute);
  const now = new Date(timestamp);
  const parts = timeFormat.formatToParts(now);
  const digits = parts
    .filter(({ type }) => type !== "dayPeriod")
    .map(({ value }) => value)
    .join("")
    .trim();
  const period = parts.find(({ type }) => type === "dayPeriod")?.value;
  return { timestamp, now, digits, period: period ?? "", date: dateFormat.format(now) };
}

export function Greeting() {
  const { timestamp, now, digits, period, date } = useClock();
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
          <Text as="p" size="caption" tone="muted" className={classes.date()} data-slot="home-date">
            {date}
          </Text>
        </div>
        <Suspense fallback={null}>
          <Weather.UI.Forecast now={timestamp} />
        </Suspense>
      </section>
    </Page>
  );
}
