import { createRef, render } from "preact";
import { Button } from "./button";

const root = document.getElementById("app");
if (!root) throw new Error("Missing browser fixture root");
const ref = createRef<HTMLButtonElement>();
function record(event: MouseEvent) {
  document
    .getElementById("events")
    ?.append(`${event.type}:${event.isTrusted}:${event.currentTarget === ref.current};`);
}
render(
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
  </main>,
  root,
);
