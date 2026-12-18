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

// An event whose listeners tests can fire by hand.
class FakeEvent<T> {
  private listeners: ((value: T) => unknown)[] = [];

  readonly event = (listener: (value: T) => unknown) => {
    this.listeners.push(listener);

    return { dispose: () => {} };
  };

  fire(value: T): void {
    for (const listener of this.listeners) {
      void listener(value);
    }
  }

  clear(): void {
    this.listeners = [];
  }
}

export const onDidChangeExtensions = new FakeEvent<void>();
export const onDidChangeActiveColorTheme = new FakeEvent<void>();
export const onDidChangeConfiguration = new FakeEvent<{
  affectsConfiguration: (section: string) => boolean;
}>();

export const extensions = {
  all: [] as FakeExtension[],
  onDidChange: onDidChangeExtensions.event,
};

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

export const window = {
  activeColorTheme: { kind: ColorThemeKind.Dark },
  onDidChangeActiveColorTheme: onDidChangeActiveColorTheme.event,
};

export const settings = new Map<string, unknown>();

export const workspace = {
  getConfiguration: () => ({
    get: <T>(key: string): T | undefined => settings.get(key) as T | undefined,
  }),
  onDidChangeConfiguration: onDidChangeConfiguration.event,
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
  onDidChangeActiveColorTheme.clear();
  onDidChangeConfiguration.clear();
  onDidChangeExtensions.clear();
}
