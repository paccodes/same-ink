// Stand-in for the `vscode` module, which only exists inside VS Code.
// Tests set the state below to describe the editor they run against.

export enum ColorThemeKind {
  Light = 1,
  Dark = 2,
  HighContrast = 3,
  HighContrastLight = 4,
}

export interface FakeExtension {
  extensionPath: string;
  packageJSON: unknown;
}

export const extensions = { all: [] as FakeExtension[] };

// Adds an extension contributing `themes`, as its package.json would.
export function installExtension(
  extensionPath: string,
  themes: { id?: string; label?: string; path: string; uiTheme?: string }[],
): void {
  extensions.all.push({
    extensionPath,
    packageJSON: { contributes: { themes } },
  });
}

export const window = { activeColorTheme: { kind: ColorThemeKind.Dark } };

export const settings = new Map<string, unknown>();

export const workspace = {
  getConfiguration: () => ({
    get: <T>(key: string): T | undefined => settings.get(key) as T | undefined,
  }),
};

export const executedCommands: string[] = [];

export const commands = {
  executeCommand: (command: string): Promise<void> => {
    executedCommands.push(command);

    return Promise.resolve();
  },
};

export function reset(): void {
  extensions.all = [];
  window.activeColorTheme.kind = ColorThemeKind.Dark;
  settings.clear();
  executedCommands.length = 0;
}
