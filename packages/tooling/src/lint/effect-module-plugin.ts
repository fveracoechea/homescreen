import type { RuleTester } from "oxlint/plugins-dev";

type CreateRule = Extract<Parameters<RuleTester["run"]>[1], { create: unknown }>;
type Visitor = ReturnType<CreateRule["create"]>;
type Program = Parameters<NonNullable<Visitor["Program"]>>[0];
type Expression = Parameters<NonNullable<Visitor["CallExpression"]>>[0]["callee"];
type Statement = Program["body"][number];
type ImportSpecifier = Parameters<
  NonNullable<Visitor["ImportDeclaration"]>
>[0]["specifiers"][number];

const topic = " See the deep-modules skill, topic effect.md.";

function factoryPath(source: "effect" | "effect/Context", specifier: ImportSpecifier) {
  const local = specifier.local.name;
  if (specifier.type === "ImportNamespaceSpecifier") {
    return source === "effect" ? `${local}.Context.Service` : `${local}.Service`;
  }
  if (specifier.type !== "ImportSpecifier" || specifier.importKind === "type") return;
  const { imported } = specifier;
  const name = imported.type === "Identifier" ? imported.name : imported.value;
  if (source === "effect" && name === "Context") return `${local}.Service`;
  if (source === "effect/Context" && name === "Service") return local;
}

function serviceFactories(body: Program["body"]): ReadonlySet<string> {
  const factories = new Set<string>();
  for (const statement of body) {
    if (statement.type !== "ImportDeclaration" || statement.importKind === "type") continue;
    const { value: source } = statement.source;
    if (source !== "effect" && source !== "effect/Context") continue;
    for (const specifier of statement.specifiers) {
      const factory = factoryPath(source, specifier);
      if (factory) factories.add(factory);
    }
  }
  return factories;
}

function memberPath(node: Expression): string | undefined {
  if (node.type === "Identifier") return node.name;
  if (node.type !== "MemberExpression") return undefined;
  const name = node.computed
    ? node.property.type === "Literal" && node.property.value
    : node.property.type === "Identifier" && node.property.name;
  const object = memberPath(node.object);
  if (object && typeof name === "string") return `${object}.${name}`;
}

function callsServiceFactory(node: Expression | null, factories: ReadonlySet<string>): boolean {
  if (node?.type !== "CallExpression") return false;
  const callee = node.callee.type === "CallExpression" ? node.callee.callee : node.callee;
  const factory = memberPath(callee);
  return factory !== undefined && factories.has(factory);
}

function declaredService(statement: Statement, factories: ReadonlySet<string>) {
  const node =
    statement.type === "ExportNamedDeclaration" || statement.type === "ExportDefaultDeclaration"
      ? statement.declaration
      : statement;
  if (node?.type === "ClassDeclaration" && callsServiceFactory(node.superClass, factories)) {
    return node;
  }
}

function exportedLocalNames(body: Program["body"]): ReadonlySet<string> {
  const names = new Set<string>();
  for (const statement of body) {
    const defaultValue =
      statement.type === "ExportDefaultDeclaration"
        ? statement.declaration
        : statement.type === "TSExportAssignment"
          ? statement.expression
          : undefined;
    if (defaultValue?.type === "Identifier") names.add(defaultValue.name);
    if (
      statement.type !== "ExportNamedDeclaration" ||
      statement.source ||
      statement.exportKind === "type"
    ) {
      continue;
    }
    for (const { local, exportKind } of statement.specifiers) {
      if (local.type === "Identifier" && exportKind !== "type") names.add(local.name);
    }
  }
  return names;
}

function alternativeService(node: Expression | Statement, factories: ReadonlySet<string>): boolean {
  if (node.type === "ClassExpression") return callsServiceFactory(node.superClass, factories);
  if (
    node.type === "ParenthesizedExpression" ||
    node.type === "TSAsExpression" ||
    node.type === "TSSatisfiesExpression" ||
    node.type === "TSTypeAssertion" ||
    node.type === "TSNonNullExpression"
  ) {
    return alternativeService(node.expression, factories);
  }
  return node.type === "CallExpression" && callsServiceFactory(node, factories);
}

