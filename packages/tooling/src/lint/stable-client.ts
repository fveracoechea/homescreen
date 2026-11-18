import type { Rule } from "eslint";
import type { Node } from "estree";

export const stableClient: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      unstable:
        "Create the Preact QueryClient at module scope or in a lazy useState initializer. See docs/agents/preact.md#choose-the-state-owner.",
    },
  },
  create(context) {
    const source = context.sourceCode;
    function imported(node: Node, module: string, name: string): boolean {
      if (node.type !== "Identifier") return false;
      let scope: ReturnType<typeof source.getScope> | null = source.getScope(node);
      while (scope) {
        const variable = scope.set.get(node.name);
        if (variable)
          return variable.defs.some(
            (def) =>
              def.type === "ImportBinding" &&
              def.parent.source.value === module &&
              def.node.type === "ImportSpecifier" &&
              def.node.imported.type === "Identifier" &&
              def.node.imported.name === name,
          );
        scope = scope.upper;
      }
      return false;
    }
    return {
      NewExpression(node) {
        if (!imported(node.callee, "@tanstack/preact-query", "QueryClient")) return;
        const ancestors = source.getAncestors(node);
        const functions = ancestors.filter((parent) => /Function/.test(parent.type));
        if (functions.length === 0) return;
        const closest = functions.at(-1);
        const initializer = closest && ancestors.at(ancestors.indexOf(closest) - 1);
        if (
          functions.length === 2 &&
          initializer?.type === "CallExpression" &&
          imported(initializer.callee, "preact/hooks", "useState")
        )
          return;
        context.report({ node, messageId: "unstable" });
      },
    };
  },
};

export const nativeImports: Rule.RuleModule = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      unsupported:
        "Use native named imports; Query read-hook aliases and state/reducer aliases must begin with use. See docs/agents/preact.md#choose-the-state-owner.",
    },
  },
  create(context) {
    return {
      ImportDeclaration(node) {
        if (node.source.value !== "preact/hooks" && node.source.value !== "@tanstack/preact-query")
          return;
        for (const specifier of node.specifiers) {
          if (specifier.type !== "ImportSpecifier") {
            context.report({ node: specifier, messageId: "unsupported" });
            continue;
          }
          if (specifier.imported.type !== "Identifier") continue;
          const name = specifier.imported.name;
          if (name === specifier.local.name || name === "QueryClient") continue;
          if (
            node.source.value === "@tanstack/preact-query" &&
            [
              "useQuery",
              "useInfiniteQuery",
              "useSuspenseQuery",
              "useSuspenseInfiniteQuery",
              "useQueries",
              "useSuspenseQueries",
            ].includes(name) &&
            /^use[A-Z0-9]/.test(specifier.local.name)
          )
            continue;
          if (
            ["useState", "useReducer"].includes(name) &&
            /^use[A-Z0-9]/.test(specifier.local.name)
          )
            continue;
          context.report({ node: specifier, messageId: "unsupported" });
        }
      },
    };
  },
};
