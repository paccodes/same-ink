import MarkdownIt from "markdown-it";
import { beforeEach, describe, expect, it, vi } from "vitest";

interface Deferred {
  resolve: (theme: string | undefined) => void;
  reject: (error: Error) => void;
}

const themeLoads = new Map<string, Deferred>();

const loadTheme = vi.fn(
  (name: string | undefined) =>
    new Promise<string | undefined>((resolve, reject) => {
      themeLoads.set(name ?? "", { resolve, reject });
    }),
);

async function activate(): Promise<{
  vscode: typeof import("./vscode");
  activation: Promise<{
    extendMarkdownIt(markdown: MarkdownIt): MarkdownIt;
  }>;
}> {
  vi.resetModules();
  vi.doMock("../src/highlighter", () => ({
    createHighlighter: async () => {},
    loadTheme,
    getHighlightedCodeBlock: (
      _code: string,
      _language: string,
      theme: string,
    ) => `shiki:${theme}`,
  }));

  const vscode = await import("./vscode");
  const extension = await import("../src/extension");

  vscode.settings.set("workbench.colorTheme", "A");

  const activation = extension.activate({ subscriptions: [] } as never);

  await vi.waitFor(() => expect(themeLoads.has("A")).toBe(true));

  return { vscode, activation };
}

type Highlight = (code: string, language: string, attributes: string) => string;

function extendMarkdownIt(api: {
  extendMarkdownIt: (markdown: never) => unknown;
}): (code: string) => string {
  const markdown = {
    options: { highlight: (() => "preview-highlighter") as Highlight },
    set(options: { highlight: Highlight }) {
      this.options = options;

      return this;
    },
  };

  api.extendMarkdownIt(markdown as never);

  return (code) => markdown.options.highlight(code, "ts", "");
}

async function switchTheme(
  vscode: typeof import("./vscode"),
  name: string,
): Promise<void> {
  vscode.settings.set("workbench.colorTheme", name);
  vscode.onDidChangeActiveColorTheme.fire();

  await vi.waitFor(() => expect(themeLoads.has(name)).toBe(true));
}

beforeEach(() => {
  themeLoads.clear();
  loadTheme.mockClear();
});

describe("activate", () => {
  it("highlights with the active theme", async () => {
    const { activation } = await activate();

    themeLoads.get("A")!.resolve("A");

    expect(extendMarkdownIt(await activation)("x")).toBe("shiki:A");
  });

  it("falls back to the preview's highlighter when the theme can't load", async () => {
    const { activation } = await activate();

    themeLoads.get("A")!.reject(new Error("unreadable theme file"));

    expect(extendMarkdownIt(await activation)("x")).toBe("preview-highlighter");
  });

  it("discards a theme that finishes loading after a newer switch", async () => {
    const { vscode, activation } = await activate();

    themeLoads.get("A")!.resolve("A");

    const highlight = extendMarkdownIt(await activation);

    await switchTheme(vscode, "B");
    await switchTheme(vscode, "C");

    themeLoads.get("C")!.resolve("C");
    await vi.waitFor(() => expect(highlight("x")).toBe("shiki:C"));

    themeLoads.get("B")!.resolve("B");
    await new Promise((resolve) => setTimeout(resolve, 10));

    expect(highlight("x")).toBe("shiki:C");
  });

  it("retries a missing theme when extensions change", async () => {
    const { vscode, activation } = await activate();

    themeLoads.get("A")!.resolve(undefined);

    const highlight = extendMarkdownIt(await activation);

    expect(highlight("x")).toBe("preview-highlighter");

    themeLoads.delete("A");
    vscode.onDidChangeExtensions.fire();

    await vi.waitFor(() => expect(themeLoads.has("A")).toBe(true));
    themeLoads.get("A")!.resolve("A");

    await vi.waitFor(() => expect(highlight("x")).toBe("shiki:A"));
  });
});
