import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { activateTheme } from "./design-tokens/theme";
import { createFileHistory } from "./lib/file-history";
import { createTvRouter } from "./router";

const queryClient = new QueryClient();
const root = document.getElementById("app");
if (!root) throw new Error("Homescreen requires its app root");
activateTheme(document.documentElement);
const router = createTvRouter(queryClient, createFileHistory());
createRoot(root).render(
  <QueryClientProvider client={queryClient}>
    <RouterProvider router={router} />
  </QueryClientProvider>,
);
