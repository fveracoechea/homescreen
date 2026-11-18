// Bun has no directory or symlink API.
import { mkdir, realpath, symlink } from "node:fs/promises";
import { z } from "zod";

export const TestConsumer = {
  /** Compile and execute copied server schema consumers with local contract package links. */
  async prepare(input: { destination: string }) {
    const root = Bun.fileURLToPath(new URL("../../../", import.meta.url));
    const packages = ["apps/server", "packages/contracts", "packages/tsconfig"];
    const names = new Map([
      ["@homescreen/server", "apps/server"],
      ["@homescreen/contracts", "packages/contracts"],
      ["@homescreen/tsconfig", "packages/tsconfig"],
    ]);
    for (const directory of packages) {
      for await (const file of new Bun.Glob("**/*.{ts,json}").scan({
        cwd: `${root}/${directory}`,
        onlyFiles: true,
      })) {
        if (file.includes("node_modules/") || file.endsWith(".test.ts")) continue;
        await Bun.write(
          `${input.destination}/${directory}/${file}`,
          Bun.file(`${root}/${directory}/${file}`),
        );
      }
      const manifest = z
        .object({
          dependencies: z.record(z.string(), z.string()).optional(),
          devDependencies: z.record(z.string(), z.string()).optional(),
        })
        .parse(await Bun.file(`${root}/${directory}/package.json`).json());
      for (const name of Object.keys({ ...manifest.dependencies, ...manifest.devDependencies })) {
        const local = names.get(name);
        const target = local
          ? `${input.destination}/${local}`
          : await realpath(`${root}/${directory}/node_modules/${name}`);
        const link = `${input.destination}/${directory}/node_modules/${name}`;
        await mkdir(link.slice(0, link.lastIndexOf("/")), { recursive: true });
        await symlink(target, link, "dir");
      }
    }
  },
  compile(input: { directory: string }) {
    const compiler = Bun.fileURLToPath(
      new URL("./bin/tsc", import.meta.resolve("typescript7/package.json")),
    );
    return Bun.spawnSync(
      [process.execPath, "--no-env-file", compiler, "-p", "apps/server/tsconfig.json"],
      { cwd: input.directory, stdout: "pipe", stderr: "pipe", timeout: 15000 },
    );
  },
};
