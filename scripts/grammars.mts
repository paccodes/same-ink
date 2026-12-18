import { bundledLanguagesInfo } from "shiki/langs";

export async function getGrammarFiles(
  languagesInfo = bundledLanguagesInfo,
): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  const index: Record<string, string[]> = {};

  const languages = await Promise.all(
    languagesInfo.map(async (info) => ({
      info,
      grammars: (await info.import()).default,
    })),
  );

  for (const { info, grammars } of languages) {
    const names = [...new Set(grammars.map(({ name }) => name))];

    for (const grammar of grammars) {
      files.set(grammar.name, JSON.stringify(grammar));
    }

    for (const key of [info.id, ...(info.aliases ?? [])]) {
      index[key] = names;
    }
  }

  files.set("index", JSON.stringify(index));

  return files;
}
