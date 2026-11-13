import { useLayoutEffect, useRef, useState } from "#hooks";
import { QueryClient, QueryClientProvider, useQuery } from "#query";
import { favorites, home, recommendations } from "./fixtures";
import { installWorkload, counters } from "./workload";
import type {} from "./protocol";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      retry: false,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});
const homeKey = ["prototype-home"];
const recommendationKey = ["prototype-recommendations"];

function HomeControls() {
  const { data = home } = useQuery({
    queryKey: homeKey,
    queryFn: async () => home,
    initialData: home,
  });
  return (
    <section aria-labelledby="home-heading">
      <h2 id="home-heading">
        At home <small>Local fixtures</small>
      </h2>
      <div className="home-controls">
        <button data-row="4" data-col="0" onClick={updateHome}>
          Lights <strong>{data.lights ? "On" : "Off"}</strong>
        </button>
        <button data-row="4" data-col="1" onClick={updateHome}>
          Living room <strong>{data.temperature.toFixed(1)} °C</strong>
        </button>
        <button data-row="4" data-col="2" onClick={updateHome}>
          Scene <strong>{data.scene}</strong>
        </button>
        <button data-row="4" data-col="3" onClick={updateHome}>
          Connection <strong>{data.connected ? "Online" : "Offline"}</strong>
        </button>
      </div>
      <output id="revision" data-revision={data.revision}>
        Home update {data.revision}
      </output>
    </section>
  );
}

function updateHome() {
  counters.updates++;
  queryClient.setQueryData(homeKey, (previous: typeof home = home) => ({
    ...previous,
    revision: previous.revision + 1,
    lights: !previous.lights,
    temperature: 20 + (previous.revision % 25) / 10,
    scene: previous.revision % 2 ? "Evening" : "Movie night",
  }));
}

function Recommendations({ onSelect }: { onSelect(title: string): void }) {
  const { data, isError } = useQuery({
    queryKey: recommendationKey,
    queryFn: async () => {
      await new Promise((resolve) => setTimeout(resolve, 250));
      if (new URLSearchParams(location.search).has("fail")) throw new Error("Fixture failure");
      return recommendations;
    },
  });
  if (isError)
    return (
      <section data-recommendations="failed">
        <h2>Recommendations unavailable</h2>
        <p>Favorites still work. Reload to retry the fixture.</p>
      </section>
    );
  if (!data)
    return (
      <section>
        <h2>Loading recommendations</h2>
        <p>Favorites are ready now.</p>
      </section>
    );
  return (
    <div data-recommendations="ready">
      {data.map((row, index) => (
        <section key={row.name} aria-label={row.name}>
          <h2>{row.name}</h2>
          <div className="posters">
            {row.titles.map((title, column) => (
              <button
                className="poster"
                key={title.id}
                data-row={index + 1}
                data-col={column}
                onClick={() => onSelect(title.title)}
              >
                <img src={title.poster} width="114" height="152" alt="" />
                <span>{title.title}</span>
                <small>{title.year}</small>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

function Details({ title, onClose }: { title: string; onClose(): void }) {
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(function restoreFocusOnClose() {
    const previous = document.activeElement;
    close.current?.focus();
    return () => {
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, []);
  return (
    <div className="backdrop">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-heading"
        className="details"
        onKeyDown={(event) => {
          if (event.key === "Escape" || event.key === "Backspace") onClose();
        }}
      >
        <p>Prototype details</p>
        <h2 id="detail-heading">{title}</h2>
        <p>This is a local fixture. No app launch, playback, or Home Assistant action occurs.</p>
        <button ref={close} onClick={onClose}>
          Close details
        </button>
      </section>
    </div>
  );
}

function Dashboard() {
  const [selected, setSelected] = useState<string | null>(null);
  const [lastLaunch, setLastLaunch] = useState("No app selected");
  useLayoutEffect(function installPrototypeControls() {
    installWorkload(updateHome);
    document.querySelector<HTMLButtonElement>('[data-row="0"][data-col="0"]')?.focus();
    window.prototype.launcherReadyMs = performance.now();
  }, []);
  function select(title: string) {
    counters.dialogs++;
    setSelected(title);
  }
  return (
    <>
      <header>
        <div>
          <h1>Homescreen</h1>
          <p>Your evening, without the noise.</p>
        </div>
        <time>19:30</time>
      </header>
      <main>
        <section aria-labelledby="favorites-heading">
          <h2 id="favorites-heading">Favorite apps</h2>
          <div className="favorites">
            {favorites.map((app, column) => (
              <button
                key={app}
                data-row="0"
                data-col={column}
                onClick={() => setLastLaunch(`${app} selected (simulated)`)}
              >
                {app}
              </button>
            ))}
          </div>
          <output>{lastLaunch}</output>
        </section>
        <Recommendations onSelect={select} />
        <HomeControls />
      </main>
      <footer>
        <span>Throwaway prototype: {__FRAMEWORK__ === "preact" ? "Preact" : "React"}</span>
        <span>Arrow keys to move. Enter to select. Escape to close.</span>
        <a href={`../${__FRAMEWORK__ === "react" ? "preact" : "react"}/${location.search}`}>
          Switch framework
        </a>
      </footer>
      {selected && <Details title={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

export function Prototype() {
  return (
    <QueryClientProvider client={queryClient}>
      <Dashboard />
    </QueryClientProvider>
  );
}
