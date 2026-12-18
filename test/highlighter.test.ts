import { mkdtemp, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { bundledLanguagesInfo } from "shiki/langs";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { getGrammarFiles } from "../scripts/grammars.mts";

let grammarsPath: string;

async function setUp() {
  vi.resetModules();

  const vscode = await import("./vscode");
  const highlighter = await import("../src/highlighter");

  vscode.installExtension(join(__dirname, "fixtures"), [
    { id: "Base", path: "base.json", uiTheme: "vs-dark" },
  ]);

  await highlighter.createHighlighter(grammarsPath);
  await highlighter.loadTheme("Base");

  async function render(...languages: string[]): Promise<string[]> {
    const highlight = () =>
      languages.map((language) =>
        highlighter.getHighlightedCodeBlock("// note", language, "Base"),
      );

    highlight();

    await vi.waitFor(() => {
      expect(vscode.executedCommands).toContain("markdown.preview.refresh");
    });

    return highlight();
  }

  return { vscode, highlighter, render };
}

beforeAll(async () => {
  grammarsPath = await mkdtemp(join(tmpdir(), "same-ink-grammars-"));

  const languageIds = [
    "typescript",
    "python",
    "shellscript",
    "rust",
    "go",
    "java",
    "ruby",
  ];
  const grammarFiles = await getGrammarFiles(
    bundledLanguagesInfo.filter(({ id }) => languageIds.includes(id)),
  );

  await Promise.all(
    [...grammarFiles].map(([name, source]) =>
      writeFile(join(grammarsPath, `${name}.json`), source),
    ),
  );
});

afterAll(async () => {
  await rm(grammarsPath, { recursive: true, force: true });
});

describe("getHighlightedCodeBlock", () => {
  let highlighting: Awaited<ReturnType<typeof setUp>>;

  beforeEach(async () => {
    highlighting = await setUp();
  });

  it("loads a language on demand, then highlights it", async () => {
    expect(
      highlighting.highlighter.getHighlightedCodeBlock("// note", "ts", "Base"),
    ).toBe("");

    const [html] = await highlighting.render("ts");

    expect(html).toContain('style="color:#333333"');
  });

  it("returns the content of <code> only, so the preview keeps its own <pre><code>", async () => {
    const [html] = await highlighting.render("ts");

    expect(html).toMatch(/^<span class="line">/);
    expect(html).not.toContain("<pre");
    expect(html).not.toContain("<code");
  });

  it("accepts aliases, any casing and surrounding spaces", async () => {
    const htmls = await highlighting.render("TS", " py ", "Shell");

    for (const html of htmls) {
      expect(html).toContain('class="line"');
    }
  });

  it("refreshes the preview once for all the languages of a render", async () => {
    await highlighting.render("rust", "go", "java", "ruby");

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(highlighting.vscode.executedCommands).toEqual([
      "markdown.preview.refresh",
    ]);
  });

  it("leaves an unknown language plain, without refreshing", async () => {
    expect(
      highlighting.highlighter.getHighlightedCodeBlock(
        "x",
        "not-a-language",
        "Base",
      ),
    ).toBe("");

    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(highlighting.vscode.executedCommands).toEqual([]);
  });

  it("highlights code without a language as plain text in the theme", () => {
    expect(
      highlighting.highlighter.getHighlightedCodeBlock("x", "", "Base"),
    ).toContain('class="line"');
  });
});

describe("loadTheme", () => {
  it("returns undefined for a theme no extension contributes", async () => {
    const { highlighter } = await setUp();

    expect(await highlighter.loadTheme("Missing")).toBeUndefined();
  });
});
