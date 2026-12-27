import { expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const simulatedCli = `
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Effect, Layer, Redacted } from "effect";
import { Command } from "effect/cli";
import { createCommand } from "./command.ts";
import { WebOs } from "./modules/web-os/main.ts";

const [file, pause, ...args] = Bun.argv.slice(1);
const device = Redacted.make("private-process-simulation");
const observeHomePromotion = Effect.promise(async () => ({
  device,
  homePromotion: { status: "available", value: (await Bun.file(file).json()).value },
}));
const pauseAt = async (point) => {
  if (pause !== point) return;
  console.log("paused");
  await Bun.sleep(60_000);
};
const setHomePromotion = ({ before, value }) => Effect.promise(async () => {
  const state = await Bun.file(file).json();
  if (state.value !== before) throw Error("Incorrect simulated write precondition");
  await pauseAt("before");
  await Bun.write(file, JSON.stringify({ ...state, value, writes: [...state.writes, value] }));
  await pauseAt("after");
});
const cli = createCommand(() => Layer.mock(WebOs, { observeHomePromotion, setHomePromotion }));
Command.runWith(cli, { version: "0.0.0" })(args).pipe(Effect.provide(BunServices.layer), BunRuntime.runMain);
`;

test.each([
  ["before", true, []],
  ["after", false, [false]],
] as const)(
  "a fresh CLI recovers after its writer process is killed %s the simulated write",
  async (pause, value, writes) => {
    const directory = await mkdtemp(join(tmpdir(), "homescreen-recovery-process-"));
    const state = join(directory, "device.json");
    const profile = join(directory, "profile.json");
    const start = (mode: string, command: string) =>
      Bun.spawn(
        [
          process.execPath,
          "--no-env-file",
          "--eval",
          simulatedCli,
          state,
          mode,
          command,
          "--state-dir",
          join(directory, "journal"),
          ...(command === "restore" ? [] : ["--profile", profile]),
          "--json",
        ],
        {
          cwd: fileURLToPath(new URL("./", import.meta.url)),
          stdout: "pipe",
          stderr: "pipe",
          timeout: 4_000,
        },
      );
    async function run(command: string) {
      const child = start("never", command);
      const [exit, out, error] = await Promise.all([
        child.exited,
        child.stdout.text(),
        child.stderr.text(),
      ]);
      return { exit, out, error };
    }

    try {
      await Bun.write(profile, '{"version":1,"privacy":{"promotions":false}}');
      await Bun.write(state, '{"value":true,"writes":[],"unrelated":"retained"}');
      expect(await run("plan")).toMatchObject({ exit: 0, error: "" });
      const writer = start(pause, "apply");
      try {
        const reader = writer.stdout.getReader();
        const ready = await reader.read();
        reader.releaseLock();
        expect(new TextDecoder().decode(ready.value)).toContain("paused");
        expect(await Bun.file(state).json()).toEqual({ value, writes, unrelated: "retained" });
        expect(await run("apply")).toMatchObject({ exit: 1, out: '{"error":"locked"}\n' });
      } finally {
        writer.kill("SIGKILL");
        await writer.exited;
      }
      expect(await run("apply")).toMatchObject({ exit: 0, error: "" });
      expect(await Bun.file(state).json()).toEqual({
        value: false,
        writes: [false],
        unrelated: "retained",
      });
      expect(await run("restore")).toMatchObject({ exit: 0, error: "" });
      expect(await Bun.file(state).json()).toEqual({
        value: true,
        writes: [false, true],
        unrelated: "retained",
      });
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
);
