import type { TSESTree } from "@typescript-eslint/utils";
import type { Rule } from "eslint";

export const lucideIcons = {
  meta: {
    type: "suggestion" as const,
    schema: [],
    messages: {
      suffix:
        "Lucide icon value bindings must end with Icon. Prefer named suffixed exports, e.g. import { HomeIcon, ClockIcon } from 'lucide-preact'. Type-only imports are exempt. See CODING_STANDARDS.md.",
      named:
        "Import Lucide icons as named values ending with Icon, not a default, namespace, dynamic import, or catalog re-export. See CODING_STANDARDS.md.",
    },
  },
  create(context: Rule.RuleContext) {
    return {
      ImportDeclaration(node: TSESTree.ImportDeclaration) {
        if (node.source.value !== "lucide-preact" || node.importKind === "type") return;
        for (const specifier of node.specifiers) {
          if (specifier.type === "ImportSpecifier" && specifier.importKind === "type") continue;
          if (specifier.type !== "ImportSpecifier") {
            context.report({ node: specifier, messageId: "named" });
          } else if (!specifier.local.name.endsWith("Icon")) {
            context.report({ node: specifier.local, messageId: "suffix" });
          }
        }
      },
      ImportExpression(node: TSESTree.ImportExpression) {
        if (node.source.type === "Literal" && node.source.value === "lucide-preact") {
          context.report({ node, messageId: "named" });
        }
      },
      ExportNamedDeclaration(node: TSESTree.ExportNamedDeclaration) {
        if (node.source?.value !== "lucide-preact" || node.exportKind === "type") return;
        for (const specifier of node.specifiers) {
          if (specifier.exportKind === "type") continue;
          const name =
            specifier.exported.type === "Identifier"
              ? specifier.exported.name
              : specifier.exported.value;
          if (!name.endsWith("Icon")) context.report({ node: specifier, messageId: "suffix" });
        }
      },
      ExportAllDeclaration(node: TSESTree.ExportAllDeclaration) {
        if (node.source.value === "lucide-preact" && node.exportKind !== "type") {
          context.report({ node, messageId: "named" });
        }
      },
    };
  },
};
