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
  const workspace = /^@homescreen\/(contracts|server|tv|tooling)(?:\/(.*))?$/.exec(specifier);
  if (workspace) {
    const roots: Record<string, string> = {
      contracts: "packages/contracts",
      server: "apps/server",
      tv: "apps/tv",
      tooling: "packages/tooling",
    };
    if (specifier === "@homescreen/server/testing/tls") return "apps/server/src/testing-tls.ts";
    if (specifier === "@homescreen/server/config") return "apps/server/src/modules/config/main.ts";
    if (specifier === "@homescreen/server/rpc") return "apps/server/src/rpc.ts";
    return `${roots[workspace[1] ?? ""]}/src/${workspace[2] ?? "<entry>"}.ts`;
  }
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
  return /^(apps\/(?:tv|server)|packages\/(?:tooling|contracts)|native)\//.exec(file)?.[1];
}

function forbiddenRuntime(from: string, to: string): boolean {
  if (/\.test\.tsx?$/.test(from) && to === "bun:test") return false;
  if (!/\.test\.tsx?$/.test(from) && /\.test\.tsx?$/.test(to)) return true;
  if (!/\.(test|browser)\.tsx?$/.test(from) && /\.browser\.tsx?$/.test(to)) return true;
  const owner = runtime(from);
  const destination = runtime(to);
  if (owner === "packages/tooling") return false;
  if (owner === "apps/tv" && to === "apps/server/src/rpc.ts") return false;
  if (to === "<dynamic-import>") return true;
  if (forbiddenRuntimePackage(owner, to)) return true;
  return Boolean(destination && owner !== destination && destination !== "packages/contracts");
}

function forbiddenRuntimePackage(owner: string | undefined, specifier: string): boolean {
  if (owner === "packages/contracts")
    return specifier !== "zod" && !specifier.startsWith("packages/contracts/");
  if (owner !== "apps/server" && /^hono(?:\/|$)/.test(specifier))
    return !(owner === "apps/tv" && specifier === "hono/client");
  if (owner === "apps/tv")
    return /^(bun(?:$|:)|node:|@t3-oss\/)/.test(specifier) || nodeBuiltins.has(specifier);
  if (owner === "native") return /^(bun|preact|@tanstack\/preact-query)/.test(specifier);
  return false;
}

function primitiveForbidden(file: string): boolean {
  return /^(apps\/tv\/src\/modules\/|apps\/server\/|native\/|packages\/tooling\/src\/|hono(?:\/|$)|@tanstack\/|bun(?:$|:)|node:|webos|@webos)/.test(
    file,
  );
}

