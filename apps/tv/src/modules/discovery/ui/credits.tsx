import { ButtonLink } from "../../../components/button/button";
import { Icon } from "../../../components/icon/icon";
import { Text } from "../../../components/typography/typography";
import { nordWallpapers } from "../../../design-tokens/theme";

export function Credits() {
  return (
    <div className="settings-credits">
      <div className="settings-credit-group">
        <Text as="h3" size="cardTitle" className="font-semibold">
          Movies and TV
        </Text>
        <div className="settings-credit-details">
          <img
            src="./media/9d542417b6d70776.svg"
            alt="TMDB"
            className="h-auto w-24"
            loading="lazy"
          />
          <Text as="p" size="caption" tone="muted">
            This product uses the TMDB API but is not endorsed or certified by TMDB.
          </Text>
          <Text as="p" size="caption" tone="muted">
            Watch availability supplied by JustWatch via TMDB.
          </Text>
        </div>
      </div>
      <div className="settings-credit-group">
        <div>
          <Text as="h3" size="cardTitle" className="font-semibold">
            Nord wallpapers
          </Text>
          <Text as="p" size="caption" tone="muted">
            Photography from Pexels
          </Text>
        </div>
        <ul data-slot="wallpaper-credits" className="settings-photo-credits">
          {nordWallpapers.map(({ source, title, author }, index) => (
            <li key={source}>
              <ButtonLink
                className="settings-credit-link"
                size="small"
                variant="ghost"
                href={source}
                target="_blank"
                rel="noreferrer"
                data-nav-id={`wallpaper-credit-${index}`}
                data-nav-row={`wallpaper-credit-${index}`}
              >
                <span>{title}</span>
                <Icon name="external" />
              </ButtonLink>
              <Text as="span" size="caption" tone="muted">
                {author}
              </Text>
            </li>
          ))}
        </ul>
      </div>
      <div className="settings-credit-group">
        <Text as="h3" size="cardTitle" className="font-semibold">
          Weather
        </Text>
        <div className="settings-credit-details">
          <ButtonLink
            className="settings-credit-link"
            size="small"
            variant="ghost"
            href="https://open-meteo.com/en/licence"
            target="_blank"
            rel="noreferrer"
            data-nav-id="weather-credit"
            data-nav-row="weather-credit"
          >
            <span>Open-Meteo (CC BY 4.0)</span>
            <Icon name="external" />
          </ButtonLink>
          <Text as="p" size="caption" tone="muted">
            Homescreen rounds temperatures and shows selected hours.
          </Text>
        </div>
      </div>
    </div>
  );
}
