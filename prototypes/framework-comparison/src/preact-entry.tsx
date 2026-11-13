import { render } from "preact";
import { Prototype } from "./dashboard";

export function mount() {
  render(<Prototype />, document.getElementById("root")!);
}