function edgeErrors(file: string, dependencies: readonly string[]): string[] {
  const errors: string[] = [];
  for (const dependency of dependencies) {
    if (forbiddenRuntime(file, dependency))
      errors.push(`${file}: runtime boundary to ${dependency}`);
    const module = /^((?:apps\/(?:tv|server)\/src)\/modules\/[^/]+)\/(.+)$/.exec(dependency);
    if (
      module &&
      !file.startsWith(`${module[1]}/`) &&
      !(
        module[1]?.startsWith("apps/server/src/modules/") &&
        /\.test\.tsx?$/.test(file) &&
        dependency.endsWith(".fixture.ts")
      ) &&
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
    (dependency.startsWith("packages/contracts/src/") && dependency.endsWith("/schemas.ts")) ||
    (runtime(file) === runtime(dependency) && dependency.endsWith("/schemas.ts")) ||
    (file === "apps/tv/src/modules/media-api/schemas.ts" && generatedContract(dependency))
  );
}

function mediaEdgeErrors(file: string, dependency: string) {
  const errors: string[] = [];
  if (
    generatedContract(dependency) &&
    !dependency.startsWith("packages/contracts/") &&
    !generatedContract(file) &&
    file !== "apps/tv/src/modules/media-api/schemas.ts"
  )
    errors.push(`${file}: private generated import ${dependency}`);
  if (file.startsWith("apps/tv/src/") && !/\.(test|browser)\.tsx?$/.test(file)) {
    if (
      dependency.startsWith("apps/tv/src/development/") &&
      !file.startsWith("apps/tv/src/development/")
    )
      errors.push(`${file}: mock development entry cannot enter ordinary application code`);
    if (/^msw(?:\/|$)/.test(dependency) && !file.startsWith("apps/tv/src/development/"))
      errors.push(`${file}: MSW is restricted to mock development entries`);
    if (
      dependency === "@better-fetch/fetch" &&
      !/^apps\/tv\/src\/modules\/(media-api|home-control)\//.test(file)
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
    const match = /^((?:apps\/(?:tv|server)\/src)\/modules\/[^/]+\/[^/]+)\/(.+)$/.exec(dependency);
    if (!match?.[1] || !files.has(`${match[1]}/main.ts`)) continue;
    if (!file.startsWith(`${match[1]}/`) && !/^(main|schemas)\.ts$/.test(match[2] ?? ""))
      errors.push(`${file}: private sub-module import ${dependency}`);
  }
  return errors;
}

function mediaLiteralErrors(file: string, text: string) {
  if (
    !file.startsWith("apps/tv/src/") ||
    file.startsWith("apps/tv/src/modules/media-api/") ||
    file.startsWith("apps/tv/src/development/") ||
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
  if (/^apps\/tv\/src\/modules\/(home-control|media-catalog)\//.test(file)) return false;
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
  return (
    file === "packages/contracts/src/media-recommendations/schemas.ts" ||
    /^apps\/tv\/src\/modules\/media-api\/generated\/[^/]+\.generated\.ts$/.test(file)
  );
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
  "discriminatedUnion",
  "null",
  "unknown",
  "never",
  "optional",
  "looseObject",
  "loose",
  "nullable",
  "nullish",
  "default",
  "describe",
  "min",
  "max",
  "url",
  "regex",
  "positive",
  "nonnegative",
  "extend",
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
  if (!ts.isPropertyAccessExpression(node)) return false;
  const base = node.expression;
  if (node.name.text === "date" && ts.isPropertyAccessExpression(base))
    return (
      base.name.text === "iso" &&
      ts.isIdentifier(base.expression) &&
      names.has(`zod:${base.expression.text}`)
    );
  if (!schemaMethods.has(node.name.text)) return false;
  if (ts.isIdentifier(base))
    return (
      names.has(`zod:${base.text}`) ||
      (names.has(`schema:${base.text}`) &&
        ["optional", "loose", "nullable", "default", "extend"].includes(node.name.text))
    );
  return ts.isCallExpression(base) && pureExpression(base, names);
}

function declarationBindings(name: ts.BindingName): string[] {
  if (ts.isIdentifier(name)) return [name.text];
  return name.elements.flatMap((element) =>
    ts.isBindingElement(element) ? declarationBindings(element.name) : [],
  );
}

function generatedBindings(source: ts.SourceFile) {
  const bindings = new Map<string, number>();
  for (const statement of source.statements) {
    let names: string[] = [];
    if (ts.isVariableStatement(statement))
      names = statement.declarationList.declarations.flatMap((declaration) =>
        declarationBindings(declaration.name),
      );
    if (ts.isImportDeclaration(statement)) {
      const clause = statement.importClause;
      const imported = clause?.namedBindings;
      if (clause?.name) names.push(clause.name.text);
      if (imported && ts.isNamespaceImport(imported)) names.push(imported.name.text);
      if (imported && ts.isNamedImports(imported))
        names.push(...imported.elements.map((element) => element.name.text));
    }
    for (const name of names) bindings.set(name, (bindings.get(name) ?? 0) + 1);
  }
  return bindings;
}

function zodRoots(source: ts.SourceFile, bindings: ReadonlyMap<string, number>) {
  const roots: string[] = [];
  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.moduleSpecifier.text !== "zod"
    )
      continue;
    const clause = statement.importClause;
    if (!clause || clause.isTypeOnly) continue;
    const imported = clause.namedBindings;
    if (imported && ts.isNamespaceImport(imported)) roots.push(imported.name.text);
    if (imported && ts.isNamedImports(imported))
      roots.push(
        ...imported.elements
          .filter(
            (element) => !element.isTypeOnly && (element.propertyName ?? element.name).text === "z",
          )
          .map((element) => element.name.text),
      );
  }
  return roots.filter((name) => bindings.get(name) === 1);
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
  const bindings = generatedBindings(source);
  for (const root of zodRoots(source, bindings)) names.add(`zod:${root}`);
  return names;
}

function localSchemaNames(source: ts.SourceFile, names: Set<string>) {
  const bindings = generatedBindings(source);
  for (const statement of source.statements) {
    if (
      !ts.isVariableStatement(statement) ||
      !(statement.declarationList.flags & ts.NodeFlags.Const)
    )
      continue;
    for (const declaration of statement.declarationList.declarations) {
      if (
        ts.isIdentifier(declaration.name) &&
        bindings.get(declaration.name.text) === 1 &&
        declaration.initializer &&
        ts.isCallExpression(declaration.initializer) &&
        pureExpression(declaration.initializer, names)
      )
        names.add(`schema:${declaration.name.text}`);
    }
  }
}

function exportedSchemas(contract: ts.SourceFile) {
  const names = new Set<string>();
  for (const declaration of contract.statements) {
    if (
      !ts.isVariableStatement(declaration) ||
      !declaration.modifiers?.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)
    )
      continue;
    for (const variable of declaration.declarationList.declarations)
      if (
        ts.isIdentifier(variable.name) &&
        variable.initializer &&
        ts.isCallExpression(variable.initializer)
      )
        names.add(variable.name.text);
  }
  return names;
}

function verifiedSchemaImports(
  file: string,
  source: ts.SourceFile,
  files: ReadonlyMap<string, string>,
) {
  const names = new Set<string>();
  for (const statement of source.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier))
      continue;
    const dependency = target(file, statement.moduleSpecifier.text, files);
    const text = files.get(dependency);
    const bindings = statement.importClause?.namedBindings;
    if (!generatedContract(dependency) || !text || !bindings || !ts.isNamedImports(bindings))
      continue;
    if (!imports(dependency, text).every((value) => value === "zod")) continue;
    if (generatedErrors(dependency, text, ["zod"]).length) continue;
    const contract = ts.createSourceFile(dependency, text, ts.ScriptTarget.Latest, true);
    const schemas = exportedSchemas(contract);
    for (const binding of bindings.elements)
      if (schemas.has((binding.propertyName ?? binding.name).text))
        names.add(`schema:${binding.name.text}`);
  }
  return names;
}

