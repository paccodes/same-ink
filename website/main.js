const demo = window.SAME_INK_DEMO;
const defaultTheme = "kanagawa-wave";

const editor = document.getElementById("editor");
const previewCode = document.getElementById("preview-code");
const themeSelect = document.getElementById("theme-select");
const sameInkToggle = document.getElementById("same-ink-toggle");
const demoSection = document.querySelector(".demo-section");
const windowTitle = document.getElementById("win-title");
const readoutSource = document.getElementById("readout-source");
const readoutState = document.getElementById("readout-state");
const copyButton = document.getElementById("copy-install");
const copyHint = document.getElementById("copy-hint");

const installCode = copyButton.querySelector("code");

function createTokens(segments) {
  return segments.map((segment) => {
    const span = document.createElement("span");

    span.className = "token";
    span.textContent = segment;

    return span;
  });
}

function paint(spans, palette, styleIndices) {
  spans.forEach((span, index) => {
    span.style.cssText = palette[demo.alphabet.indexOf(styleIndices[index])];
  });
}

function renderDemo() {
  const editorSpans = [];
  const previewSpans = [];

  demo.source.forEach((segments, index) => {
    const line = document.createElement("div");
    const number = document.createElement("span");
    const content = document.createElement("span");
    const tokens = createTokens(segments);

    line.className = "ln";
    number.textContent = String(index + 1);
    content.append(...tokens);
    content.textContent ||= " ";
    line.append(number, content);
    editor.append(line);
    editorSpans.push(...tokens);
  });

  demo.code.forEach((segments, index) => {
    const tokens = createTokens(segments);

    if (index > 0) {
      previewCode.append("\n");
    }

    previewCode.append(...tokens);
    previewSpans.push(...tokens);
  });

  return { editorSpans, previewSpans };
}

function renderThemeOptions() {
  for (const [kind, label] of [
    ["dark", "Dark themes"],
    ["light", "Light themes"],
  ]) {
    const optgroup = document.createElement("optgroup");

    optgroup.label = label;

    for (const [id, theme] of Object.entries(demo.themes)) {
      if (theme.kind === kind) {
        optgroup.append(new Option(theme.name, id));
      }
    }

    themeSelect.append(optgroup);
  }

  themeSelect.value = defaultTheme;
}

const { editorSpans, previewSpans } = renderDemo();

function getTheme() {
  return demo.themes[themeSelect.value];
}

function applyEditorTheme() {
  const theme = getTheme();

  for (const [name, value] of Object.entries(theme.vars)) {
    demoSection.style.setProperty(`--e-${name}`, value);
  }

  demoSection.style.setProperty("--e-accent", theme.accent);
  paint(editorSpans, theme.palette, theme.source);
  windowTitle.textContent = `notes.md · ${theme.name}`;
}

function applyPreview() {
  const theme = getTheme();

  if (sameInkToggle.checked) {
    paint(previewSpans, theme.palette, theme.code);
    readoutSource.textContent = theme.name;
    readoutState.textContent = "Matches the editor";
  } else {
    const builtin = demo.builtin[theme.kind];

    paint(previewSpans, builtin.palette, builtin.code);
    readoutSource.textContent = `VS Code's built-in ${theme.kind} palette`;
    readoutState.textContent = "Doesn't match the editor";
  }

  readoutState.classList.toggle("state-off", !sameInkToggle.checked);
}

function showCopyHint(message) {
  copyHint.textContent = message;

  setTimeout(() => {
    copyHint.textContent = "Copy";
  }, 2000);
}

function selectInstallCommand() {
  const range = document.createRange();
  const selection = window.getSelection();

  range.selectNodeContents(installCode);
  selection.removeAllRanges();
  selection.addRange(range);

  showCopyHint("Selected");
}

async function copyInstallCommand() {
  try {
    await navigator.clipboard.writeText(installCode.textContent);
  } catch {
    selectInstallCommand();

    return;
  }

  showCopyHint("Copied");
}

function enableScrollReveal() {
  if (
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !("IntersectionObserver" in window)
  ) {
    return;
  }

  const groups = [
    { selector: ".section-head" },
    { selector: ".langs" },
    { selector: ".closing h2" },
    { selector: ".closing .cta", delay: 2 },
    { selector: ".features > *", stagger: true },
    { selector: ".steps > li", stagger: true },
    { selector: ".limits > li", stagger: true },
  ];

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );

  for (const { selector, stagger, delay } of groups) {
    document.querySelectorAll(selector).forEach((element, index) => {
      element.setAttribute("data-reveal", "");

      const i = stagger ? index % 6 : delay;

      if (i) {
        element.style.setProperty("--i", i);
      }

      observer.observe(element);
    });
  }

  document.documentElement.classList.add("reveal-on");
}

renderThemeOptions();
applyEditorTheme();
applyPreview();
enableScrollReveal();

themeSelect.addEventListener("change", () => {
  applyEditorTheme();
  applyPreview();
});
sameInkToggle.addEventListener("change", applyPreview);
copyButton.addEventListener("click", () => {
  void copyInstallCommand();
});
