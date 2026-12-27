import { createFileRoute } from "@tanstack/react-router";
import { Launcher } from "../../modules/launcher/main";

export const Route = createFileRoute("/settings/")({ component: Launcher.UI.Favorites });
