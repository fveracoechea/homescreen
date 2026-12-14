import { createRoot } from "react-dom/client";
import { createRef, type MouseEvent } from "react";
import { Button, ButtonLink } from "./button";
import { IconButton } from "../icon-button/icon-button";
import { Tabs } from "../tabs/tabs";
import { PortraitCard } from "../portrait-card/portrait-card";
import { Input } from "../form/form";

const root = document.getElementById("app");
if (!root) throw new Error("Missing browser fixture root");
const ref = createRef<HTMLButtonElement>();
const iconRef = createRef<HTMLButtonElement>();
function RefreshIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      focusable="false"
    >
      <title>Decorative refresh</title>
      <path d="M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-1l2 3M4 15l2 3a7 7 0 0 0 12-1" />
    </svg>
  );
}

function recordIcon(event: MouseEvent<HTMLButtonElement>) {
  document
    .getElementById("icon-events")
    ?.append(`${event.type}:${event.isTrusted}:${event.currentTarget === iconRef.current};`);
}

function record(event: MouseEvent<HTMLButtonElement>) {
  document
    .getElementById("events")
    ?.append(`${event.type}:${event.isTrusted}:${event.currentTarget === ref.current};`);
}

createRoot(root).render(
  <main>
    <h1>Button examples</h1>
    <Button id="enabled" ref={ref} onClick={record}>
      Open settings
    </Button>
    <Button id="disabled" disabled onClick={record}>
      Disabled settings
    </Button>
    <Button id="busy" aria-busy onClick={record}>
      Refreshing status
    </Button>
    <Button id="secondary" variant="secondary">
      Return to overview
    </Button>
    <output id="events" />
    <h2>Settings refresh control</h2>
    <IconButton
      id="icon-enabled"
      ref={iconRef}
      label="Refresh status"
      icon={<RefreshIcon />}
      onClick={recordIcon}
    />
    <IconButton
      id="icon-disabled"
      label="Disabled refresh"
      icon={<RefreshIcon />}
      disabled
      onClick={recordIcon}
    />
    <IconButton
      id="icon-busy"
      label="Busy refresh"
      icon={<RefreshIcon />}
      aria-busy
      onClick={recordIcon}
    />
    <output id="icon-events" />
    <h2>Focus ring examples</h2>
    <ButtonLink id="focus-link" href="#enabled">
      Return to button
    </ButtonLink>
    <Tabs
      id="focus-tabs"
      label="Focus tabs"
      value="first"
      options={[{ value: "first", label: "First" }]}
      onSelect={() => {}}
    />
    <Input id="focus-input" aria-label="Search examples" />
    <div className="w-40">
      <PortraitCard id="focus-portrait" name="Amy Adams" description="Louise Banks" image={null} />
    </div>
  </main>,
);
