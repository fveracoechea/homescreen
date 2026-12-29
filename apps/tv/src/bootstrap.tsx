import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { activateTheme } from "./design-tokens/theme";
import { createFileHistory } from "./lib/file-history";
import { createTvRouter } from "./router";

export function prepareApp() {
  const root = document.getElementById("app");
  if (!root) throw new Error("Homescreen requires its app root");
  activateTheme(document.documentElement);
  document.documentElement.toggleAttribute("data-webos", "PalmSystem" in window);
  const queryClient = new QueryClient();
  const router = createTvRouter(queryClient, createFileHistory());
  const app = (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
  return { root, app };
}
