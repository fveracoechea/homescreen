import { expect } from "bun:test";
import { z } from "zod";
import { Companion } from "../../../companion/src/main";
import { createTestCertificate } from "../tls";
import type { BrowserScenario } from "../scenario";

async function waitFor(view: Bun.WebView, expression: string) {
  await view.evaluate(
    `new Promise((resolve,reject)=>{const end=Date.now()+2500;function check(){if(${expression})resolve(true);else if(Date.now()>end)reject(new Error('Status condition timed out: '+${JSON.stringify(expression)}));else setTimeout(check,25)}check()})`,
  );
}

async function hide(view: Bun.WebView) {
  const target = z
    .object({ targetId: z.string() })
    .parse(await view.cdp("Target.createTarget", { url: "about:blank", background: false }));
  await waitFor(view, "document.visibilityState==='hidden'");
  return async () => {
    await view.cdp("Target.closeTarget", { targetId: target.targetId });
    await view.cdp("Page.bringToFront");
    await waitFor(view, "document.visibilityState==='visible'");
  };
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
    name: "home-control-status",
    source,
    async setup({ fileUrl, directory, home, artifacts }) {
      await recordDelivery(artifacts);
      const html = Bun.file(new URL(fileUrl));
      await Bun.write(
        html,
        (await html.text()).replace(
          "<head>",
          "<head><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; style-src 'self'; connect-src https://127.0.0.1:*\">",
        ),
      );
      const certificate = await createTestCertificate(`${directory}/tls`, home);
      const secret = crypto.randomUUID().replaceAll("-", "");
      const credential = `desktop.${secret}`;
      const entity = "sensor.synthetic_desktop_status";
      let calls = 0;
      let upstreamState = "synthetic idle";
      let release: (() => void) | undefined;
      const upstream = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch: async (request) => {
          calls += 1;
          expect(new URL(request.url).pathname).toBe(`/api/states/${entity}`);
          if (upstreamState === "pending")
            await new Promise<void>((resolve) => {
              release = resolve;
            });
          return Response.json({ entity_id: entity, state: upstreamState });
        },
      });
      let companion: Awaited<ReturnType<typeof Companion.start>> | undefined;
      let denied: Awaited<ReturnType<typeof Companion.start>> | undefined;
      try {
        const configuration = {
          hostname: "127.0.0.1",
          port: 0,
          tls: { key: await certificate.tls.key.text(), cert: await certificate.tls.cert.text() },
          credentials: [
            { id: "desktop", sha256: new Bun.CryptoHasher("sha256").update(secret).digest("hex") },
          ],
          origins: ["null"],
          entities: { primary: entity },
          upstream: {
            origin: upstream.url.origin,
            token: crypto.randomUUID().replaceAll("-", ""),
            totalMs: 1500,
          },
        };
        companion = await Companion.start(configuration);
        denied = await Companion.start({ ...configuration, origins: [] });
        const origin = companion.server.url.origin;
        const deniedOrigin = denied.server.url.origin;
        function config(overrides = {}) {
          return { mode: "synthetic", origin, credential, ...overrides };
        }
        return {
          url: fileUrl,
          async run(view) {
            await waitFor(view, "typeof window.homeControlFixture==='object'");
            expect(calls).toBe(0);
            expect(
              await view.evaluate("document.body.textContent.includes('Not configured')"),
            ).toBe(false);
            await view.click("nav a:nth-child(2)");
            await waitFor(view, "document.body.textContent.includes('Not configured')");
            expect(calls).toBe(0);
            let preflights = 0;
            view.addEventListener("Network.requestWillBeSent", (event) => {
              const request = z
                .object({ data: z.object({ request: z.object({ method: z.string() }) }) })
                .parse(event);
              if (request.data.request.method === "OPTIONS") preflights += 1;
            });
            await view.evaluate(`window.homeControlFixture.configure(${JSON.stringify(config())})`);
            await waitFor(view, "document.body.textContent.includes('synthetic idle')");
            expect(calls).toBe(1);
            expect(preflights > 0).toBe(true);
            expect(
              await view.evaluate(
                "document.querySelector('meta[http-equiv=\"Content-Security-Policy\"]').content",
              ),
            ).toContain("script-src 'self'");
            expect(await view.evaluate("document.querySelectorAll('input').length")).toBe(0);
            await Bun.write(`${artifacts}/configured.png`, await view.screenshot());
            await view.click("#search-only");
            await view.click("nav a");
            await view.click("nav a:nth-child(2)");
            await waitFor(view, "document.body.textContent.includes('synthetic idle')");
            expect(calls).toBe(1);
            const resumeFresh = await hide(view);
            await resumeFresh();
            expect(calls).toBe(1);
            upstreamState = "unavailable";
            await view.evaluate("window.homeControlFixture.stale()");
            const resumeStale = await hide(view);
            await resumeStale();
            await waitFor(view, "document.body.textContent.includes('Unavailable')");
            expect(calls).toBe(2);
            upstreamState = "pending";
            await view.click("section button");
            await waitFor(view, "document.querySelector('section button')?.disabled===true");
            expect(
              await view.evaluate(
                "document.querySelector('section button').getAttribute('aria-busy')",
              ),
            ).toBe("true");
            await Bun.write(`${artifacts}/pending.png`, await view.screenshot());
            const resumePending = await hide(view);
            await waitFor(view, "document.querySelector('section button')?.disabled===false");
            release?.();
            await resumePending();
            await view.click("section button");
            await waitFor(view, "document.querySelector('section button')?.disabled===true");
            await view.click("nav a");
            await waitFor(view, "document.querySelector('h1')?.textContent==='Overview'");
            expect(await view.evaluate("document.activeElement?.textContent")).toBe("Overview");
            release?.();
            upstreamState = "synthetic returned";
            await view.evaluate("window.homeControlFixture.stale()");
            await view.click("nav a:nth-child(2)");
            await waitFor(view, "document.body.textContent.includes('synthetic returned')");
            const beforeDenial = calls;
            await view.evaluate(
              `window.homeControlFixture.configure(${JSON.stringify(config({ credential: "desktop." + "z".repeat(32) }))})`,
            );
            await waitFor(view, "document.body.textContent.includes('Access rejected')");
            expect(calls).toBe(beforeDenial);
            expect(
              await view.evaluate("document.body.textContent.includes('synthetic returned')"),
            ).toBe(false);
            await Bun.write(`${artifacts}/rejected.png`, await view.screenshot());
            await view.evaluate(
              `window.homeControlFixture.configure(${JSON.stringify(config({ origin: deniedOrigin }))})`,
            );
            await waitFor(view, "document.body.textContent.includes('Status read failed')");
            expect(calls).toBe(beforeDenial);
            await Bun.write(`${artifacts}/error.png`, await view.screenshot());
            expect(
              await view.evaluate(
                "JSON.stringify(window.homeControlFixture.keys()).includes('desktop')",
              ),
            ).toBe(false);
            expect(
              await view.evaluate(
                "(()=>{try{window.homeControlFixture.configure({mode:'production'});return false}catch{return true}})()",
              ),
            ).toBe(true);
            await waitFor(view, "document.body.textContent.includes('Not configured')");
            expect(calls).toBe(beforeDenial);
            await view.evaluate("window.homeControlFixture.configure(undefined)");
            await waitFor(view, "document.body.textContent.includes('Not configured')");
            expect(await view.evaluate("window.homeControlFixture.keys().length")).toBe(0);
            expect(await view.evaluate("window.homeControlFixture.violations")).toEqual([]);
          },
          async stop() {
            release?.();
            await companion?.server.stop();
            await denied?.server.stop();
            await upstream.stop(true);
          },
        };
      } catch (error) {
        release?.();
        await companion?.server.stop();
        await denied?.server.stop();
        await upstream.stop(true);
        throw error;
      }
    },
  },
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
