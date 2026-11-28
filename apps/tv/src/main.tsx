import { render } from "preact";
import { QueryClient, QueryClientProvider } from "@tanstack/preact-query";
import { App } from "./App";
import { activateTheme } from "./design-tokens/theme";
import { FileLocationProvider } from "./lib/file-location";

const queryClient = new QueryClient();
const root = document.getElementById("app");
if (!root) throw new Error("Homescreen requires its app root");
activateTheme(document.documentElement);
render(
  <QueryClientProvider client={queryClient}>
    <FileLocationProvider>
      <App />
    </FileLocationProvider>
  </QueryClientProvider>,
  root,
);