function exportsAlternativeService(
  statement: Statement,
  factories: ReadonlySet<string>,
  exportedNames: ReadonlySet<string>,
): boolean {
  if (statement.type === "ExportDefaultDeclaration") {
    return alternativeService(statement.declaration, factories);
  }
  if (statement.type === "TSExportAssignment")
    return alternativeService(statement.expression, factories);
  const inlineExport = statement.type === "ExportNamedDeclaration";
  const declaration = inlineExport ? statement.declaration : statement;
  if (declaration?.type !== "VariableDeclaration") return false;
  return declaration.declarations.some(
    ({ id, init }) =>
      id.type === "Identifier" &&
      (inlineExport || exportedNames.has(id.name)) &&
      init !== null &&
      alternativeService(init, factories),
  );
}

function serviceExports(statement: Statement, serviceName: string): number {
  if (statement.type !== "ExportNamedDeclaration" || statement.exportKind === "type") return 0;
  if (
    statement.declaration?.type === "ClassDeclaration" &&
    statement.declaration.id?.name === serviceName
  ) {
    return 1;
  }
  if (statement.source) return 0;
  return statement.specifiers.filter(
    ({ local, exported, exportKind }) =>
      exportKind !== "type" &&
      local.type === "Identifier" &&
      local.name === serviceName &&
      (exported.type === "Identifier" ? exported.name : exported.value) !== "default",
  ).length;
}

function extraRuntimeExport(statement: Statement, serviceName: string): boolean {
  if (statement.type === "ExportDefaultDeclaration" || statement.type === "TSExportAssignment")
    return true;
  if (statement.type === "ExportAllDeclaration") return statement.exportKind !== "type";
  if (statement.type !== "ExportNamedDeclaration" || statement.exportKind === "type") return false;
  if (statement.declaration?.type === "TSInterfaceDeclaration") return false;
  if (statement.declaration?.type === "TSTypeAliasDeclaration") return false;
  if (/^\.\/(?:schemas|errors)(?:\.ts)?$/.test(statement.source?.value ?? "")) return false;
  if (statement.declaration) return serviceExports(statement, serviceName) === 0;
  const runtimeExports = statement.specifiers.filter(({ exportKind }) => exportKind !== "type");
  return runtimeExports.length > serviceExports(statement, serviceName);
}

function companionExport(statement: Statement, serviceName: string): boolean {
  if (statement.type !== "ExportNamedDeclaration" || !serviceName.endsWith("Service")) return false;
  const declaration = statement.declaration;
  if (declaration?.type !== "VariableDeclaration" || declaration.kind !== "const") return false;
  const [item] = declaration.declarations;
  return (
    declaration.declarations.length === 1 &&
    item?.id.type === "Identifier" &&
    item.id.name === serviceName.slice(0, -"Service".length) &&
    item.init?.type === "ObjectExpression"
  );
}

const publicServiceEntry: CreateRule = {
  create(context) {
    const filename = context.physicalFilename.replaceAll("\\", "/");
    if (filename.endsWith(".generated.ts") || /\.(?:test|browser)\.tsx?$/.test(filename)) return {};

    return {
      Program({ body }) {
        const factories = serviceFactories(body);
        if (factories.size === 0) return;
        const services = body.flatMap((statement) => declaredService(statement, factories) ?? []);
        const [service] = services;
        if (!service) {
          const exportedNames = exportedLocalNames(body);
          for (const statement of body) {
            if (!exportsAlternativeService(statement, factories, exportedNames)) continue;
            context.report({
              node: statement,
              message: `Declare and export the service as a named class in main.ts.${topic}`,
            });
          }
          return;
        }

        if (!/\/src\/modules\/[^/]+\/main\.ts$/.test(filename)) {
          context.report({
            node: service,
            message: `Declare the service in its module's main.ts.${topic}`,
          });
          return;
        }
        const serviceName = service.id?.name;
        if (
          !serviceName ||
          services.length !== 1 ||
          body.reduce((count, statement) => count + serviceExports(statement, serviceName), 0) !== 1
        ) {
          context.report({
            node: service,
            message: `Export one named service class from main.ts.${topic}`,
          });
          return;
        }
        for (const statement of body) {
          if (companionExport(statement, serviceName)) continue;
          if (!extraRuntimeExport(statement, serviceName)) continue;
          context.report({
            node: statement,
            message: `Export only the service and named re-exports from ./schemas.ts or ./errors.ts.${topic}`,
          });
        }
      },
    };
  },
};

export default { rules: { "public-service-entry": publicServiceEntry } };
