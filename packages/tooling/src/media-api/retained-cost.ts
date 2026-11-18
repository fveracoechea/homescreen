// Bun has no temporary-directory API.
import { mkdtemp } from "node:fs/promises";
import { buildDesktop } from "../build/build";
import { z } from "zod";

const settings = {
  target: "browser",
  format: "iife",
  splitting: false,
  jsx: { runtime: "automatic", importSource: "preact" },
  env: "disable",
  define: { "process.env.NODE_ENV": '"production"' },
  minify: true,
  metafile: true,
} satisfies Partial<Bun.BuildConfig>;

function git(...args: string[]) {
  const result = Bun.spawnSync(["git", ...args], { stdout: "pipe", stderr: "pipe" });
  if (result.exitCode !== 0) throw new Error(result.stderr.toString());
  return result.stdout.toString().trim();
}

async function measure(directory: string, variant: string, registry: string) {
  const entry = `${process.cwd()}/packages/tooling/src/media-api/retained-consumer.ts`;
  const registryPath = `${process.cwd()}/packages/tooling/src/media-api/retained-registry.ts`;
  const consumer =
    'import { registry } from "./retained-registry.ts"; globalThis.mediaContractSchemas = registry;\n';
  const result = await Bun.build({
    ...settings,
    entrypoints: [entry],
    files: { [entry]: consumer, [registryPath]: registry },
  });
  const output = result.outputs[0];
  if (!result.success || !result.metafile || result.outputs.length !== 1 || !output)
    throw new Error(`Retained ${variant} build failed`);
  const bytes = new Uint8Array(await output.arrayBuffer());
  const retained = new Set<string>();
  for (const output of Object.values(result.metafile.outputs))
    for (const [input, metadata] of Object.entries(output.inputs))
      if (metadata.bytesInOutput > 0) retained.add(input);
  const inputs = Object.keys(result.metafile.inputs).sort();
  const generatedInputs = [...retained]
    .filter(
      (input) =>
        input.includes("/generated/") ||
        input === "packages/contracts/src/media-recommendations/schemas.ts",
    )
    .sort();
  await Bun.write(`${directory}/${variant}.js`, bytes);
  await Bun.write(
    `${directory}/${variant}.metafile.json`,
    JSON.stringify(result.metafile, null, 2),
  );
  await Bun.write(`${directory}/${variant}.registry.ts`, registry);
  await Bun.write(`${directory}/consumer.ts`, consumer);
  return {
    bytes: bytes.byteLength,
    sha256: new Bun.CryptoHasher("sha256").update(bytes).digest("hex"),
    inputs,
    generatedInputs,
  };
}

async function run() {
  const inventory = z
    .array(z.object({ identity: z.string(), symbol: z.string(), registrationArtifact: z.string() }))
    .parse(
      await Bun.file("apps/tv/src/modules/media-api/generated/inventory.generated.json").json(),
    );
  const index = process.argv.indexOf("--outdir");
  const directory =
    index < 0 ? await mkdtemp("/tmp/opencode/media-retained-cost-") : process.argv[index + 1];
  if (
    !directory?.startsWith("/") ||
    directory === process.cwd() ||
    directory.startsWith(`${process.cwd()}/`) ||
    directory.split("/").includes("..")
  )
    throw new Error("Retained-cost artifacts require an absolute directory outside the checkout");
  if (inventory.length !== 173 || new Set(inventory.map((entry) => entry.identity)).size !== 173)
    throw new Error("Run media-api:check before measuring the full pinned inventory");
  const activeRegistry =
    'import { MediaSchemas } from "../../../../apps/tv/src/modules/media-api/schemas"; export const registry = Object.assign({}, ...Object.values(MediaSchemas));\n';
  const fullRegistry =
    inventory
      .map(
        (entry, index) =>
          `import { ${entry.symbol} as contract${index} } from "../../../../apps/tv/src/modules/media-api/generated/${entry.registrationArtifact}";`,
      )
      .join("\n") +
    `\nexport const registry = Object.assign({}, ${inventory.map((_, index) => `contract${index}`).join(", ")});\n`;
  const active = await measure(directory, "active", activeRegistry);
  const full = await measure(directory, "full", fullRegistry);
  await buildDesktop(`${directory}/ordinary`);
  const ordinaryJavascript = await Bun.file(`${directory}/ordinary/main.js`).bytes();
  const ordinaryMetafile = z
    .object({ inputs: z.record(z.string(), z.unknown()) })
    .parse(await Bun.file(`${directory}/ordinary/metafile.json`).json());
  const inputs = Object.keys(ordinaryMetafile.inputs).sort();
  if (
    inputs.some((input) =>
      /(?:^packages\/tooling\/src\/|msw\/|env\.server|inventory\.generated|retained-registry|\.env$)/.test(
        input,
      ),
    )
  )
    throw new Error("Ordinary production graph contains tooling, mocks or server configuration");
  const report = {
    source: {
      commit: git("rev-parse", "HEAD"),
      tree: git("rev-parse", "HEAD^{tree}"),
      status: git("status", "--porcelain"),
      bun: Bun.version,
      revision: Bun.revision,
      executable: process.execPath,
    },
    command:
      "nix develop --no-update-lock-file --command bun --no-env-file run media-api:retained-cost",
    settings,
    consumer:
      "Both variants expose every registered request/response schema through globalThis.mediaContractSchemas. No HTTP execution is admitted.",
    active,
    full,
    deltaBytes: full.bytes - active.bytes,
    ordinary: {
      bytes: ordinaryJavascript.byteLength,
      sha256: new Bun.CryptoHasher("sha256").update(ordinaryJavascript).digest("hex"),
      inputs,
    },
    limits:
      "Bundle bytes are not heap, CPU, live-network or physical-TV evidence. Ordinary startup is not the active-consumer cost baseline.",
  };
  await Bun.write(`${directory}/report.json`, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ directory, ...report }, null, 2));
}

await run();