function generatedErrors(
  file: string,
  text: string,
  dependencies: readonly string[],
  schemaNames: ReadonlySet<string> = new Set(),
) {
  const shared = file.startsWith("packages/contracts/src/") && !/\.test\.tsx?$/.test(file);
  if (!shared && !generatedContract(file) && file !== "apps/tv/src/modules/media-api/schemas.ts")
    return [];
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const names = generatedNames(source);
  const bindings = generatedBindings(source);
  for (const name of schemaNames)
    if (bindings.get(name.slice("schema:".length)) === 1) names.add(name);
  localSchemaNames(source, names);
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
    dependencies.every(
      (dependency) =>
        dependency === "zod" ||
        generatedContract(dependency) ||
        (shared && dependency.startsWith("packages/contracts/src/")),
    )
    ? []
    : [`${file}: pure generated contracts cannot execute application or transport code`];
}

function publicEntryErrors(file: string, text: string): string[] {
  const match = /^apps\/(?:tv|server)\/src\/modules\/([^/]+)\/main\.ts$/.exec(file);
  if (!match?.[1]) return [];
  const expected = match[1]
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("");
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
  const values = source.statements.flatMap(publicExports);
  const errors =
    values.length === 1 && values[0] === expected
      ? []
      : [`${file}: export only the ${expected} interface object and necessary types`];
  if (file.startsWith("apps/server/")) errors.push(...publicBehaviorErrors(file, source, expected));
  return errors;
}

type Operation =
  | ts.FunctionDeclaration
  | ts.FunctionExpression
  | ts.ArrowFunction
  | ts.MethodDeclaration;

function expressionValue(node: ts.Expression): ts.Expression {
  if (
    ts.isParenthesizedExpression(node) ||
    ts.isSatisfiesExpression(node) ||
    ts.isAsExpression(node)
  )
    return expressionValue(node.expression);
  return node;
}

function operationValue(node: ts.Node): node is Operation {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node)
  );
}

