import type { PrototypeProps } from "./model";
import "./atlas.css";

export function Atlas(props: PrototypeProps) {
  const { clock, period, date, current, days, children } = props;
  const minimum = Math.min(...days.map(({ low }) => low));
  const maximum = Math.max(...days.map(({ high }) => high));
  const span = Math.max(1, maximum - minimum);

  return (
    <div className="atlas">
      <aside className="atlas-week" aria-label="Weekly forecast">
        <div className="atlas-sky">
          <svg aria-hidden="true" viewBox="0 0 500 160" preserveAspectRatio="xMaxYMax slice">
            <circle cx="379" cy="89" r="55" fill="var(--atlas-gold)" />
            <path fill="#cc8e8c" d="M170 160 314 88l16 5 32-22 35 25 28-12 75-42v118Z" />
            <path fill="#745f89" d="m0 76 59-13 53 31 29-8 50 33 100-46 55 42 73-10 81-42v97H0Z" />
            <path fill="#394675" d="m0 86 68 21 67-8 54 19 67-18 72 36 63-33 62-8 47-24v89H0Z" />
            <path
              fill="var(--atlas-slate)"
              d="m0 99 52 9 62 19 71-6 80 19 96-13 45-18 54-5 40-14v70H0Z"
            />
          </svg>
          <h2>This week</h2>
        </div>
        <ol className="atlas-days">
          {days.map(({ day, Icon, label, low, high }) => (
            <li key={day}>
              <span>{day}</span>
              <Icon role="img" aria-label={label} strokeWidth={1.8} />
              <span className="atlas-low">
                <span className="sr-only">Low </span>
                {low}°
              </span>
              <span className="atlas-track" aria-hidden="true">
                <span
                  style={{
                    left: `${((low - minimum) / span) * 100}%`,
                    right: `${((maximum - high) / span) * 100}%`,
                  }}
                />
              </span>
              <strong>
                <span className="sr-only">High </span>
                {high}°
              </strong>
            </li>
          ))}
        </ol>
      </aside>
      <div className="atlas-home">
        <div className="atlas-now">
          <div>
            <h1>
              {clock} <span>{period}</span>
            </h1>
            {date}
          </div>
          <div className="atlas-weather">
            <div>
              <current.Icon aria-hidden="true" strokeWidth={1.5} />
              {current.temp}°
            </div>
            {current.label}
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}
