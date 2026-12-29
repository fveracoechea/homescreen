import { expect, test } from "bun:test";
import { Effect, Layer } from "effect";
import { EffectTest } from "../../lib/effect-test";
import { WebOs } from "../web-os/main";
import { Performance } from "./main";

test("a shareable capture reports counts without revealing app or device identifiers", () =>
  EffectTest.run({
    layer: Performance.layerNoDeps("").pipe(
      Layer.provide(
        Layer.mock(WebOs, {
          performance: Effect.succeed({
            deviceIdentity: "a".repeat(64),
            system: null,
            availableMemory: null,
            swapUsed: null,
            swapTotal: null,
            uptime: null,
            varAvailable: null,
            mediaAvailable: null,
            osProcessCount: null,
            runningApps: ["com.example.private-app"],
            preloadPolicies: [
              { appId: "com.example.private-policy", enabled: true, allowed: false },
            ],
          }),
        }),
      ),
    ),
    effect: Effect.gen(function* () {
      const performance = yield* Performance;
      const report = yield* performance.capture({ selection: null, workload: null, json: true });
      const metrics: unknown = expect.arrayContaining([
        { metric: "runningAppCount", unit: "count", current: 1 },
        { metric: "enabledPreloadPolicyCount", unit: "count", current: 1 },
        { metric: "allowedPreloadPolicyCount", unit: "count", current: 0 },
      ]);
      expect(JSON.parse(report)).toMatchObject({ comparison: null, metrics, saved: false });
      expect(report).not.toMatch(/com\.example\.private-|a{64}/);
    }),
  }));