function localOperations(root: ts.Node) {
  const operations = new Map<string, Operation>();
  function visit(node: ts.Node): void {
    if (ts.isFunctionDeclaration(node) && node.name) operations.set(node.name.text, node);
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer) {
      const value = expressionValue(node.initializer);
      if (operationValue(value)) operations.set(node.name.text, value);
    }
    if (!ts.isFunctionLike(node)) ts.forEachChild(node, visit);
  }
  ts.forEachChild(root, visit);
  return operations;
}

function behaviorExpression(
  node: ts.Expression,
  functions: ReadonlyMap<string, Operation>,
): boolean {
  const value = expressionValue(node);
  if (operationValue(value)) return true;
  if (ts.isIdentifier(value)) return functions.has(value.text);
  if (!ts.isObjectLiteralExpression(value)) return false;
  return value.properties.some((property) => {
    if (property.name && ts.isComputedPropertyName(property.name)) return false;
    if (ts.isMethodDeclaration(property)) return true;
    if (ts.isShorthandPropertyAssignment(property)) return functions.has(property.name.text);
    if (!ts.isPropertyAssignment(property)) return false;
    const member = expressionValue(property.initializer);
    return operationValue(member) || (ts.isIdentifier(member) && functions.has(member.text));
  });
}

function returnsBehavior(operation: Operation, outer: ReadonlyMap<string, Operation>): boolean {
  const body = operation.body;
  if (!body) return false;
  const functions = new Map([...outer, ...localOperations(body)]);
  if (!ts.isBlock(body)) return behaviorExpression(body, functions);
  let found = false;
  function visit(node: ts.Node): void {
    if (ts.isFunctionLike(node)) return;
    if (ts.isReturnStatement(node) && node.expression)
      found ||= behaviorExpression(node.expression, functions);
    ts.forEachChild(node, visit);
  }
  visit(body);
  return found;
}

const behaviorAdapters = new Set([
  "apps/server/src/modules/http/main.ts:createTransport",
  "apps/server/src/modules/home-status/main.ts:client",
  "apps/server/src/modules/access/main.ts:listen",
]);

function memberOperation(
  property: ts.ObjectLiteralElementLike,
  functions: ReadonlyMap<string, Operation>,
) {
  const value = ts.isPropertyAssignment(property)
    ? expressionValue(property.initializer)
    : ts.isShorthandPropertyAssignment(property)
      ? functions.get(property.name.text)
      : property;
  const operation = value && ts.isIdentifier(value) ? functions.get(value.text) : value;
  return operation && operationValue(operation) ? operation : undefined;
}

function objectBehaviorErrors(
  file: string,
  name: string,
  object: ts.ObjectLiteralExpression,
  functions: ReadonlyMap<string, Operation>,
) {
  const errors: string[] = [];
  for (const property of object.properties) {
    if (!property.name || ts.isComputedPropertyName(property.name)) continue;
    const member = property.name.getText().replace(/^["']|["']$/g, "");
    if (behaviorAdapters.has(`${file}:${member}`)) continue;
    const operation = memberOperation(property, functions);
    if (operation && returnsBehavior(operation, functions))
      errors.push(
        `${file}: ${name}.${member} returns behavior; expose an operation over runtime data instead`,
      );
  }
  return errors;
}

function publicBehaviorErrors(file: string, source: ts.SourceFile, name: string): string[] {
  const functions = localOperations(source);
  const errors: string[] = [];
  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement) || !publicExports(statement).includes(name)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (!declaration.initializer) continue;
      const object = expressionValue(declaration.initializer);
      if (!ts.isObjectLiteralExpression(object)) continue;
      errors.push(...objectBehaviorErrors(file, name, object, functions));
    }
  }
  return errors;
}

function typeOnlyDeclaration(statement: ts.ImportDeclaration | ts.ExportDeclaration) {
  if (ts.isExportDeclaration(statement)) {
    if (statement.isTypeOnly) return true;
    const clause = statement.exportClause;
    return (
      clause &&
      ts.isNamedExports(clause) &&
      clause.elements.length > 0 &&
      clause.elements.every((element) => element.isTypeOnly)
    );
  }
  const clause = statement.importClause;
  if (!clause) return false;
  if (clause.isTypeOnly) return true;
  const bindings = clause.namedBindings;
  return (
    !clause.name &&
    bindings &&
    ts.isNamedImports(bindings) &&
    bindings.elements.length > 0 &&
    bindings.elements.every((element) => element.isTypeOnly)
  );
}

