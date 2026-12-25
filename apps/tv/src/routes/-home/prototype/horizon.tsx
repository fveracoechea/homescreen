import { Page } from "../../../components/layout/layout";
import { HomeWallpaper } from "../home-wallpaper";
import type { PrototypeProps } from "./model";
import { SkyHours } from "./sky";

export function Horizon(props: PrototypeProps) {
  const { clock, period, date, current, hours, children } = props;
  return (
    <div className="cinema horizon">
      <HomeWallpaper />
      <Page className="cinema-horizon">
        <div>
          <div className="cinema-clock">
            {clock} <span>{period}</span>
          </div>
          <p>{date}</p>
        </div>
        <section className="cinema-now" aria-label="Current weather">
          <current.Icon aria-hidden="true" strokeWidth={1.4} />
          <div>
            <div className="cinema-temperature">{current.temp}°</div>
            <p>{current.label}</p>
          </div>
        </section>
      </Page>
      <Page className="horizon-forecast">
        <SkyHours hours={hours} />
      </Page>
      {children}
    </div>
  );
}
