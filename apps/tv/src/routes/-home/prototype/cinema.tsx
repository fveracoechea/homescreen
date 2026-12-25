import { Page } from "../../../components/layout/layout";
import { nordWallpapers } from "../../../design-tokens/theme";
import type { PrototypeProps } from "./model";
import "./cinema.css";

export function Cinema(props: PrototypeProps) {
  const { clock, period, date, current, hours, children } = props;
  const later = hours.filter((_, index) => index === 2 || index === 5);

  return (
    <div className="cinema">
      <img className="cinema-landscape" src={`./media/${nordWallpapers[1].file}`} alt="" />
      <Page className="cinema-horizon">
        <div>
          <div className="cinema-clock">
            {clock} <span>{period}</span>
          </div>
          <p>{date}</p>
        </div>
        <section className="cinema-weather" aria-label="Weather">
          <div className="cinema-now">
            <current.Icon aria-hidden="true" strokeWidth={1.4} />
            <div>
              <div className="cinema-temperature">{current.temp}°</div>
              <p>Now · {current.label}</p>
            </div>
          </div>
          {later.map(({ time, Icon, temp, label }) => (
            <div className="cinema-later" key={time}>
              <div>
                <Icon aria-label={label} role="img" strokeWidth={1.6} />
                {temp}°
              </div>
              <p>{time}</p>
            </div>
          ))}
        </section>
      </Page>
      {children}
    </div>
  );
}
