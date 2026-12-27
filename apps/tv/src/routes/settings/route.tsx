import { createFileRoute, Outlet, useLocation, type ParsedLocation } from "@tanstack/react-router";
import { ButtonLink } from "../../components/button/button";
import { Page, Stack } from "../../components/layout/layout";
import { Text } from "../../components/typography/typography";
import { routeHref } from "../../lib/file-history";
import { Launcher } from "../../modules/launcher/main";
import { settingsDestination, settingsDestinations } from "./-destinations";

export const Route = createFileRoute("/settings")({ component: Settings });

function selectSettingsDestination(location: ParsedLocation) {
  return settingsDestination(location.pathname);
}

function Settings() {
  const active = useLocation({ select: selectSettingsDestination });
  return (
    <Page className="py-8">
      <Launcher.UI.AppInventory />
      <Stack>
        <Text as="h1" size="title">
          Settings
        </Text>
        <div className="grid items-start gap-[var(--space-stack)] md:grid-cols-[minmax(11rem,20%)_minmax(0,1fr)] md:gap-[var(--space-section)]">
          <nav
            aria-label="Settings"
            data-nav-pane="sidebar"
            className="flex flex-col gap-2 md:sticky md:top-6"
          >
            {settingsDestinations.map(({ path, label, row }) => (
              <ButtonLink
                key={path}
                href={routeHref(path)}
                variant={active?.path === path ? "primary" : "ghost"}
                className="justify-start md:w-full"
                aria-current={active?.path === path ? "page" : undefined}
                data-nav-id={row}
                data-nav-row={row}
                data-nav-shell=""
              >
                {label}
              </ButtonLink>
            ))}
            <div className="mt-2 border-t border-[var(--color-panel)] pt-2">
              <ButtonLink
                href={routeHref("/")}
                variant="ghost"
                className="w-full justify-start"
                data-nav-id="settings-back-home"
                data-nav-row="settings-back-home"
                data-nav-shell=""
              >
                Back to Home
              </ButtonLink>
            </div>
          </nav>
          <section
            aria-label={active && `${active.label} page`}
            tabIndex={-1}
            data-nav-id="settings-content"
            data-nav-row="settings-content"
            data-nav-pane="content"
            data-focus-ring=""
            className="min-w-0"
          >
            <Outlet />
          </section>
        </div>
      </Stack>
    </Page>
  );
}
