import { createRoot } from "react-dom/client";
import { Prototype } from "./dashboard";

export function mount() {
  createRoot(document.getElementById("root")!).render(<Prototype />);
}
