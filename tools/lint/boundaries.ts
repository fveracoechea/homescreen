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
    bindings.elements.every((element) =>
      ["useSyncExternalStore", "Suspense"].includes((element.propertyName ?? element.name).text),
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
  if (!/\.(test|browser)\.tsx?$/.test(from) && /\.browser\.tsx?$/.test(to)) return true;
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
    if (file.endsWith("/schemas.ts") && !schemaDependency(file, dependency))
      errors.push(`${file}: schemas must be pure wire contracts, found ${dependency}`);
    if (/^(react(?:\/|$)|react-dom(?:\/|$)|preact\/compat)/.test(dependency))
      errors.push(`${file}: mixed renderer ${dependency}`);
    errors.push(...mediaEdgeErrors(file, dependency));
  }
  return errors;
}

function schemaDependency(file: string, dependency: string) {
  return (
    dependency === "zod" ||
    dependency.endsWith("/schemas.ts") ||
    (file === "src/modules/media-api/schemas.ts" && generatedContract(dependency))
  );
}

function mediaEdgeErrors(file: string, dependency: string) {
  const errors: string[] = [];
  if (
    generatedContract(dependency) &&
    !generatedContract(file) &&
    file !== "src/modules/media-api/schemas.ts"
  )
    errors.push(`${file}: private generated import ${dependency}`);
  if (file.startsWith("src/") && !/\.(test|browser)\.tsx?$/.test(file)) {
    if (dependency.startsWith("src/development/") && !file.startsWith("src/development/"))
      errors.push(`${file}: mock development entry cannot enter ordinary application code`);
    if (/^msw(?:\/|$)/.test(dependency) && !file.startsWith("src/development/"))
      errors.push(`${file}: MSW is restricted to mock development entries`);
    if (
      dependency === "@better-fetch/fetch" &&
      !/^src\/modules\/(media-api|home-control)\//.test(file)
    )
      errors.push(`${file}: restricted media transport belongs to MediaApi`);
  }
  return errors;
}

function submoduleErrors(
  file: string,
  dependencies: readonly string[],
  files: ReadonlyMap<string, string>,
) {
  const errors: string[] = [];
  for (const dependency of dependencies) {
    const match = /^(src\/modules\/[^/]+\/[^/]+)\/(.+)$/.exec(dependency);
    if (!match?.[1] || !files.has(`${match[1]}/main.ts`)) continue;
    if (!file.startsWith(`${match[1]}/`) && !/^(main|schemas)\.ts$/.test(match[2] ?? ""))
      errors.push(`${file}: private sub-module import ${dependency}`);
  }
  return errors;
}

function mediaLiteralErrors(file: string, text: string) {
  if (
    !file.startsWith("src/") ||
    file.startsWith("src/modules/media-api/") ||
    file.startsWith("src/development/") ||
    /\.(test|browser)\.tsx?$/.test(file)
  )
    return [];
  const errors: string[] = [];
  function visit(node: ts.Node): void {
    if (ts.isStringLiteralLike(node) && /^https?:\/\/api\.themoviedb\.org(?:\/|$)/.test(node.text))
      errors.push(`${file}: restricted media transport owns raw TMDB URLs`);
    if (restrictedFetchReference(file, node))
      errors.push(`${file}: restricted media transport owns raw request references`);
    ts.forEachChild(node, visit);
  }
  visit(ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true));
  return errors;
}

function restrictedFetchReference(file: string, node: ts.Node) {
  if (file.startsWith("src/modules/home-control/")) return false;
  if (ts.isPropertyAccessExpression(node))
    return (
      ["globalThis", "window", "self"].includes(node.expression.getText()) &&
      node.name.text === "fetch"
    );
  if (ts.isElementAccessExpression(node))
    return (
      ["globalThis", "window", "self"].includes(node.expression.getText()) &&
      ts.isStringLiteralLike(node.argumentExpression) &&
      node.argumentExpression.text === "fetch"
    );
  return (
    ts.isIdentifier(node) &&
    node.text === "fetch" &&
    !(ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) &&
    !(ts.isPropertyAssignment(node.parent) && node.parent.name === node)
  );
}

function generatedContract(file: string): boolean {
  return /^src\/modules\/media-api\/generated\/[^/]+\.generated\.ts$/.test(file);
}

const schemaMethods = new Set([
  "object",
  "strictObject",
  "array",
  "string",
  "boolean",
  "int",
  "number",
  "record",
  "enum",
  "literal",
  "union",
  "null",
  "unknown",
  "never",
  "optional",
  "nullable",
  "nullish",
  "default",
  "describe",
  "min",
  "max",
]);

function pureExpression(node: ts.Expression, names: ReadonlySet<string>): boolean {
  if (ts.isIdentifier(node)) return names.has(node.text);
  if (
    ts.isLiteralExpression(node) ||
    node.kind === ts.SyntaxKind.FalseKeyword ||
    node.kind === ts.SyntaxKind.TrueKeyword ||
    node.kind === ts.SyntaxKind.NullKeyword
  )
    return true;
  if (ts.isObjectLiteralExpression(node))
    return node.properties.every((property) =>
      ts.isPropertyAssignment(property)
        ? pureExpression(property.initializer, names)
        : ts.isShorthandPropertyAssignment(property) && names.has(property.name.text),
    );
  if (ts.isArrayLiteralExpression(node))
    return node.elements.every((element) => pureExpression(element, names));
  if (ts.isCallExpression(node))
    return (
      schemaCall(node.expression, names) &&
      node.arguments.every((argument) => pureExpression(argument, names))
    );
  return false;
}

function schemaCall(node: ts.Expression, names: ReadonlySet<string>): boolean {
  if (!ts.isPropertyAccessExpression(node) || !schemaMethods.has(node.name.text)) return false;
  const base = node.expression;
  if (ts.isIdentifier(base)) return base.text === "zod" || base.text === "z";
  return ts.isCallExpression(base) ? pureExpression(base, names) : schemaCall(base, names);
}

function generatedNames(source: ts.SourceFile) {
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations)
        if (ts.isIdentifier(declaration.name)) names.add(declaration.name.text);
    }
    if (ts.isImportDeclaration(statement)) {
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamespaceImport(bindings)) names.add(bindings.name.text);
      if (bindings && ts.isNamedImports(bindings))
        for (const binding of bindings.elements) names.add(binding.name.text);
    }
  }
  return names;
}

function generatedErrors(file: string, text: string, dependencies: readonly string[]) {
  if (!generatedContract(file) && file !== "src/modules/media-api/schemas.ts") return [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const names = generatedNames(source);
  const pure = source.statements.every((statement) => {
    if (ts.isImportDeclaration(statement)) return true;
    return (
      ts.isVariableStatement(statement) &&
      Boolean(statement.declarationList.flags & ts.NodeFlags.Const) &&
      statement.declarationList.declarations.every(
        (declaration) => declaration.initializer && pureExpression(declaration.initializer, names),
      )
    );
  });
  return pure &&
    dependencies.every((dependency) => dependency === "zod" || generatedContract(dependency))
    ? []
    : [`${file}: pure generated contracts cannot execute application or transport code`];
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
    errors.push(...submoduleErrors(file, dependencies, files));
    errors.push(...generatedErrors(file, text, dependencies));
    errors.push(...mediaLiteralErrors(file, text));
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
