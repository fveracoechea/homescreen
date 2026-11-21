import { expect, test } from "bun:test";
// Bun has no temporary-directory, listing or recursive-removal API.
import { mkdir, mkdtemp, readdir, rm } from "node:fs/promises";
import { WorkspaceFixture } from "./testing/workspace";
import manifest from "../../../package.json";

test.each([".", "packages/tooling"])(
  "%s intentionally selects no unavailable dependency guidance",
  (cwd) => {
    const child = Bun.spawnSync(
      [
        process.execPath,
        "--no-env-file",
        "--no-install",
        `${import.meta.dir}/command.ts`,
        "intent",
        "list",
        "--json",
      ],
      {
        cwd,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 5000,
      },
    );
    expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(0);
    expect(JSON.parse(child.stdout.toString())).toMatchObject({
      packages: [],
      skills: [],
      warnings: [],
      notices: ["intent.skills is empty — no skill sources are permitted."],
    });
  },
);

test("documented Intent commands distinguish available, unavailable, and intentionally empty guidance", async () => {
  const instructions = await Bun.file("AGENTS.md").text();
  const list = /`(bun[^`]+ intent list)`/.exec(instructions)?.[1];
  const load = /`(bun[^`]+ intent load <package>#<skill>)`/.exec(instructions)?.[1];
  expect(list).toBe("bun --no-env-file run intent list");
  expect(load).toBe("bun --no-env-file run intent load <package>#<skill>");
  if (!list || !load) throw new Error("Missing installed Intent instructions");
  const directory = await mkdtemp("/tmp/opencode/intent-command-");
  const env = {
    ...process.env,
    BUN_INSTALL_CACHE_DIR: `${directory}/cache`,
    npm_config_registry: "http://127.0.0.1:1",
  };
  try {
    await mkdir(env.BUN_INSTALL_CACHE_DIR);
    await WorkspaceFixture.prepare({ root: process.cwd(), destination: directory });
    await Bun.write(
      `${directory}/package.json`,
      JSON.stringify({
        ...manifest,
        dependencies: { "intent-command-fixture": "1.0.0" },
        intent: { skills: ["intent-command-fixture"] },
      }),
    );
    await Bun.write(
      `${directory}/node_modules/intent-command-fixture/package.json`,
      JSON.stringify({
        name: "intent-command-fixture",
        version: "1.0.0",
        repository: "https://github.com/example/intent-command-fixture",
      }),
    );
    await Bun.write(
      `${directory}/node_modules/intent-command-fixture/skills/fixture-read/SKILL.md`,
      "---\nname: fixture-read\ndescription: Read the controlled fixture.\n---\n\nControlled fixture guidance: preserve the violet canary.\n",
    );
    for (const command of [
      list,
      load.replace("<package>#<skill>", "intent-command-fixture#fixture-read"),
    ]) {
      const child = Bun.spawnSync([process.execPath, ...command.split(" ").slice(1)], {
        cwd: directory,
        env,
        stdout: "pipe",
        stderr: "pipe",
        timeout: 5000,
      });
      expect(child.exitCode, child.stdout.toString() + child.stderr.toString()).toBe(0);
      if (command.includes("load")) {
        expect(child.stdout.toString()).toContain(
          "Controlled fixture guidance: preserve the violet canary.",
        );
      } else {
        expect(child.stdout.toString()).toContain("1 intent-enabled packages, 1 skills");
        expect(child.stdout.toString()).toContain("fixture-read");
        expect(child.stdout.toString()).not.toContain("not discovered");
      }
    }
    await rm(`${directory}/node_modules/intent-command-fixture/skills`, { recursive: true });
    const unavailable = Bun.spawnSync(
      [process.execPath, "--no-env-file", "run", "intent", "list", "--json"],
      { cwd: directory, env, stdout: "pipe", stderr: "pipe", timeout: 5000 },
    );
    expect(unavailable.exitCode).toBe(0);
    expect(JSON.parse(unavailable.stdout.toString())).toMatchObject({
      packages: [],
      skills: [],
      notices: ['"intent-command-fixture" is declared in intent.skills but was not discovered.'],
    });
    const missing = Bun.spawnSync(
      [
        process.execPath,
        "--no-env-file",
        "run",
        "intent",
        "load",
        "intent-command-fixture#fixture-read",
      ],
      { cwd: directory, env, stdout: "pipe", stderr: "pipe", timeout: 5000 },
    );
    expect(missing.exitCode).not.toBe(0);
    expect(missing.stdout.toString() + missing.stderr.toString()).toContain(
      "intent-command-fixture",
    );
    expect(missing.stdout.toString()).not.toContain(
      "Controlled fixture guidance: preserve the violet canary.",
    );
    await Bun.write(
      `${directory}/package.json`,
      JSON.stringify({ ...manifest, intent: { skills: [] } }),
    );
    const empty = Bun.spawnSync(
      [process.execPath, "--no-env-file", "run", "intent", "list", "--json"],
      { cwd: directory, env, stdout: "pipe", stderr: "pipe", timeout: 5000 },
    );
    expect(empty.exitCode).toBe(0);
    expect(JSON.parse(empty.stdout.toString())).toMatchObject({
      packages: [],
      skills: [],
      warnings: [],
      notices: ["intent.skills is empty — no skill sources are permitted."],
    });
    expect(await readdir(env.BUN_INSTALL_CACHE_DIR)).toEqual([]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
