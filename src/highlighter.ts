import { readFile } from "fs/promises";
import { join } from "path";
import {
  createHighlighterCore,
  hastToHtml,
  type HighlighterCore,
  isSpecialLang,
  type LanguageRegistration,
} from "shiki/core";
import { createOnigurumaEngine } from "shiki/engine/oniguruma";

import { refreshPreview } from "./preview";
import { getThemeContributionAndExtensionPath, getThemeFile } from "./theme";

const requestedLanguages = new Set<string>();
const grammarCache = new Map<string, Promise<LanguageRegistration>>();

let grammarsPath: string;
let grammarIndex: Record<string, string[]>;
let highlighter: HighlighterCore;
let pendingLanguageLoads = 0;
let hasNewLanguages = false;

async function readJson<T>(name: string): Promise<T> {
  return JSON.parse(
    await readFile(join(grammarsPath, `${name}.json`), "utf8"),
  ) as T;
}

function readGrammar(name: string): Promise<LanguageRegistration> {
  let grammar = grammarCache.get(name);

  if (!grammar) {
    grammar = readJson<LanguageRegistration>(name);
    grammarCache.set(name, grammar);
  }

  return grammar;
}

async function requestLanguage(language: string): Promise<void> {
  if (requestedLanguages.has(language)) {
    return;
  }

  requestedLanguages.add(language);

  if (!Object.hasOwn(grammarIndex, language)) {
    return;
  }

  pendingLanguageLoads += 1;

  try {
    const grammars = await Promise.all(grammarIndex[language].map(readGrammar));

    await highlighter.loadLanguage(...grammars);

    hasNewLanguages = true;
  } catch {
    // Leave the language unhighlighted.
  }

  pendingLanguageLoads -= 1;

  if (pendingLanguageLoads === 0 && hasNewLanguages) {
    hasNewLanguages = false;

    refreshPreview();
  }
}

// Grammars are read from `grammarsDirectoryPath`: by default
// the path to the folder the build writes next to the bundle
// (see rolldown.config.mts).
export async function createHighlighter(
  grammarsDirectoryPath = join(__dirname, "grammars"),
): Promise<void> {
  grammarsPath = grammarsDirectoryPath;

  [grammarIndex, highlighter] = await Promise.all([
    readJson<Record<string, string[]>>("index"),
    createHighlighterCore({
      themes: [],
      langs: [],
      engine: createOnigurumaEngine(import("shiki/wasm")),
    }),
  ]);
}

export async function loadTheme(
  name: string | undefined,
): Promise<string | undefined> {
  if (!name || highlighter.getLoadedThemes().includes(name)) {
    return name;
  }

  const themeContributionAndExtensionPath =
    getThemeContributionAndExtensionPath(name);

  if (!themeContributionAndExtensionPath) {
    return undefined;
  }

  const { extensionPath, themeContribution } =
    themeContributionAndExtensionPath;
  const themeFile = getThemeFile(join(extensionPath, themeContribution.path));
  const type =
    themeContribution.uiTheme === "vs" ||
    themeContribution.uiTheme === "hc-light"
      ? "light"
      : "dark";

  await highlighter.loadTheme({
    ...themeFile,
    name,
    type,
  });

  return name;
}

export function getHighlightedCodeBlock(
  code: string,
  language: string,
  theme: string,
): string {
  const lang = language.trim().toLowerCase();

  if (
    !isSpecialLang(lang) &&
    !highlighter.getLoadedLanguages().includes(lang)
  ) {
    void requestLanguage(lang);

    return "";
  }

  try {
    // Returns only the content of `<code>`, not shiki's `<pre>`: markdown-it
    // outputs a highlight starting with `<pre` as is, which drops the
    // `data-line` and `code-line` attributes the preview adds.
    const [preElement] = highlighter.codeToHast(code, {
      lang,
      theme,
    }).children;
    const [codeElement] =
      preElement?.type === "element" ? preElement.children : [];

    return codeElement?.type === "element"
      ? hastToHtml(codeElement.children)
      : "";
  } catch {
    return "";
  }
}
