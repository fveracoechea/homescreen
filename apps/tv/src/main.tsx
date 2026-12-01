import { createRoot } from "react-dom/client";
import { prepareApp } from "./bootstrap";

const { root, app } = prepareApp();
createRoot(root).render(app);
