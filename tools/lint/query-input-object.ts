import type { TSESTree } from "@typescript-eslint/utils";
import type { Rule } from "eslint";
import { featureQueryOptions, suspenseReadDefault } from "./feature-reads.ts";

type Helper =
  | TSESTree.FunctionDeclaration
  | TSESTree.FunctionExpression
  | TSESTree.ArrowFunctionExpression;

function valid(helper: Helper) {
  const parameter = helper.params[0];
  if (
    helper.type !== "FunctionDeclaration" ||
    helper.params.length !== 1 ||
    parameter?.type !== "Identifier" ||
    parameter.name !== "input" ||
    parameter.optional ||
    parameter.typeAnnotation?.typeAnnotation.type !== "TSTypeReference" ||
    helper.body.type !== "BlockStatement"
  )
    return false;
  return destructuresInput(helper.body.body[0]);
}

function destructuresInput(first: TSESTree.Statement | undefined) {
  if (
    first?.type !== "VariableDeclaration" ||
    first.kind !== "const" ||
    first.declarations.length !== 1
  )
    return false;
  const declaration = first.declarations[0];
  return (
    declaration?.id.type === "ObjectPattern" &&
    declaration.init?.type === "Identifier" &&
    declaration.init.name === "input"
  );
}

const queryInputObject = {
  meta: {
    type: "problem" as const,
    schema: [],
    messages: {
      input:
        "Data-source helpers require one non-optional object parameter named input, destructured first. See docs/adr/0008-generate-schema-first-media-contracts.md.",
    },
  },
  create(context: Rule.RuleContext) {
    if (!/[\\/]query-options[\\/]/.test(context.filename) || /\.test\.tsx?$/.test(context.filename))
      return {};
    const helpers = new Map<string, Helper>();
    const exposed = new Set<string>();
    return {
      FunctionDeclaration(node: TSESTree.FunctionDeclaration) {
        if (!node.id) return;
        helpers.set(node.id.name, node);
        if (node.parent.type === "ExportNamedDeclaration") exposed.add(node.id.name);
      },
      VariableDeclarator(node: TSESTree.VariableDeclarator) {
        if (
          node.id.type !== "Identifier" ||
          !node.init ||
          (node.init.type !== "ArrowFunctionExpression" && node.init.type !== "FunctionExpression")
        )
          return;
        helpers.set(node.id.name, node.init);
        if (node.parent.parent.type === "ExportNamedDeclaration") exposed.add(node.id.name);
      },
      Property(node: TSESTree.Property) {
        if (node.parent.type !== "ObjectExpression") return;
        if (!["ReturnStatement", "VariableDeclarator"].includes(node.parent.parent.type)) return;
        if (node.key.type === "Identifier" && node.key.name === "create") return;
        if (
          node.value.type === "FunctionExpression" ||
          node.value.type === "ArrowFunctionExpression"
        ) {
          context.report({ node: node.value, messageId: "input" });
          return;
        }
        if (node.value.type !== "Identifier") return;
        exposed.add(node.value.name);
      },
      ExportSpecifier(node: TSESTree.ExportSpecifier) {
        if (node.local.type === "Identifier") exposed.add(node.local.name);
      },
      "Program:exit"() {
        for (const name of exposed) {
          const helper = helpers.get(name);
          if (helper && !valid(helper)) context.report({ node: helper, messageId: "input" });
        }
      },
    };
  },
};

export default {
  rules: {
    "query-input-object": queryInputObject,
    "feature-query-options": featureQueryOptions,
    "suspense-read-default": suspenseReadDefault,
  },
};
