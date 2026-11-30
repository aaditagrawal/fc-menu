import { defineRule, eslintCompatPlugin } from "@oxlint/plugins";

const effectHooks = new Set(["useEffect", "useLayoutEffect", "useInsertionEffect"]);

export default eslintCompatPlugin({
  meta: { name: "react-lifecycle" },
  rules: {
    "no-effect-import": defineRule({
      meta: {
        type: "problem",
        messages: { forbidden: "Use an event handler, external store, or DOM ref with cleanup." },
      },
      createOnce(context) {
        return {
          ImportDeclaration(node) {
            if (node.source.value !== "react") return;
            for (const specifier of node.specifiers) {
              if (specifier.type !== "ImportSpecifier") continue;
              const name =
                specifier.imported.type === "Identifier"
                  ? specifier.imported.name
                  : specifier.imported.value;
              if (effectHooks.has(name))
                context.report({ node: specifier, messageId: "forbidden" });
            }
          },
        };
      },
    }),
  },
});
