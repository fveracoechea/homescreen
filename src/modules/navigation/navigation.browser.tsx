import { options } from "preact";
import "../../main";

const probe = { renders: 0, rectangles: 0 };
Object.assign(window, { navigationProbe: probe });
const diffed = options.diffed?.bind(options);
options.diffed = (vnode) => {
  if (typeof vnode.type === "function" && ["App", "Favorites"].includes(vnode.type.name)) {
    probe.renders += 1;
  }
  diffed?.(vnode);
};
