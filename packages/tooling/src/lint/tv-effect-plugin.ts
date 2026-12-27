import { posix } from "node:path";
import type { RuleTester } from "oxlint/plugins-dev";

type CreateRule = NonNullable<Parameters<RuleTester["run"]>[1]["create"]>;
type Context = Parameters<CreateRule>[0];
type Node = Parameters<Context["sourceCode"]["getScope"]>[0];
type Variable = NonNullable<ReturnType<typeof variableFor>>;
type Visitors = ReturnType<CreateRule>;
type NamedToken = Extract<Node, { type: "Identifier" | "Literal" }>;
type MemberExpression = Extract<Node, { type: "MemberExpression" }>;
type ObjectPattern = Extract<Node, { type: "ObjectPattern" }>;
type Identifier = Extract<Node, { type: "Identifier" }>;
type CallExpression = Extract<Node, { type: "CallExpression" }>;

const pureHelpers = new Set(["Data", "Equal", "Match", "Result"]);
const uiMessage = "Import only Data, Equal, Match, Result, or Effect types in TV UI.";
const runtimeMessage = "Construct the TV managed runtime only in apps/tv/src/runtime.ts.";
const singletonMessage = "Create the TV managed runtime once at module scope.";
const runnerMessage =
  "Run Effects only in the TV runtime entry or an approved queryFn or mutationFn.";
const chromeMessage = "Use APIs available in Chromium 94.";
const matchMessage = "Use exhaustive Match instead of $match.";
const queryOptionFiles = new Set([
  "modules/default-home/query-options/main.ts",
  "modules/tv-settings/query-options/main.ts",
  "modules/launcher/query-options/main.ts",
  "modules/inputs/query-options/main.ts",
  "modules/discovery/query-options/main.ts",
  "modules/movie/query-options/main.ts",
  "modules/tv-show/query-options/main.ts",
  "modules/weather/query-options/main.ts",
]);
const runners = new Set([
  "runCallback",
  "runCallbackWith",
  "runFork",
  "runForkWith",
  "runPromise",
  "runPromiseExit",
  "runPromiseExitWith",
  "runPromiseWith",
  "runSync",
  "runSyncExit",
  "runSyncExitWith",
  "runSyncWith",
]);

function literalString(node: Node | undefined) {
  if (node?.type === "Literal" && typeof node.value === "string") return node.value;
  if (node?.type === "TemplateLiteral" && !node.expressions.length) {
    return node.quasis[0]?.value.cooked ?? undefined;
  }
}

function exportName(node: NamedToken) {
  return node.type === "Identifier" ? node.name : literalString(node);
}

function isEffectSource(source: string) {
  return source === "effect" || source.startsWith("effect/") || source.startsWith("@effect/");
}

function isPureSubpath(source: string) {
  return source.startsWith("effect/") && pureHelpers.has(source.slice("effect/".length));
}

function uiVisitors(context: Context): Visitors {
  function checkSource(node: Node, source: string | undefined) {
    if (source && isEffectSource(source) && !isPureSubpath(source)) {
      context.report({ node, message: uiMessage });
    }
  }

  return {
    ImportDeclaration(node) {
      if (node.importKind === "type") return;
      const source = node.source.value;
      if (!isEffectSource(source) || isPureSubpath(source)) return;
      if (!node.specifiers.length) context.report({ node, message: uiMessage });
      for (const specifier of node.specifiers) {
        if (specifier.type === "ImportSpecifier") {
          const imported = exportName(specifier.imported);
          if (specifier.importKind === "type") continue;
          if (source === "effect" && imported && pureHelpers.has(imported)) continue;
        }
        context.report({ node: specifier, message: uiMessage });
      }
    },
    ExportNamedDeclaration(node) {
      if (!node.source || node.exportKind === "type") return;
      const source = node.source.value;
      if (!isEffectSource(source) || isPureSubpath(source)) return;
      if (!node.specifiers.length) context.report({ node, message: uiMessage });
      for (const specifier of node.specifiers) {
        const local = exportName(specifier.local);
        if (specifier.exportKind === "type") continue;
        if (source === "effect" && local && pureHelpers.has(local)) continue;
        context.report({ node: specifier, message: uiMessage });
      }
    },
    ExportAllDeclaration(node) {
      if (node.exportKind !== "type") checkSource(node, node.source.value);
    },
    ImportExpression(node) {
      checkSource(node, literalString(node.source));
    },
    TSImportEqualsDeclaration(node) {
      if (node.importKind === "type" || node.moduleReference.type !== "TSExternalModuleReference") {
        return;
      }
      checkSource(node, node.moduleReference.expression.value);
    },
    CallExpression(node) {
      checkSource(node, requiredSource(context, node));
    },
  };
}

