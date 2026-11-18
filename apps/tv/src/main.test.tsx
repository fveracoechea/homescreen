import { expect, spyOn, test } from "bun:test";
import { Window } from "happy-dom";
import { render } from "preact";
import { act } from "preact/test-utils";

test("bootstrap fails clearly when its HTML root is absent", () => {
  const child = Bun.spawnSync(
    [
      process.execPath,
      "-e",
      'import { Window } from "happy-dom"; Object.assign(globalThis,{document:new Window().document}); try { await import("./src/main"); process.exit(9); } catch (error) { console.log(error instanceof Error ? error.message : "non-error"); process.exit(1); }',
    ],
    {
      cwd: Bun.fileURLToPath(new URL("../", import.meta.url)),
      stdout: "pipe",
      stderr: "pipe",
      timeout: 1000,
    },
  );
  expect(child.exitCode).toBe(1);
  expect(child.stdout.toString().trim()).toBe("Homescreen requires its app root");
});

test("the real browser bootstrap mounts its provider stack and usable settings navigation", async () => {
  const browser = new Window({ url: "file:///desktop/index.html" });
  Object.assign(globalThis, { document: browser.document, window: browser });
  const root = document.createElement("div");
  root.id = "app";
  document.body.append(root);
  const getElementById = document.getElementById.bind(document);
  const lookup = spyOn(document, "getElementById").mockImplementation((id) => {
    expect(id).toBe("app");
    return getElementById(id);
  });
  try {
    let rootRejection: string | undefined;
    await act(async () => {
      try {
        await import("./main");
      } catch (error) {
        if (!(error instanceof Error) || error.message !== "Homescreen requires its app root")
          throw error;
        rootRejection = error.message;
      }
    });
    expect(rootRejection).toBeUndefined();
    expect(root.querySelector("h1")?.textContent).toBe("Dune: Part Two");
    expect(root.querySelectorAll("input")).toHaveLength(0);
    await act(() => root.querySelector<HTMLAnchorElement>("nav a:nth-child(2)")?.click());
    expect(root.querySelector("h1")?.textContent).toBe("App server settings");
    expect(root.textContent).toContain("No status has been requested");
  } finally {
    lookup.mockRestore();
    await act(() => render(null, root));
    await browser.happyDOM.close();
  }
});
