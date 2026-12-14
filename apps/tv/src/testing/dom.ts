import { Window as TestWindow } from "happy-dom";

const browser = new TestWindow();
Object.assign(globalThis, {
  IS_REACT_ACT_ENVIRONMENT: true,
  window: browser,
  document: browser.document,
  addEventListener: (...args: Parameters<Window["addEventListener"]>) =>
    window.addEventListener(...args),
});
Object.defineProperty(globalThis, "history", { get: () => window.history, configurable: true });
