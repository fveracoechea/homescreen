import {
  createFileRoute,
  Outlet,
  useLocation,
  useRouter,
  type ParsedLocation,
} from "@tanstack/react-router";
import { ButtonLink } from "../../components/button/button";
import { Icon } from "../../components/icon/icon";
import { Page } from "../../components/layout/layout";
import { Text } from "../../components/typography/typography";
import { routeHref } from "../../lib/file-history";
import { Launcher } from "../../modules/launcher/main";
import { Navigation } from "../../modules/navigation/main";

export const Route = createFileRoute("/settings")({ component: Settings });

function selectSettingsDestination(location: ParsedLocation) {
  return Navigation.settings.destination(location.pathname);
}

function Settings() {
  const active = useLocation({ select: selectSettingsDestination });
  const router = useRouter();

  function warmTvSettings() {
    router.preloadRoute({ to: "/settings/tv" }).catch(() => {});
  }

  return (
    <Page className="settings-page">
      <Launcher.UI.AppInventory />
      <div className="settings-rail">
        <Text as="h1" size="title">
          Settings
        </Text>
        <nav aria-label="Settings" data-nav-pane="sidebar" className="settings-links">
          {Navigation.settings.destinations.map(({ path, label, row, icon }) => (
            <ButtonLink
              key={path}
              href={routeHref(path)}
              variant="ghost"
              className="settings-link"
              aria-current={active?.path === path ? "page" : undefined}
              data-nav-id={row}
              data-nav-row={row}
              data-nav-shell=""
              onFocus={path === "/settings/tv" ? warmTvSettings : undefined}
              onPointerEnter={path === "/settings/tv" ? warmTvSettings : undefined}
            >
              <Icon name={icon} />
              {label}
            </ButtonLink>
          ))}
          <div className="settings-home-link">
            <ButtonLink
              href={routeHref("/")}
              variant="ghost"
              className="settings-link"
              data-nav-id="settings-back-home"
              data-nav-row="settings-back-home"
              data-nav-shell=""
            >
              <Icon name="back" />
              Back to Home
            </ButtonLink>
          </div>
        </nav>
      </div>
      <section
        aria-label={active && `${active.label} page`}
        tabIndex={-1}
        data-nav-id="settings-content"
        data-nav-row="settings-content"
        data-nav-pane="content"
        data-focus-ring=""
        className="settings-content"
      >
        <Outlet />
      </section>
    </Page>
  );
}