function memberName(node: MemberExpression) {
  return propertyName(node.property, node.computed);
}

function propertyName(key: Node, computed: boolean) {
  return !computed && key.type === "Identifier" ? key.name : literalString(key);
}

function destructuredKey(pattern: ObjectPattern, local: string) {
  for (const prop of pattern.properties) {
    if (prop.type === "Property" && prop.value.type === "Identifier" && prop.value.name === local) {
      return propertyName(prop.key, prop.computed);
    }
  }
}

function variableFor(context: Context, node: Identifier) {
  let scope: ReturnType<Context["sourceCode"]["getScope"]> | null =
    context.sourceCode.getScope(node);
  for (; scope; scope = scope.upper) {
    const variable = scope.set.get(node.name);
    if (variable) return variable;
  }
}

function requiredSource(context: Context, node: CallExpression) {
  if (node.callee.type === "Identifier" && node.callee.name === "require") {
    if (!variableFor(context, node.callee)?.defs.length) return literalString(node.arguments[0]);
  }
}

function isQueryCallback(node: Node) {
  for (let current = node.parent; current; current = current.parent) {
    if (
      current.type !== "ArrowFunctionExpression" &&
      current.type !== "FunctionExpression" &&
      current.type !== "FunctionDeclaration"
    ) {
      continue;
    }
    const property = current.parent;
    if (property.type !== "Property" || property.parent.type !== "ObjectExpression") return false;
    const key = propertyName(property.key, property.computed);
    return property.value === current && (key === "queryFn" || key === "mutationFn");
  }
  return false;
}

