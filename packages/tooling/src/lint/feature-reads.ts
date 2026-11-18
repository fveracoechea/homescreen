import type { Rule } from "eslint";
import type { Node } from "estree";

const queryModule = "@tanstack/preact-query";
const reads = new Set([
  "useQuery",
  "useInfiniteQuery",
  "useSuspenseQuery",
  "useSuspenseInfiniteQuery",
  "useQueries",
  "useSuspenseQueries",
]);

function featureUi(filename: string) {
  return (
    /[\\/]src[\\/]modules[\\/][^\\/]+[\\/]ui[\\/]/.test(filename) && !/\.test\.tsx?$/.test(filename)
  );
}

function homeControl(filename: string) {
  return /[\\/]src[\\/]modules[\\/]home-control[\\/]ui[\\/]settings\.tsx$/.test(filename);
}

function bindings(source: Rule.RuleContext["sourceCode"]) {
  function definition(node: Node) {
    if (node.type !== "Identifier") return;
    let scope: ReturnType<typeof source.getScope> | null = source.getScope(node);
    while (scope) {
      const variable = scope.set.get(node.name);
      if (variable) return variable.defs[0];
      scope = scope.upper;
    }
  }
  function imported(node: Node): string | undefined {
    const value = definition(node);
    if (
      value?.type !== "ImportBinding" ||
      value.parent.source.value !== queryModule ||
      value.node.type !== "ImportSpecifier"
    )
      return;
    return value.node.imported.type === "Identifier" ? value.node.imported.name : undefined;
  }
  function publicOptions(node: Node, visited = new Set<Node>()): boolean {
    if (visited.has(node)) return false;
    visited.add(node);
    if (node.type === "Identifier") {
      const value = definition(node);
      return (
        value?.type === "Variable" &&
        value.node.type === "VariableDeclarator" &&
        !!value.node.init &&
        publicOptions(value.node.init, visited)
      );
    }
    if (node.type === "CallExpression") return publicOptions(node.callee, visited);
    if (node.type !== "MemberExpression") return false;
    return (
      (node.property.type === "Identifier" && node.property.name === "$") ||
      (node.property.type === "Literal" && node.property.value === "$") ||
      publicOptions(node.object, visited)
    );
  }
  function queryCollection(node: Node, visited = new Set<Node>()): boolean {
    if (visited.has(node)) return false;
    visited.add(node);
    if (node.type === "Identifier") {
      const value = definition(node);
      return (
        value?.type === "Variable" &&
        value.node.type === "VariableDeclarator" &&
        !!value.node.init &&
        queryCollection(value.node.init, visited)
      );
    }
    return (
      node.type === "ArrayExpression" &&
      node.elements.every((element) => !!element && publicOptions(element))
    );
  }
  function publicReads(name: string, node: Node, visited = new Set<Node>()): boolean {
    if (name !== "useQueries" && name !== "useSuspenseQueries") return publicOptions(node);
    if (visited.has(node)) return false;
    visited.add(node);
    if (node.type === "Identifier") {
      const value = definition(node);
      return (
        value?.type === "Variable" &&
        value.node.type === "VariableDeclarator" &&
        !!value.node.init &&
        publicReads(name, value.node.init, visited)
      );
    }
    if (node.type !== "ObjectExpression") return false;
    return node.properties.some(
      (property) =>
        property.type === "Property" &&
        property.key.type === "Identifier" &&
        property.key.name === "queries" &&
        queryCollection(property.value),
    );
  }
  return { imported, publicReads };
}

export const featureQueryOptions: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      options:
        "Feature UI must consume public data-source options. See docs/adr/0008-generate-schema-first-media-contracts.md.",
    },
  },
  create(context) {
    if (!featureUi(context.filename) || homeControl(context.filename)) return {};
    const { imported, publicReads } = bindings(context.sourceCode);
    return {
      ObjectExpression(node) {
        if (
          node.properties.some(
            (property) =>
              property.type === "Property" &&
              property.key.type === "Identifier" &&
              ["queryKey", "queryFn"].includes(property.key.name),
          )
        )
          context.report({ node, messageId: "options" });
      },
      CallExpression(node) {
        const name = imported(node.callee);
        if (name === "queryOptions" || name === "infiniteQueryOptions") {
          context.report({ node, messageId: "options" });
          return;
        }
        if (!name || !reads.has(name)) return;
        const input = node.arguments[0];
        if (!input || !publicReads(name, input)) context.report({ node, messageId: "options" });
      },
    };
  },
};

export const suspenseReadDefault: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      suspense:
        "Remote feature reads use Suspense by default; HomeControl settings retain their authorized status exception. See docs/adr/0004-build-the-desktop-preview-for-fixed-file-loading.md.",
    },
  },
  create(context) {
    if (!featureUi(context.filename) || homeControl(context.filename)) return {};
    const { imported } = bindings(context.sourceCode);
    return {
      CallExpression(node) {
        const name = imported(node.callee);
        if (name === "useQuery" || name === "useInfiniteQuery" || name === "useQueries")
          context.report({ node, messageId: "suspense" });
      },
    };
  },
};
