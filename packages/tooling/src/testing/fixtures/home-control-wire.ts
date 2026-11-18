import { createTestCertificate } from "@homescreen/server/testing/tls";
import { assertWire } from "./home-control-wire.scenarios";
import type { BrowserScenario } from "../scenario";

export const scenarios = [
  {
    name: "home-control-wire-errors",
    source: "apps/tv/src/modules/home-control/status.browser.tsx",
    async setup({ fileUrl, directory, home, artifacts }) {
      const id = process.env.__STRYKER_ACTIVE_MUTANT__;
      await Bun.write(
        `${artifacts}/host-mutation.json`,
        JSON.stringify({ id, source: import.meta.path }),
      );
      const certificate = await createTestCertificate(`${directory}/tls`, home);
      const untrusted = await createTestCertificate(`${directory}/untrusted-tls`);
      const credential = `desktop.${crypto.randomUUID()}`;
      // Stryker disable next-line StringLiteral: Any non-fault sentinel selects the same valid response.
      let mode = "valid";
      let cancelled = 0;
      const authorizations: boolean[] = [];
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
          authorizations.push(request.headers.get("authorization") === `Bearer ${credential}`);
          if (mode === "headers") {
            await new Promise<void>((resolve) => {
              request.signal.addEventListener("abort", () => {
                resolve();
              });
            });
            cancelled += 1;
          }
          if (mode === "body")
            return new Response(
              new ReadableStream<Uint8Array>({
                start(controller) {
                  controller.enqueue(new TextEncoder().encode(" "));
                },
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
      async function stop() {
        await server.stop(true);
        await untrustedServer?.stop(
          // Stryker disable next-line BooleanLiteral: This fixed JSON endpoint has no pending stream after its bounded reads settle.
          true,
        );
      }
      try {
        const startedUntrusted = Bun.serve({
          hostname: "127.0.0.1",
          port: 0,
          tls: untrusted.tls,
          routes: {
            "/status/primary": Response.json({ availability: "unavailable" }, { headers }),
          },
        });
        untrustedServer = startedUntrusted;
        const origin = server.url.origin;
        const untrustedOrigin = untrustedServer.url.origin;
        function config(overrides = {}) {
          return { mode: "synthetic", origin, credential, totalMs: 150, bodyMs: 50, ...overrides };
        }
        const fixture = {
          config,
          caPath: certificate.caPath,
          untrustedCaPath: untrusted.caPath,
          untrustedOrigin,
          mode(value: string) {
            mode = value;
          },
          cancelled: () => cancelled,
          authorizations: () => authorizations,
          async stopUntrusted() {
            // Stryker disable next-line BooleanLiteral: This fixed JSON endpoint has no pending stream after its bounded reads settle.
            await startedUntrusted.stop(true);
          },
        };
        return {
          url: fileUrl,
          fixture,
          run: (view) => assertWire(view, fixture, artifacts),
          stop,
        };
      } catch (error) {
        await stop();
        throw error;
      }
    },
  },
] satisfies readonly BrowserScenario[];