function runtimeVisitors(context: Context, tvPath: string): Visitors {
  const isQueryOptionFile = queryOptionFiles.has(tvPath);

  function sourceName(source: string) {
    if (source.startsWith(".")) {
      const path = posix.join(posix.dirname(tvPath), source);
      if (/^runtime(?:\.ts|\.js)?$/.test(path)) return "tv-runtime-entry";
    }
    return source;
  }

  function importedNamespace(binding: Node) {
    if (binding.type === "TSImportEqualsDeclaration" && binding.importKind !== "type") {
      if (binding.moduleReference.type === "TSExternalModuleReference") {
        return sourceName(binding.moduleReference.expression.value);
      }
    }
    const declaration = binding.parent;
    if (declaration?.type !== "ImportDeclaration" || declaration.importKind === "type") return;
    const source = sourceName(declaration.source.value);
    if (binding.type === "ImportNamespaceSpecifier") return source;
    if (binding.type === "ImportSpecifier" && binding.importKind !== "type") {
      return `${source}/${exportName(binding.imported)}`;
    }
  }

  function identifierNamespace(node: Identifier, seen: Set<Variable>) {
    const variable = variableFor(context, node);
    const binding = variable?.defs[0]?.node;
    if (!variable || !binding) return;
    if (binding.type !== "VariableDeclarator") return importedNamespace(binding);
    if (
      binding.parent.type !== "VariableDeclaration" ||
      binding.parent.kind !== "const" ||
      !binding.init ||
      seen.has(variable)
    ) {
      return;
    }
    seen.add(variable);
    const base = namespace(binding.init, seen);
    if (!base || binding.id.type === "Identifier") return base;
    if (binding.id.type === "ObjectPattern") {
      const key = destructuredKey(binding.id, node.name);
      if (key) return `${base}/${key}`;
    }
  }

  function namespace(node: Node, seen = new Set<Variable>()): string | undefined {
    if (node.type === "Identifier") return identifierNamespace(node, seen);
    if (node.type === "MemberExpression") {
      const base = namespace(node.object, seen);
      const name = memberName(node);
      return base && name ? `${base}/${name}` : undefined;
    }
    if (node.type === "AwaitExpression") return namespace(node.argument, seen);
    if (node.type === "ImportExpression") {
      const source = literalString(node.source);
      return source ? sourceName(source) : undefined;
    }
    if (node.type === "CallExpression") {
      const source = requiredSource(context, node);
      return source ? sourceName(source) : undefined;
    }
  }

  function checkAccess(node: Node, source: string | undefined, name: string | undefined) {
    if (!name) return;
    if (source === "effect/Schema" && name === "URLFromString") {
      context.report({ node, message: chromeMessage });
      return;
    }
    if (tvPath !== "runtime.ts" && source === "effect/ManagedRuntime" && name === "make") {
      context.report({ node, message: runtimeMessage });
      return;
    }
    if (tvPath === "runtime.ts" || tvPath === "testing/effect-test.ts") return;
    if (source !== "effect/Effect" && source !== "tv-runtime-entry/runtime") return;
    if (runners.has(name) && !(isQueryOptionFile && isQueryCallback(node))) {
      context.report({ node, message: runnerMessage });
    }
  }

  let madeRuntime = false;
  return {
    CallExpression(node) {
      const callee = node.callee;
      if (callee.type === "MemberExpression" && memberName(callee) === "$match")
        context.report({ node, message: matchMessage });
      if (tvPath === "runtime.ts" && namespace(callee) === "effect/ManagedRuntime/make") {
        const binding = node.parent;
        const declaration = binding.type === "VariableDeclarator" ? binding.parent : undefined;
        const owner = declaration?.parent;
        if (
          madeRuntime ||
          (owner?.type !== "Program" && owner?.type !== "ExportNamedDeclaration")
        ) {
          context.report({ node, message: singletonMessage });
        }
        madeRuntime = true;
      }
    },
    MemberExpression(node) {
      const name = memberName(node);
      const object = node.object;
      if (
        object.type === "Identifier" &&
        ((object.name === "URL" && name === "canParse") ||
          (object.name === "AbortSignal" && name === "any")) &&
        !variableFor(context, object)?.defs.length
      ) {
        context.report({ node, message: chromeMessage });
      }
      if (name && (name === "make" || name === "URLFromString" || runners.has(name))) {
        checkAccess(node, namespace(node.object), name);
      }
    },
    ImportSpecifier(node) {
      const declaration = node.parent;
      if (declaration.type !== "ImportDeclaration" || declaration.importKind === "type") return;
      if (node.importKind === "type") return;
      const source = sourceName(declaration.source.value);
      const name = exportName(node.imported);
      if (isQueryOptionFile && source === "effect/Effect" && name && runners.has(name)) {
        const variable = variableFor(context, node.local);
        for (const reference of variable?.references ?? []) {
          if (reference.identifier.parent.type !== "TSTypeQuery") {
            checkAccess(reference.identifier, source, name);
          }
        }
        return;
      }
      checkAccess(node, source, name);
    },
    ExportSpecifier(node) {
      const declaration = node.parent;
      if (declaration.type !== "ExportNamedDeclaration" || declaration.exportKind === "type")
        return;
      if (node.exportKind !== "type" && declaration.source) {
        checkAccess(node, sourceName(declaration.source.value), exportName(node.local));
      }
    },
    Property(node) {
      const pattern = node.parent;
      if (pattern.type !== "ObjectPattern" || pattern.parent.type !== "VariableDeclarator") return;
      const name = propertyName(node.key, node.computed);
      if (
        name &&
        (name === "make" || name === "URLFromString" || runners.has(name)) &&
        pattern.parent.init
      ) {
        checkAccess(node, namespace(pattern.parent.init), name);
      }
    },
  };
}

const create: CreateRule = (context) => {
  const tvPath = /(?:^|\/)apps\/tv\/src\/(.+)$/.exec(context.filename.replaceAll("\\", "/"))?.[1];
  if (!tvPath) return {};
  if (!/(?:^|\/)ui\//.test(tvPath) && !tvPath.startsWith("components/")) {
    return runtimeVisitors(context, tvPath);
  }
  const ui = uiVisitors(context);
  const runtime = runtimeVisitors(context, tvPath);
  return {
    ...ui,
    ...runtime,
    CallExpression(node) {
      ui.CallExpression?.(node);
      runtime.CallExpression?.(node);
    },
  };
};

export default {
  rules: {
    boundary: { create },
  },
};
