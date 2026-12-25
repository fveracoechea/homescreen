import type { PrototypeProps } from "./model";
import "./brief.css";

function forecast(props: PrototypeProps) {
  const { current, hours } = props;
  const sky = current.label.replace("Clear night", "Clear");
  const change = hours.find((hour) => hour.label.replace("Clear night", "Clear") !== sky);
  if (change) {
    const label =
      change.label === "Clear night" || change.label === "Clear" ? "Clear skies" : change.label;
    return `${label} by ${change.time}.`;
  }

  const shift = hours.find((hour) => Math.abs(hour.temp - current.temp) >= 3);
  if (shift) {
    const trend = shift.temp > current.temp ? "Warming" : "Cooling";
    return `${trend} to ${shift.temp}° by ${shift.time}.`;
  }

  const last = hours.at(-1);
  return last ? `${sky} through ${last.time}.` : `${sky} right now.`;
}

export function Brief(props: PrototypeProps) {
  const { clock, period, date, current, children } = props;
  return (
    <div className="brief">
      <section className="brief-lead" aria-label="Weather and time">
        <div className="brief-copy">
          <p className="brief-date">{date}</p>
          <h1 className="brief-headline">{forecast(props)}</h1>
          <p className="brief-now">
            <current.Icon aria-hidden="true" />
            {current.temp}° now
            {props.hours.length > 0 && `, ${current.label.toLowerCase()}`}
            {current.humidity !== null && <span>{current.humidity}% humidity</span>}
          </p>
        </div>
        <div className="brief-sky">
          <svg aria-hidden="true" viewBox="0 0 480 360">
            <circle cx="260" cy="173" r="160" fill="#ff884f" />
            <path fill="white" d="M0 276a46 46 0 0 1 46-46 76 76 0 0 1 145 16 38 38 0 0 1 44 30Z" />
            <path
              fill="#3457ed"
              d="M138 303a48 48 0 0 1 83-33 85 85 0 0 1 159-13 55 55 0 0 1 89 46Z"
            />
            <path stroke="#3457ed" strokeWidth="9" d="M68 321h343m-213 18h140" />
          </svg>
          <p className="brief-clock">
            {clock} <span>{period}</span>
          </p>
        </div>
      </section>
      {children}
    </div>
  );
}
