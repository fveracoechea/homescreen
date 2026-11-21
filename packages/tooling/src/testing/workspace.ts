// Bun has no directory creation, canonical-path or symlink API.
import { mkdir, realpath, symlink } from "node:fs/promises";
import { z } from "zod";

const manifest = z.object({
  name: z.string(),
  dependencies: z.record(z.string(), z.string()).optional(),
  devDependencies: z.record(z.string(), z.string()).optional(),
});
const packages = [
  "apps/tv",
  "apps/server",
  "packages/contracts",
  "packages/tsconfig",
  "packages/tooling",
];

interface WorkspaceInput {
  root: string;
  destination: string;
}

export const WorkspaceFixture = {
  /** Copy package metadata, never original workspace links, into a synthetic checkout. */
  async prepare(input: WorkspaceInput) {
    const { root, destination } = input;
    for (const file of [
      "bunfig.toml",
      "tsconfig.json",
      "tsconfig.tv.json",
      ".oxlintrc.json",
      "packages/tooling/src/lint/query-plugin.ts",
      "packages/tooling/src/lint/test-plugin.ts",
      "packages/tooling/src/command.ts",
      "packages/tooling/src/server-types.ts",
      "packages/tooling/src/server-types-consumer.ts",
      "packages/tooling/src/testing/workspace.ts",
    ])
      await Bun.write(`${destination}/${file}`, Bun.file(`${root}/${file}`));
    for (const directory of packages) {
      for await (const file of new Bun.Glob("{package.json,*.json}").scan(`${root}/${directory}`))
        await Bun.write(
          `${destination}/${directory}/${file}`,
          Bun.file(`${root}/${directory}/${file}`),
        );
    }
    for await (const file of new Bun.Glob("src/**/*.ts").scan(`${root}/packages/contracts`))
      if (!file.endsWith(".test.ts"))
        await Bun.write(
          `${destination}/packages/contracts/${file}`,
          Bun.file(`${root}/packages/contracts/${file}`),
        );
    await this.link(input);
  },
  /** Workspace dependencies resolve to copies; only immutable external installations are shared. */
  async link(input: WorkspaceInput) {
    const { root, destination } = input;
    const entries = await Promise.all(
      packages.map(async (directory) => ({
        directory,
        ...manifest.parse(await Bun.file(`${destination}/${directory}/package.json`).json()),
      })),
    );
    const locals = new Map(entries.map((entry) => [entry.name, entry.directory]));
    await mkdir(`${destination}/node_modules`, { recursive: true });
    for (const entry of entries) {
      const dependencies = { ...entry.dependencies, ...entry.devDependencies };
      for (const [name, version] of Object.entries(dependencies)) {
        const local = locals.get(name);
        if (version.startsWith("workspace:") !== Boolean(local))
          throw new Error(`Invalid workspace dependency: ${name}`);
        const target = local
          ? `${destination}/${local}`
          : await realpath(`${root}/${entry.directory}/node_modules/${name}`);
        const link = `${destination}/${entry.directory}/node_modules/${name}`;
        await mkdir(link.slice(0, link.lastIndexOf("/")), { recursive: true });
        await symlink(target, link, "dir");
      }
    }
  },
};
