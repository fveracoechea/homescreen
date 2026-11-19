import { startServer } from "@homescreen/server/bootstrap";
import { Config } from "@homescreen/server/config";
import { createTestCertificate } from "@homescreen/server/testing/tls";
import { assertStatus } from "./home-control.scenarios";
import type { BrowserScenario } from "../scenario";

export const scenarios = [
  {
    name: "home-control-status",
    source: "apps/tv/src/modules/home-control/status.browser.tsx",
    async setup({ fileUrl, directory, home, artifacts }) {
      const id = process.env.__STRYKER_ACTIVE_MUTANT__;
      await Bun.write(
        `${artifacts}/host-mutation.json`,
        JSON.stringify({ id, source: import.meta.path }),
      );
      const html = Bun.file(new URL(fileUrl));
      await Bun.write(
        html,
        (await html.text()).replace(
          "<head>",
          "<head><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src https://127.0.0.1:*\">",
        ),
      );
      const certificate = await createTestCertificate(`${directory}/tls`, home);
      const secret = crypto.randomUUID();
      const credential = `desktop.${secret}`;
      const entity = "sensor.synthetic_desktop_status";
      let calls = 0;
      const paths: string[] = [];
      let upstreamState = "synthetic idle";
      let release: (() => void) | undefined;
      const upstream = Bun.serve({
        hostname: "127.0.0.1",
        port: 0,
        fetch: async (request) => {
          calls += 1;
          paths.push(new URL(request.url).pathname);
          if (upstreamState === "pending")
            await new Promise<void>((resolve) => {
              release = resolve;
            });
          return Response.json({ entity_id: entity, state: upstreamState });
        },
      });
      let service: Awaited<ReturnType<typeof startServer>> | undefined;
      let denied: Awaited<ReturnType<typeof startServer>> | undefined;
      async function stop() {
        release?.();
        await service?.server.stop();
        await denied?.server.stop();
        // Stryker disable next-line BooleanLiteral: Released responses and closed app server sockets leave no active upstream request to force.
        await upstream.stop(true);
      }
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
          upstream: { origin: upstream.url.origin, token: secret, totalMs: 1500 },
        };
        service = await startServer(Config.parse({ host: configuration }));
        denied = await startServer(Config.parse({ host: { ...configuration, origins: [] } }));
        const origin = service.server.url.origin;
        const deniedOrigin = denied.server.url.origin;
        function config(overrides = {}) {
          return { mode: "synthetic", origin, credential, ...overrides };
        }
        const fixture = {
          config,
          deniedOrigin,
          calls: () => calls,
          paths: () => paths,
          state(value: string) {
            upstreamState = value;
          },
          release() {
            release?.();
          },
        };
        return {
          url: fileUrl,
          fixture,
          run: (view) => assertStatus(view, fixture, artifacts),
          stop,
        };
      } catch (error) {
        await stop();
        throw error;
      }
    },
  },
] satisfies readonly BrowserScenario[];
