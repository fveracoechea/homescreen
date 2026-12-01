import { isBuiltin } from "node:module";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import type { RuleTester } from "oxlint/plugins-dev";
import ts from "typescript";

type Rule = Parameters<RuleTester["run"]>[1];

interface ImportSource {
  type: string;
  range: [number, number];
  value?: unknown;
}

const modulePath = /^(apps\/(?:server|tv)\/src\/modules\/([^/]+))(?:\/(.*))?$/;
const contractsPath = "packages/contracts/";
const legacyProviderPath = /^packages\/contracts\/src\/(?:tmdb|open-meteo)\//;
const legacyProviderExport = /^@homescreen\/contracts\/(?:tmdb|open-meteo)(?:\/|$)/;
const generated = /\.generated(?:\.[cm]?[jt]sx?)?$/;
const hostPath = /^(?:apps\/server|packages\/tooling|native)\//;
const doc = "See CODING_STANDARDS.md#module-and-runtime-boundaries.";
const projectOptions = new Map<string, ts.CompilerOptions>();
const bundlerOptions = { moduleResolution: ts.ModuleResolutionKind.Bundler };

function repoPath(root: string, filename: string): string {
  return relative(root, filename).split(sep).join("/");
}

function siblingViolation(importer: string, target: string): string | undefined {
  const [, directory, name, entry] = modulePath.exec(target) ?? [];
  if (!directory || importer.startsWith(`${directory}/`)) return;
  if (/^(main|schemas)(\.[cm]?[jt]sx?)?$/.test(entry ?? "")) return;
  return `Use the ${name} module's main.ts or schemas.ts entry. ${doc}`;
}

function isUpstreamSchema(target: string): boolean {
  return (
    legacyProviderPath.test(target) || (target.startsWith(contractsPath) && generated.test(target))
  );
}

function contractsViolation(importer: string, target: string): string | undefined {
  const legacyProviderRegistration =
    legacyProviderPath.test(importer) &&
    importer === `${dirname(target)}/schemas.ts` &&
    generated.test(target);
  if (legacyProviderRegistration) return;
  if (target.startsWith("apps/") || hostPath.test(target) || isUpstreamSchema(target)) {
    return `Wire contracts cannot depend on ${target}. ${doc}`;
  }
}

function tvViolation(
  source: string,
  target: string,
  filename: string,
  resolved: string,
): string | undefined {
  if (hostPath.test(target) && source !== "@homescreen/server/rpc") {
    return `The TV cannot depend on ${target}. Use shared wire contracts. ${doc}`;
  }
  if (isUpstreamSchema(target)) {
    return `The TV cannot depend on upstream-only schemas. Use shared wire contracts. ${doc}`;
  }
  if (target.startsWith(contractsPath) && !isContractExport(source, filename, resolved)) {
    return `Use a public @homescreen/contracts export instead of ${target}. ${doc}`;
  }
}

function isContractExport(source: string, filename: string, resolved: string): boolean {
  if (!/^@homescreen\/contracts(?:\/|$)/.test(source)) return false;
  return (
    ts.resolveModuleName(source, filename, bundlerOptions, ts.sys).resolvedModule
      ?.resolvedFileName === resolved
  );
}

function isHostTypeSource(source: string, contracts: boolean, testFile: boolean): boolean {
  if (source.startsWith("bun:")) return source !== "bun:test" || !testFile;
  if (isBuiltin(source) || /^@effect\/platform-(?:bun|node)(?:\/|$)/.test(source)) return true;
  if (/^hono(?:\/|$)/.test(source)) return contracts || source !== "hono/client";
  if (/^@homescreen\/server(?:\/|$)/.test(source))
    return contracts || source !== "@homescreen/server/rpc";
  return (
    /^@homescreen\/tooling(?:\/|$)/.test(source) ||
    (contracts && /^@homescreen\/tv(?:\/|$)/.test(source))
  );
}

function compilerOptions(filename: string): ts.CompilerOptions {
  const config = ts.findConfigFile(dirname(filename), (path) => ts.sys.fileExists(path));
  if (!config) return bundlerOptions;
  const cached = projectOptions.get(config);
  if (cached) return cached;
  const project = ts.getParsedCommandLineOfConfigFile(
    config,
    {},
    {
      ...ts.sys,
      readDirectory: () => [],
      onUnRecoverableConfigFileDiagnostic: () => undefined,
    },
  );
  const options = { ...bundlerOptions, ...project?.options };
  projectOptions.set(config, options);
  return options;
}

const publicImport: Rule = {
  create(context) {
    const root = context.cwd;
    const filename = context.physicalFilename;
    const importer = repoPath(root, filename);
    const contracts = importer.startsWith(contractsPath);
    const tv = importer.startsWith("apps/tv/src/");
    const testFile = /\.test\.tsx?$/.test(importer);
    let options: ts.CompilerOptions | undefined;

    function resolveImport(source: string): string | undefined {
      if (source.startsWith(".") || isAbsolute(source)) return resolve(dirname(filename), source);
      options ??= compilerOptions(filename);
      if (
        !options.paths &&
        !options.baseUrl &&
        !source.startsWith("#") &&
        !source.startsWith("@homescreen/")
      )
        return;
      return ts.resolveModuleName(source, filename, options, ts.sys).resolvedModule
        ?.resolvedFileName;
    }

    function check(node: ImportSource | null): void {
      if (node?.type !== "Literal" || typeof node.value !== "string") return;
      const resolved = resolveImport(node.value);
      if (!resolved) return;
      const target = repoPath(root, resolved);
      const runtimeViolation = contracts
        ? contractsViolation(importer, target)
        : tv
          ? tvViolation(node.value, target, filename, resolved)
          : undefined;
      const message = runtimeViolation ?? siblingViolation(importer, target);
      if (message) context.report({ node, message });
    }

    function checkImportType(node: ImportSource): void {
      // Oxlint's stock import restrictions do not visit inline TypeScript import types.
      if ((contracts || tv) && typeof node.value === "string") {
        if (legacyProviderExport.test(node.value)) {
          context.report({
            node,
            message: `Use shared wire contracts, not upstream-only schemas. ${doc}`,
          });
          return;
        }
        if (isHostTypeSource(node.value, contracts, testFile)) {
          context.report({ node, message: `Do not import host types from ${node.value}. ${doc}` });
          return;
        }
      }
      check(node);
    }

    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      TSImportType: (node) => checkImportType(node.source),
      TSExternalModuleReference: (node) => check(node.expression),
    };
  },
};

export default { rules: { "public-import": publicImport } };
