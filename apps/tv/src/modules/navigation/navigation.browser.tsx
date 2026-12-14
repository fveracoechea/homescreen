import { Profiler } from "react";
import { createRoot } from "react-dom/profiling";
import { prepareApp } from "../../bootstrap";

const probe = { commits: 0 };
Object.assign(window, { navigationProbe: probe });
const { root, app } = prepareApp();
createRoot(root).render(
  <Profiler
    id="TV"
    onRender={() => {
      probe.commits++;
    }}
  >
    {app}
  </Profiler>,
);
