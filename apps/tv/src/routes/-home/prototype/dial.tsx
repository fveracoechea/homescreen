import type { PrototypeProps } from "./model";
import "./dial.css";

const ticks = Array.from({ length: 60 }, (_, minute) => minute * 6);

export function Dial(props: PrototypeProps) {
  const { clock, period, date, current, hours, children } = props;
  const [hour, minute] = clock.split(":").map(Number);
  const hourAngle = Number(hour) * 30;
  const minutes = Number(minute);

  return (
    <div className="dial-home">
      <section className="dial-panel" aria-label="Time and weather">
        <div>
          <h1 className="sr-only">Home</h1>
          <div className="dial-display">
            {clock} <span>{period}</span>
          </div>
          <p>{date}</p>
        </div>
        <svg className="dial-face" viewBox="-300 -300 600 600" role="img">
          <title>Hourly forecast for the next twelve hours</title>
          <desc>
            {hours.map((sample) => `${sample.time}: ${sample.label}, ${sample.temp}°F`).join("; ")}
          </desc>
          <circle r="193" className="dial-bezel" />
          <circle r="186" className="dial-enamel" />
          {ticks.map((angle) => (
            <path
              key={angle}
              transform={`rotate(${angle})`}
              d={angle % 30 === 0 ? "M0 -177v23" : "M0 -177v10"}
              strokeWidth={angle % 30 === 0 ? 9 : 3}
              stroke="var(--dial-ink)"
            />
          ))}
          {hours.map(({ time, Icon, temp }, index) => {
            const position = (Number(hour) + index + 1) % 12;
            const angle = (position * Math.PI) / 6;
            const x = Math.sin(angle);
            const y = -Math.cos(angle);
            return (
              <g key={time} className={index === 0 ? "dial-next" : undefined}>
                <text x={x * 128} y={y * 128 + 12} className="dial-number">
                  {position || 12}
                </text>
                <g transform={`translate(${x * 244} ${y * 244})`}>
                  {index === 0 && <circle r="47" className="dial-highlight" />}
                  <Icon x="-18" y="-37" size={36} strokeWidth={1.9} />
                  <text y="31" fill="currentColor">
                    {temp}°
                  </text>
                </g>
              </g>
            );
          })}
          <g fill="var(--dial-ink)">
            <rect
              x="-10"
              y="-72"
              width="20"
              height="94"
              transform={`rotate(${hourAngle + minutes / 2})`}
            />
            <rect x="-6" y="-102" width="12" height="130" transform={`rotate(${minutes * 6})`} />
          </g>
          <g transform={`rotate(${minutes * 6})`} fill="var(--dial-red)">
            <rect x="-2" y="-102" width="4" height="146" />
            <circle cy="-98" r="9" />
            <circle r="12" />
          </g>
          <circle r="5" fill="var(--dial-ink)" />
        </svg>
        <div className="dial-current">
          <div className="dial-display">
            <current.Icon strokeWidth={1.5} />
            {current.temp}°<span>F</span>
          </div>
          <p>{current.label}</p>
          {current.humidity !== null && (
            <p className="dial-humidity">{current.humidity}% humidity</p>
          )}
        </div>
      </section>
      {children}
    </div>
  );
}
