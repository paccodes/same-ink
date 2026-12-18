import { defineConfig, type Plugin } from "rolldown";

import { getGrammarFiles } from "./scripts/grammars.mts";

// Writes each of shiki's grammars to `grammars/<name>.json`, plus
// `grammars/index.json`, which maps every language id and alias to the
// grammars it needs, in load order. The extension reads them on demand, so
// they don't have to be parsed with the bundle at startup.
function grammarsPlugin(): Plugin {
  let grammarFiles: Promise<Map<string, string>> | undefined;

  return {
    name: "grammars",
    async generateBundle() {
      grammarFiles ??= getGrammarFiles();

      for (const [name, source] of await grammarFiles) {
        this.emitFile({
          type: "asset",
          fileName: `grammars/${name}.json`,
          source,
        });
      }
    },
  };
}

// Bundles the extension and its dependencies into a single file, so the
// package doesn't ship shiki's thousands of files from node_modules.
export default defineConfig({
  input: "src/extension.ts",
  platform: "node",
  external: ["vscode"],
  resolve: {
    // jsonc-parser's `main` is a UMD build whose internal requires can't be
    // bundled; its `module` build is plain ESM.
    mainFields: ["module", "main"],
  },
  plugins: [grammarsPlugin()],
  output: {
    dir: "out",
    format: "cjs",
    codeSplitting: false,
    minify: true,
    sourcemap: true,
  },
});