function invalidRpcDeclaration(
  file: string,
  statement: ts.Statement,
  files: ReadonlyMap<string, string>,
) {
  if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) return false;
  const specifier = statement.moduleSpecifier;
  if (!specifier || !ts.isStringLiteral(specifier)) return false;
  if (target(file, specifier.text, files) !== "apps/server/src/rpc.ts") return false;
  return specifier.text !== "@homescreen/server/rpc" || !typeOnlyDeclaration(statement);
}

function rpcImportErrors(file: string, source: ts.SourceFile, files: ReadonlyMap<string, string>) {
  if (!file.startsWith("apps/tv/")) return [];
  const errors: string[] = [];
  for (const statement of source.statements)
    if (invalidRpcDeclaration(file, statement, files))
      errors.push(`${file}: runtime boundary: use the public type-only RPC contract`);
  function visit(node: ts.Node): void {
    if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        node.expression.getText() === "require")
    ) {
      const specifier = node.arguments[0];
      if (
        specifier &&
        ts.isStringLiteral(specifier) &&
        target(file, specifier.text, files) === "apps/server/src/rpc.ts"
      )
        errors.push(`${file}: runtime boundary: RPC contracts have no runtime export`);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return errors;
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

type RegistrationSource = "tmdb" | "other";

function registrationSource(dependency: string): RegistrationSource | undefined {
  if (
    dependency === "packages/contracts/src/media-catalog/generated/schemas.ts" ||
    dependency === "packages/contracts/src/media-recommendations/schemas.ts" ||
    dependency === "apps/server/src/modules/media-catalog/schemas.ts"
  )
    return "tmdb";
  if (dependency.endsWith("/schemas.ts")) return "other";
  return undefined;
}

function registrationBindings(
  bindings: ts.NamedImportBindings,
  dependency: string,
  origins: Map<string, RegistrationSource>,
  constructors: Map<string, string>,
) {
  const origin = registrationSource(dependency);
  if (ts.isNamedImports(bindings))
    for (const binding of bindings.elements) {
      if (binding.isTypeOnly) continue;
      if (origin) origins.set(binding.name.text, origin);
      if (dependency === "@better-fetch/fetch")
        constructors.set(binding.name.text, (binding.propertyName ?? binding.name).text);
      if (
        dependency === "apps/server/src/modules/http/main.ts" &&
        (binding.propertyName ?? binding.name).text === "Http"
      )
        constructors.set(`${binding.name.text}.createTransport`, "createTransport");
    }
  if (ts.isNamespaceImport(bindings)) {
    if (origin) origins.set(bindings.name.text, origin);
    if (dependency === "@better-fetch/fetch")
      for (const member of ["createFetch", "createSchema"])
        constructors.set(`${bindings.name.text}.${member}`, member);
  }
}

function serverRegistrations(
  file: string,
  source: ts.SourceFile,
  files: ReadonlyMap<string, string>,
) {
  const origins = new Map<string, RegistrationSource>();
  const scopes = new Map<ts.Node, Map<string, ts.Expression>>();
  const constructors = new Map<string, string>();
  function index(node: ts.Node): void {
    if (ts.isSourceFile(node) || ts.isBlock(node)) {
      const initializers = new Map<string, ts.Expression>();
      for (const statement of node.statements)
        if (ts.isVariableStatement(statement))
          for (const declaration of statement.declarationList.declarations)
            if (ts.isIdentifier(declaration.name) && declaration.initializer)
              initializers.set(declaration.name.text, declaration.initializer);
      scopes.set(node, initializers);
    }
    ts.forEachChild(node, index);
  }
  index(source);
  function initializerFor(node: ts.Identifier) {
    let parent: ts.Node | undefined = node.parent;
    while (parent) {
      const initializer = scopes.get(parent)?.get(node.text);
      if (initializer) return initializer;
      parent = parent.parent;
    }
    return undefined;
  }
  for (const statement of source.statements) {
    if (
      !ts.isImportDeclaration(statement) ||
      !ts.isStringLiteral(statement.moduleSpecifier) ||
      statement.importClause?.isTypeOnly
    )
      continue;
    const dependency = target(file, statement.moduleSpecifier.text, files);
    const bindings = statement.importClause?.namedBindings;
    if (!bindings) continue;
    registrationBindings(bindings, dependency, origins, constructors);
  }
  function sources(node: ts.Node, seen = new Set<ts.Expression>()): Set<RegistrationSource> {
    const found = new Set<RegistrationSource>();
    function visit(current: ts.Node): void {
      if (ts.isStringLiteralLike(current)) {
        if (
          /^https?:\/\/api\.themoviedb\.org(?:\/|$)/.test(current.text) ||
          /^@(get|post)\/[34]\//.test(current.text)
        )
          found.add("tmdb");
        if (
          /^@(get|post)\/(status|health|actions|recommendations|media|api)(?:\/|$)/.test(
            current.text,
          )
        )
          found.add("other");
      }
      if (ts.isIdentifier(current)) {
        const initializer = initializerFor(current);
        const origin = !initializer && origins.get(current.text);
        if (origin) found.add(origin);
        if (initializer && !seen.has(initializer)) {
          seen.add(initializer);
          for (const value of sources(initializer, seen)) found.add(value);
        }
      }
      ts.forEachChild(current, visit);
    }
    visit(node);
    return found;
  }
  return { constructors, sources };
}

function serverOwnershipErrors(
  file: string,
  source: ts.SourceFile,
  files: ReadonlyMap<string, string>,
) {
  if (!file.startsWith("apps/server/src/") || /\.test\.tsx?$/.test(file)) return [];
  const { constructors, sources } = serverRegistrations(file, source, files);
  const errors: string[] = [];
  function mixed(node: ts.Node) {
    const origins = sources(node);
    return origins.has("tmdb") && origins.has("other");
  }
  function visit(node: ts.Node): void {
    if (ts.isObjectLiteralExpression(node) && node.properties.some(ts.isSpreadAssignment)) {
      if (mixed(node))
        errors.push(
          `${file}: mixed-source TMDB registry; keep upstream and owned contracts separate`,
        );
    }
    if (ts.isCallExpression(node)) {
      const constructor = constructors.get(node.expression.getText());
      const argument = node.arguments[0];
      const origins = argument && sources(argument);
      if (constructor === "createSchema" && argument && mixed(argument))
        errors.push(
          `${file}: mixed-source TMDB registry; keep upstream and owned contracts separate`,
        );
      if (
        (constructor === "createFetch" || constructor === "createTransport") &&
        origins?.has("tmdb") &&
        file !== "apps/server/src/modules/tmdb/main.ts"
      )
        errors.push(`${file}: TMDB execution belongs to Tmdb`);
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return errors;
}

function check(files: ReadonlyMap<string, string>): string[] {
  const errors: string[] = [];
  const graph = new Map<string, string[]>();
  for (const [file, text] of files) {
    const dependencies = imports(file, text).map((specifier) => target(file, specifier, files));
    graph.set(file, dependencies);
    errors.push(...edgeErrors(file, dependencies));
    errors.push(...submoduleErrors(file, dependencies, files));
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    errors.push(...serverOwnershipErrors(file, source, files));
    errors.push(...rpcImportErrors(file, source, files));
    errors.push(
      ...generatedErrors(file, text, dependencies, verifiedSchemaImports(file, source, files)),
    );
    errors.push(...mediaLiteralErrors(file, text));
    errors.push(...publicEntryErrors(file, text));
  }
  for (const file of files.keys()) {
    if (!file.startsWith("apps/tv/src/components/") || /\.test\.tsx?$/.test(file)) continue;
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
  for (const pattern of [
    "apps/*/src/**/*.{ts,tsx}",
    "packages/*/src/**/*.{ts,tsx}",
    "native/**/*.{ts,tsx}",
  ]) {
    for await (const file of new Bun.Glob(pattern).scan()) {
      if (
        file.includes("/fixtures/") &&
        (!/^packages\/tooling\/src\/testing\/fixtures\/[^/]+\.tsx?$/.test(file) ||
          /\.data\.tsx?$/.test(file))
      )
        continue;
      files.set(file, await Bun.file(file).text());
    }
  }
  const errors = check(files);
  if (errors.length) {
    console.error(`${errors.join("\n")}\nSee CODING_STANDARDS.md#module-and-runtime-boundaries.`);
    process.exit(1);
  }
}
