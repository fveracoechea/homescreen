#!/usr/bin/env bun
import { BunRuntime, BunServices } from "@effect/platform-bun";
import { Effect } from "effect";
import { Command } from "effect/cli";
import release from "../../../package.json";
import { createCommand } from "./command";
import { WebOs } from "./modules/web-os/main";

if (import.meta.main) {
  Command.run(createCommand(WebOs.layer), { version: release.version }).pipe(
    Effect.provide(BunServices.layer),
    BunRuntime.runMain,
  );
}
