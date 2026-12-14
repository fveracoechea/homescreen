import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Page } from "../../components/layout/layout";
import { Navigation } from "../navigation/main";
import { Trailers } from "./main";

const root = document.getElementById("app");
if (!root) throw new Error("Missing trailer scenario root");

createRoot(root).render(
  <QueryClientProvider client={new QueryClient()}>
    <Navigation.UI.Scope path="/videos" entryFocus="video-X1aFkAkFASk">
      <main>
        <Page className="py-12">
          <Trailers.UI.Videos
            title="Trailer carousel preview"
            artwork="/media/dune-backdrop.jpg"
            videos={[
              { key: "X1aFkAkFASk", name: "Official trailer" },
              { key: "Way9Dexny3w", name: "Official trailer 2" },
              { key: "dQw4w9WgXcQ", name: "Teaser" },
              { key: "aqz-KE-bpKQ", name: "Behind the scenes" },
              { key: "X1aFkAkFASE", name: "Final trailer" },
            ]}
          />
        </Page>
      </main>
    </Navigation.UI.Scope>
  </QueryClientProvider>,
);
