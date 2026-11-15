import { expect, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";

test("the real browser bootstrap mounts its provider stack and usable settings navigation", async () => {
  const browser = new Window({ url: "file:///desktop/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  root.id = "app";
  document.body.append(root);
  try {
    await act(async () => {
      await import("./main");
    });
    expect(root.querySelector("h1")?.textContent).toBe("Overview");
    await act(() => root.querySelector("button")?.click());
    expect(root.querySelector("h1")?.textContent).toBe("Companion settings");
    expect(root.textContent).toContain("No status has been requested");
  } finally {
    await act(() => render(null, root));
    await browser.happyDOM.close();
  }
});

test("bootstrap fails clearly when its HTML root is absent", () => {
  const child = Bun.spawnSync(
    [
      process.execPath,
      "-e",
      'import { Window } from "happy-dom"; Object.assign(globalThis,{document:new Window().document}); try { await import("./src/main"); process.exit(9); } catch (error) { console.log(error instanceof Error ? error.message : "non-error"); process.exit(1); }',
    ],
    { stdout: "pipe", stderr: "pipe", timeout: 1000 },
  );
  expect(child.exitCode).toBe(1);
  expect(child.stdout.toString().trim()).toBe("Homescreen requires its app root");
});
