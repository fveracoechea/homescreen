// Bun has no path normalization API for import graphs.
import { posix as path } from "node:path";
// Bun has no API that classifies both bare and prefixed Node builtin imports.
import { builtinModules } from "node:module";
import ts from "typescript";

const nodeBuiltins = new Set(builtinModules);

function externalStoreHook(
  node: ts.ImportDeclaration | ts.ExportDeclaration,
  specifier: string,
): boolean {
  if (specifier !== "preact/compat" || !ts.isImportDeclaration(node)) return false;
  const clause = node.importClause;
  const bindings = clause?.namedBindings;
  return Boolean(
    clause &&
    !clause.name &&
    bindings &&
    ts.isNamedImports(bindings) &&
    bindings.elements.length > 0 &&
    bindings.elements.every(
      (element) => (element.propertyName ?? element.name).text === "useSyncExternalStore",
    ),
  );
}

function imports(file: string, text: string): string[] {
  const result: string[] = [];
  function visit(node: ts.Node): void {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier) &&
      !externalStoreHook(node, node.moduleSpecifier.text)
    )
      result.push(node.moduleSpecifier.text);
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText() === "require")
    ) {
      const argument = node.arguments[0];
      result.push(argument && ts.isStringLiteral(argument) ? argument.text : "<dynamic-import>");
    }
    ts.forEachChild(node, visit);
  }
  visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
  return result;
}

function target(file: string, specifier: string, files: ReadonlyMap<string, string>): string {
  if (!specifier.startsWith(".")) return specifier;
  const resolved = path
    .normalize(path.join(path.dirname(file), specifier))
    .replace(/\.[cm]?jsx?$/, "");
  return (
    [resolved, `${resolved}.ts`, `${resolved}.tsx`, `${resolved}/index.ts`].find((candidate) =>
      files.has(candidate),
    ) ?? resolved
  );
}

function runtime(file: string): string | undefined {
  return /^(src|tools|companion|native)\//.exec(file)?.[1];
}

function forbiddenRuntime(from: string, to: string): boolean {
  if (/\.test\.tsx?$/.test(from) && (to === "bun:test" || to.startsWith("tools/testing/")))
    return false;
  if (!/\.test\.tsx?$/.test(from) && /\.test\.tsx?$/.test(to)) return true;
  const owner = runtime(from);
  const destination = runtime(to);
  if (owner === "tools") return false;
  if (to === "<dynamic-import>") return true;
  if (forbiddenRuntimePackage(owner, to)) return true;
  return Boolean(destination && owner !== destination && !to.endsWith("/schemas.ts"));
}

function forbiddenRuntimePackage(owner: string | undefined, specifier: string): boolean {
  if (owner === "src") return /^(bun(?:$|:)|node:)/.test(specifier) || nodeBuiltins.has(specifier);
  if (owner === "native") return /^(bun|preact|@tanstack\/preact-query)/.test(specifier);
  return false;
}

function primitiveForbidden(file: string): boolean {
  return /^(src\/modules\/|companion\/|native\/|tools\/|@tanstack\/|bun(?:$|:)|node:|webos|@webos)/.test(
    file,
  );
}

function edgeErrors(file: string, dependencies: readonly string[]): string[] {
  const errors: string[] = [];
  for (const dependency of dependencies) {
    if (forbiddenRuntime(file, dependency))
      errors.push(`${file}: runtime boundary to ${dependency}`);
    const module = /^(src\/modules\/[^/]+)\/(.+)$/.exec(dependency);
    if (
      module &&
      !file.startsWith(`${module[1]}/`) &&
      !/^(main|schemas)\.ts$/.test(module[2] ?? "")
    )
      errors.push(`${file}: private module import ${dependency}`);
    if (file.endsWith("/schemas.ts") && dependency !== "zod" && !dependency.endsWith("/schemas.ts"))
      errors.push(`${file}: schemas must be pure wire contracts, found ${dependency}`);
    if (/^(react(?:\/|$)|react-dom(?:\/|$)|preact\/compat)/.test(dependency))
      errors.push(`${file}: mixed renderer ${dependency}`);
  }
  return errors;
}

function publicEntryErrors(file: string, text: string): string[] {
  const match = /^src\/modules\/([^/]+)\/main\.ts$/.exec(file);
  if (!match?.[1]) return [];
  const expected = match[1]
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const values = source.statements.flatMap(publicExports);
  return values.length === 1 && values[0] === expected
    ? []
    : [`${file}: export only the ${expected} interface object and necessary types`];
}

function publicExports(statement: ts.Statement): string[] {
  if (ts.isExportDeclaration(statement)) {
    if (statement.isTypeOnly) return [];
    if (
      statement.exportClause &&
      ts.isNamedExports(statement.exportClause) &&
      statement.exportClause.elements.every((element) => element.isTypeOnly)
    )
      return [];
    return ["<non-object>"];
  }
  if (ts.isExportAssignment(statement)) return ["<non-object>"];
  if (
    !ts.canHaveModifiers(statement) ||
    !ts.getModifiers(statement)?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
  )
    return [];
  if (ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement)) return [];
  if (ts.isVariableStatement(statement))
    return statement.declarationList.declarations.map(publicValue);
  return ["<non-object>"];
}

function publicValue(declaration: ts.VariableDeclaration): string {
  const value = declaration.initializer;
  const initializer = value && ts.isSatisfiesExpression(value) ? value.expression : value;
  if (ts.isIdentifier(declaration.name) && initializer && ts.isObjectLiteralExpression(initializer))
    return declaration.name.text;
  return "<non-object>";
}

function check(files: ReadonlyMap<string, string>): string[] {
  const errors: string[] = [];
  const graph = new Map<string, string[]>();
  for (const [file, text] of files) {
    const dependencies = imports(file, text).map((specifier) => target(file, specifier, files));
    graph.set(file, dependencies);
    errors.push(...edgeErrors(file, dependencies));
    errors.push(...publicEntryErrors(file, text));
  }
  for (const file of files.keys()) {
    if (!file.startsWith("src/components/") || /\.test\.tsx?$/.test(file)) continue;
    const pending = [file];
    const seen = new Set<string>();
    while (pending.length) {
      const current = pending.pop();
      if (!current || seen.has(current)) continue;
      seen.add(current);
      if (primitiveForbidden(current))
        errors.push(`${file}: primitive dependency reaches ${current}`);
      pending.push(...(graph.get(current) ?? []));
    }
  }
  return errors;
}

export const boundaries = { check };

if (import.meta.main) {
  const files = new Map<string, string>();
  for await (const file of new Bun.Glob("{src,tools,companion,native}/**/*.{ts,tsx}").scan()) {
    if (
      file.includes("/fixtures/") &&
      (!/^tools\/testing\/fixtures\/[^/]+\.tsx?$/.test(file) || /\.data\.tsx?$/.test(file))
    )
      continue;
    files.set(file, await Bun.file(file).text());
  }
  const errors = check(files);
  if (errors.length) {
    console.error(`${errors.join("\n")}\nSee CODING_STANDARDS.md#module-and-runtime-boundaries.`);
    process.exit(1);
  }
}
