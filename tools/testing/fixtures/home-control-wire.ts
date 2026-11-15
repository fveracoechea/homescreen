import { expect } from "bun:test";
import { createTestCertificate } from "../tls";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Status condition timed out: '+${JSON.stringify(expression)}));else setTimeout(check,25)}check()})`,
  );
}

const source = "src/modules/home-control/status.browser.tsx";

async function recordDelivery(artifacts: string) {
  const id = process.env.__STRYKER_ACTIVE_MUTANT__;
  if (id)
    await Bun.write(
      `${artifacts}/host-mutation.json`,
      JSON.stringify({ id, source: import.meta.path }),
    );
}

export const scenarios = [
  {
    name: "home-control-wire-errors",
    source,
    async setup({ fileUrl, directory, home, artifacts }) {
      await recordDelivery(artifacts);
      const certificate = await createTestCertificate(`${directory}/tls`, home);
      const untrusted = await createTestCertificate(`${directory}/untrusted-tls`);
      const credential = `desktop.${crypto.randomUUID().replaceAll("-", "")}`;
      let mode = "valid";
      let cancelled = 0;
      const headers = {
        "access-control-allow-origin": "null",
        "access-control-allow-methods": "GET",
        "access-control-allow-headers": "Authorization",
        "content-type": "application/json",
      };
      const server = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        tls: certificate.tls,
        async fetch(request) {
          if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
          expect(request.headers.get("authorization") === `Bearer ${credential}`).toBe(true);
          if (mode === "headers")
            await new Promise<void>((resolve) => {
              request.signal.addEventListener(
                "abort",
                () => {
                  cancelled += 1;
                  resolve();
                },
                { once: true },
              );
            });
          if (mode === "body")
            return new Response(
              new ReadableStream<Uint8Array>({
                cancel() {
                  cancelled += 1;
                },
              }),
              { headers },
            );
          if (mode === "invalid")
            return Response.json({ availability: "invalid", secret: "never shown" }, { headers });
          if (mode === "non-json") return new Response("never shown", { headers });
          if (mode === "http-error") return new Response("never shown", { status: 500, headers });
          if (mode === "error-overflow")
            return new Response(new Uint8Array(4097), { status: 500, headers });
          const content = JSON.stringify({ availability: "available", state: "synthetic wire" });
          if (mode === "gzip-overflow")
            return new Response(Bun.gzipSync(content.padEnd(16385)), {
              headers: { ...headers, "content-encoding": "gzip" },
            });
          if (mode === "limit") return new Response(content.padEnd(16384), { headers });
          return new Response(content, { headers });
        },
      });
      let untrustedServer: Bun.Server<undefined> | undefined;
      try {
        untrustedServer = Bun.serve({
          hostname: "127.0.0.1",
          port: 0,
          tls: untrusted.tls,
          fetch: () => Response.json({ availability: "unavailable" }, { headers }),
        });
        const origin = server.url.origin;
        const untrustedOrigin = untrustedServer.url.origin;
        function config(overrides = {}) {
          return { mode: "synthetic", origin, credential, totalMs: 150, bodyMs: 50, ...overrides };
        }
        return {
          url: fileUrl,
          async run(view) {
            await waitFor(view, "typeof window.homeControlFixture==='object'");
            expect(
              await view.evaluate(`window.homeControlFixture.read(${JSON.stringify(config())})`),
            ).toEqual({ availability: "available", state: "synthetic wire" });
            mode = "limit";
            expect(
              await view.evaluate(`window.homeControlFixture.read(${JSON.stringify(config())})`),
            ).toEqual({ availability: "available", state: "synthetic wire" });
            for (mode of [
              "invalid",
              "non-json",
              "http-error",
              "error-overflow",
              "gzip-overflow",
              "body",
              "headers",
            ]) {
              expect(
                await view.evaluate(`window.homeControlFixture.read(${JSON.stringify(config())})`),
              ).toBe("Status request failed");
            }
            mode = "body";
            expect(
              await view.evaluate(`window.homeControlFixture.read(${JSON.stringify(config())},5)`),
            ).toBe("Status request failed");
            expect(
              await view.evaluate(
                `Promise.all([window.homeControlFixture.read(${JSON.stringify(config())}),window.homeControlFixture.read(${JSON.stringify(config({ bodyMs: 80 }))})])`,
              ),
            ).toEqual(["Status request failed", "Status request failed"]);
            expect(cancelled >= 4).toBe(true);
            expect(
              await view.evaluate(
                `window.homeControlFixture.read(${JSON.stringify(config({ origin: untrustedOrigin }))})`,
              ),
            ).toBe("Status request failed");
            await untrustedServer?.stop(true);
            expect(
              await view.evaluate(
                `window.homeControlFixture.read(${JSON.stringify(config({ origin: untrustedOrigin }))})`,
              ),
            ).toBe("Status request failed");
            mode = "invalid";
            await view.evaluate(`window.homeControlFixture.configure(${JSON.stringify(config())})`);
            await view.click("nav a:nth-child(2)");
            await waitFor(view, "document.body.textContent.includes('Status read failed')");
            expect(await view.evaluate("document.body.textContent.includes('never shown')")).toBe(
              false,
            );
            await Bun.write(`${artifacts}/invalid-output.png`, await view.screenshot());
            await view.evaluate("window.homeControlFixture.configure(undefined)");
          },
          async stop() {
            await server.stop(true);
            await untrustedServer?.stop(true);
          },
        };
      } catch (error) {
        await server.stop(true);
        await untrustedServer?.stop(true);
        throw error;
      }
    },
  },
] satisfies readonly BrowserScenario[];
