import type { TSESTree } from "@typescript-eslint/utils";
import type { Rule } from "eslint";

type ComponentFunction =
  | TSESTree.FunctionDeclaration
  | TSESTree.FunctionExpression
  | TSESTree.ArrowFunctionExpression;

function componentName(node: ComponentFunction) {
  const parent = node.parent;
  if (parent.type === "VariableDeclarator" && parent.id.type === "Identifier") {
    return parent.id.name;
  }
  if (parent.type === "Property" && parent.key.type === "Identifier") {
    return parent.key.name;
  }
  if (node.type !== "ArrowFunctionExpression" && node.id) return node.id.name;
  return undefined;
}

function hasPropsParameter(node: ComponentFunction) {
  const props = node.params[0];
  return (
    node.params.length === 1 &&
    props?.type === "Identifier" &&
    props.name === "props" &&
    props.typeAnnotation?.typeAnnotation.type === "TSTypeReference"
  );
}

function destructuresProps(node: TSESTree.FunctionDeclaration) {
  const first = node.body.body[0];
  if (first?.type !== "VariableDeclaration" || first.kind !== "const") return false;
  const binding = first.declarations[0];
  return (
    first.declarations.length === 1 &&
    binding?.id.type === "ObjectPattern" &&
    binding.init?.type === "Identifier" &&
    binding.init.name === "props"
  );
}

export const componentProps = {
  meta: {
    type: "suggestion" as const,
    schema: [],
    messages: {
      declaration:
        "Declare Preact components with function Component(props: ComponentProps), not arrows or function expressions. See docs/agents/preact.md#component-style.",
      props:
        "Accept one typed parameter named props and destructure it as the first body statement: function Component(props: ComponentProps) { const { ...otherProps } = props; }. Components without props may omit the parameter. See docs/agents/preact.md#component-style.",
    },
  },
  create(context: Rule.RuleContext) {
    if (!context.filename.endsWith(".tsx")) return {};

    function check(node: ComponentFunction) {
      const name = componentName(node);
      if (!(name && /^[A-Z]/.test(name)) && node.parent.type !== "ExportDefaultDeclaration") return;
      if (node.type !== "FunctionDeclaration" || !node.id) {
        context.report({ node, messageId: "declaration" });
        return;
      }
      if (node.params.length === 0) return;
      if (!hasPropsParameter(node) || !destructuresProps(node)) {
        context.report({ node, messageId: "props" });
      }
    }

    return {
      "FunctionDeclaration, FunctionExpression, ArrowFunctionExpression": check,
    };
  },
};

export const objectInterface = {
  meta: {
    type: "suggestion" as const,
    schema: [],
    messages: {
      interface:
        "Declare object members with an interface, including intersection members: interface Props extends Base { ... }. If a union or conditional base cannot be extended, name the object members with a separate interface and keep the composition alias. See docs/agents/preact.md#component-style.",
    },
  },
  create(context: Rule.RuleContext) {
    return {
      "TSTypeAliasDeclaration > TSIntersectionType > TSTypeLiteral"(node: TSESTree.TSTypeLiteral) {
        context.report({ node, messageId: "interface" });
      },
    };
  },
};

function classKey(node: TSESTree.Node) {
  return (
    ((node.type === "Identifier" || node.type === "JSXIdentifier") &&
      (node.name === "class" || node.name === "className")) ||
    (node.type === "Literal" && (node.value === "class" || node.value === "className"))
  );
}

function isCondition(child: TSESTree.Node, parent: TSESTree.Node) {
  return (
    (parent.type === "ConditionalExpression" && parent.test === child) ||
    (parent.type === "BinaryExpression" && parent.operator !== "+")
  );
}

export const classLength = {
  meta: {
    type: "suggestion" as const,
    schema: [],
    messages: {
      long: "Keep each class string or template line within 80 characters. Move styles to a module-level tailwind-variants tv() recipe; split base/variant/slot classes into arrays of short groups, e.g. tv({ base: ['inline-flex items-center', 'rounded px-4 py-2'] }). Use variants for conditional styles and pass caller classes through recipe({ class: className }). See https://www.tailwind-variants.org/llms.txt and docs/agents/preact.md#component-style.",
    },
  },
  create(context: Rule.RuleContext) {
    const identifiers = new Map<number, TSESTree.Identifier>();
    const strings: (TSESTree.StringLiteral | TSESTree.TemplateLiteral)[] = [];

    function bindingFor(node: TSESTree.Identifier) {
      let scope: ReturnType<typeof context.sourceCode.getScope> | null =
        context.sourceCode.getScope(node);
      while (scope) {
        const binding = scope.set.get(node.name);
        if (binding) return binding;
        scope = scope.upper;
      }
      return undefined;
    }

    function isRecipe(node: TSESTree.CallExpression) {
      if (node.callee.type !== "Identifier") return false;
      return bindingFor(node.callee)?.defs.some(
        (definition) =>
          definition.type === "ImportBinding" &&
          definition.parent.source.value === "tailwind-variants" &&
          definition.node.type === "ImportSpecifier" &&
          definition.node.imported.type === "Identifier" &&
          definition.node.imported.name === "tv",
      );
    }

    function usedAsClass(node: TSESTree.Identifier, seen: Set<TSESTree.Node>): boolean {
      return (
        bindingFor(node)?.references.some((reference) => {
          const offset = reference.identifier.range?.[0];
          const identifier = offset === undefined ? undefined : identifiers.get(offset);
          return identifier !== undefined && reference.isRead() && isClassValue(identifier, seen);
        }) ?? false
      );
    }

    function classBinding(node: TSESTree.Node, seen: Set<TSESTree.Node>) {
      const parent = node.parent;
      return (
        parent?.type === "VariableDeclarator" &&
        parent.init === node &&
        parent.id.type === "Identifier" &&
        usedAsClass(parent.id, seen)
      );
    }

    function isClassValue(node: TSESTree.Node, seen = new Set<TSESTree.Node>()): boolean {
      let child = node;
      let parent = child.parent;
      while (parent) {
        if (seen.has(child)) return false;
        seen.add(child);
        if (isCondition(child, parent)) return false;
        if (classBinding(child, seen)) return true;
        if (parent.type === "JSXAttribute") {
          return parent.name.type === "JSXIdentifier" && classKey(parent.name);
        }
        if (parent.type === "Property" && parent.value === child && classKey(parent.key)) {
          return true;
        }
        if (parent.type === "CallExpression" && isRecipe(parent)) return true;
        if (/Statement|Declaration|Function/.test(parent.type)) return false;
        child = parent;
        parent = parent.parent;
      }
      return false;
    }

    function check(node: TSESTree.StringLiteral | TSESTree.TemplateLiteral) {
      const value =
        node.type === "TemplateLiteral"
          ? context.sourceCode.text.slice(node.range[0] + 1, node.range[1] - 1)
          : node.value;
      if (value.split(/\r?\n/).some((line) => line.trim().length > 80) && isClassValue(node)) {
        context.report({ node, messageId: "long" });
      }
    }

    return {
      Identifier(node: TSESTree.Identifier) {
        identifiers.set(node.range[0], node);
      },
      "Literal[value=/./]": (node: TSESTree.Literal) => {
        if (typeof node.value === "string") strings.push(node);
      },
      TemplateLiteral(node: TSESTree.TemplateLiteral) {
        strings.push(node);
      },
      "Program:exit"() {
        for (const node of strings) check(node);
      },
    };
  },
};
