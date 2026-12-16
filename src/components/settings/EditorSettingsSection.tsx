import { useState, useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes } from "react";
import { invoke } from "../../lib/desktop";
import { useTheme, defaultThemeColors, fontCss } from "../../context/ThemeContext";
import { Button, IconButton, Input, Select } from "../ui";
import { ColorPicker } from "../ui/ColorPicker";
import type {
  FontFamily,
  EditorWidth,
  ThemeColorKey,
  StartupBehavior,
  PictureInsert,
} from "../../types/note";
import { ChevronRightIcon, MinusIcon, PlusIcon } from "../icons";
import { cn } from "../../lib/utils";

// Human-readable labels for theme color keys, grouped logically
const colorLabels: { key: ThemeColorKey; label: string; group: string }[] = [
  // Surfaces
  { key: "bg", label: "Background", group: "Surfaces" },
  { key: "bg-secondary", label: "Secondary background", group: "Surfaces" },
  { key: "bg-muted", label: "Hover & Subtle Fill", group: "Surfaces" },
  { key: "bg-emphasis", label: "Strong Fill", group: "Surfaces" },
  // Document text colors are editor-only preferences, not Markdown styles.
  { key: "text", label: "Normal paragraph text", group: "Text" },
  { key: "heading-1", label: "Heading 1", group: "Text" },
  { key: "heading-2", label: "Heading 2", group: "Text" },
  { key: "heading-3", label: "Heading 3", group: "Text" },
  { key: "heading-4", label: "Heading 4", group: "Text" },
  { key: "bold", label: "Bold", group: "Text" },
  { key: "italic", label: "Italic", group: "Text" },
  // Interface controls
  { key: "text-muted", label: "Secondary text", group: "UI" },
  { key: "accent", label: "Primary & Buttons", group: "UI" },
  { key: "border", label: "Borders", group: "UI" },
  { key: "selection", label: "Selection Highlight", group: "UI" },
];

// Page width options
const editorWidthOptions: { value: EditorWidth; label: string }[] = [
  { value: "full", label: "Full" },
  { value: "custom", label: "Custom" },
];

// Font family options
const fontFamilyOptions: { value: FontFamily; label: string }[] = [
  { value: "system-sans", label: "Sans" },
  { value: "serif", label: "Serif" },
  { value: "monospace", label: "Mono" },
];

// Bold weight options (medium excluded for monospace)
const boldWeightOptions = [
  { value: 500, label: "Medium", excludeForMonospace: true },
  { value: 600, label: "Semibold", excludeForMonospace: false },
  { value: 700, label: "Bold", excludeForMonospace: false },
  { value: 800, label: "Extra Bold", excludeForMonospace: false },
];

// On/off switch styled like the other controls
function Switch({ id, checked, onChange, ...props }: { id: string; checked: boolean; onChange: (value: boolean) => void } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'id'>) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border border-border transition-colors",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1",
        checked ? "bg-accent" : "bg-bg-emphasis",
      )}
      {...props}
    >
      <span className={cn("inline-block h-4.5 w-4.5 rounded-full bg-bg shadow transition-transform", checked ? "translate-x-5.5" : "translate-x-0.5")} />
    </button>
  );
}

// A number box that keeps what is typed. Changing the value on every
// keystroke and forcing it into range made typing impossible: the "1" of "18"
// became 12, then "128" became 24. Here a number in range takes effect at once
// (18 applies as soon as the 8 is typed), and anything else waits for Enter or
// for leaving the box, where it is moved into range (or, if it is not a
// number, the current value comes back). The Up and Down keys still step it.
function NumberBox({ value, min, max, wholeNumbers = false, onCommit, ...props }: {
  value: number;
  min: number;
  max: number;
  wholeNumbers?: boolean;
  onCommit: (value: number) => void;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "min" | "max" | "type">) {
  const [draft, setDraft] = useState(() => String(value));
  // True between the first keystroke and Enter or leaving the box.
  const editingRef = useRef(false);
  // Show changes made elsewhere (Reset to defaults, Load Theme, another
  // window, the page-edge handles) unless the box is being typed in.
  useEffect(() => {
    if (!editingRef.current) setDraft(String(value));
  }, [value]);
  const commit = () => {
    if (!editingRef.current) {
      setDraft(String(value));
      return;
    }
    editingRef.current = false;
    const parsed = parseFloat(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    let next = Math.min(Math.max(parsed, min), max);
    if (wholeNumbers) next = Math.round(next);
    setDraft(String(next));
    if (next !== value) onCommit(next);
  };
  return (
    <Input
      {...props}
      type="number"
      min={min}
      max={max}
      value={draft}
      onChange={(e) => {
        editingRef.current = true;
        const text = e.target.value;
        setDraft(text);
        const parsed = parseFloat(text);
        if (
          Number.isFinite(parsed) &&
          parsed >= min &&
          parsed <= max &&
          (!wholeNumbers || Number.isInteger(parsed))
        ) {
          onCommit(parsed);
        }
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
      }}
    />
  );
}

function TypographyPanel({ mode, initiallyOpen, systemFonts }: {
  mode: "markdown" | "text";
  initiallyOpen: boolean;
  systemFonts: string[];
}) {
  const [expanded, setExpanded] = useState(initiallyOpen);
  const {
    editorFontSettings, updateEditorFont, resetEditorFontSettings,
    plainTextFontSettings, updatePlainTextFont, resetPlainTextFontSettings,
  } = useTheme();
  const plain = mode === "text";
  const title = plain ? "Plain Text" : "Markdown";
  const font = plain ? plainTextFontSettings : editorFontSettings;
  const updateFont = plain ? updatePlainTextFont : updateEditorFont;
  const weight = plain ? plainTextFontSettings.textWeight : editorFontSettings.boldWeight;
  const fontValue = font.baseFontFamily === "system-font" ? `font:${font.systemFontFamily}` : font.baseFontFamily;
  // Keep the original Markdown control IDs for keyboard and accessibility tools.
  const prefix = plain ? "plain-text-" : "";
  const weightOptions = plain
    ? [{ value: 400, label: "Regular" }, ...boldWeightOptions]
    : boldWeightOptions.filter(option => !(font.baseFontFamily === "monospace" && option.excludeForMonospace));

  function chooseFont(value: string) {
    if (value.startsWith("font:")) {
      updateFont({ baseFontFamily: "system-font", systemFontFamily: value.slice(5) });
    } else if (!plain && value === "monospace" && weight === 500) {
      updateEditorFont({ baseFontFamily: "monospace", systemFontFamily: "", boldWeight: 600 });
    } else {
      updateFont({ baseFontFamily: value as FontFamily, systemFontFamily: "" });
    }
  }

  return (
    <div className="rounded-[10px] border border-border" data-typography={mode}>
      <h3>
        <button type="button" className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-sm font-medium text-text"
          aria-expanded={expanded} aria-controls={`${mode}-typography-controls`} onClick={() => setExpanded(!expanded)}>
          <ChevronRightIcon className={cn("w-4 h-4 stroke-2", expanded && "rotate-90")} />
          {title}
        </button>
      </h3>
      <div id={`${mode}-typography-controls`} hidden={!expanded}>
        {expanded && <div className="border-t border-border px-4 py-3 space-y-2">
          <div className="flex items-center justify-between gap-4">
            <label htmlFor={prefix + "font-family"} className="text-sm font-medium">Font</label>
            <Select id={prefix + "font-family"} value={fontValue} onChange={e => chooseFont(e.target.value)} className="w-64 max-w-[70%]">
              <optgroup label="Defaults">{fontFamilyOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}</optgroup>
              <optgroup label="Included with PicoMarQ"><option value="ibm-plex-mono">IBM Plex Mono</option></optgroup>
              <optgroup label="Installed system fonts">
                {font.baseFontFamily === "system-font" && font.systemFontFamily && !systemFonts.includes(font.systemFontFamily) && (
                  <option value={fontValue}>{font.systemFontFamily} (unavailable)</option>
                )}
                {systemFonts.map(name => <option key={name} value={`font:${name}`}>{name}</option>)}
              </optgroup>
            </Select>
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={prefix + "font-size"} className="text-sm font-medium">Font size (px)</label>
            <NumberBox id={prefix + "font-size"} min={12} max={24} value={font.baseFontSize}
              onCommit={baseFontSize => updateFont({ baseFontSize })} className="w-40 h-9 text-center" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={prefix + "line-height"} className="text-sm font-medium">Line spacing</label>
            <NumberBox id={prefix + "line-height"} min={1} max={2.5} step={0.1} value={font.lineHeight}
              onCommit={lineHeight => updateFont({ lineHeight })} className="w-40 h-9 text-center" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor={prefix + "weight"} className="text-sm font-medium">{plain ? "Text weight" : "Bold weight"}</label>
            <Select id={prefix + "weight"} value={weight} className="w-40" onChange={e => {
              const value = Number(e.target.value);
              if (plain) updatePlainTextFont({ textWeight: value });
              else updateEditorFont({ boldWeight: value });
            }}>
              {weightOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </Select>
          </div>
          <div role="group" aria-label={title + " preview"} className="rounded-md border border-border bg-bg px-3 py-2 text-text"
            style={{ fontFamily: fontCss(font), fontSize: font.baseFontSize, lineHeight: font.lineHeight, fontWeight: plain ? weight : 400 }}>
            {plain ? <p>The rain stopped just before dawn.<br />By noon the paper was dry.</p> : <>
              <h4 style={{ fontSize: "1.125em", fontWeight: weight, color: "var(--color-heading-4)" }}>Chapter notes</h4>
              <p>The first draft begins with a <strong style={{ fontWeight: weight, color: "var(--color-bold)" }}>question</strong>.</p>
            </>}
          </div>
          <div className="flex justify-end">
            <Button variant="ghost" size="sm" onClick={plain ? resetPlainTextFontSettings : resetEditorFontSettings}>Reset to defaults</Button>
          </div>
        </div>}
      </div>
    </div>
  );
}

export function AppearanceSettingsSection({ plainText }: { plainText: boolean }) {
  const {
    startupBehavior,
    setStartupBehavior,
    resolvedTheme,
    setTheme,
    editorWidth,
    setEditorWidth,
    interfaceZoom,
    setInterfaceZoom,
    toolbarAlignment, toolbarVisible, setToolbarPosition,
    toolbarIconScale,
    setToolbarIconScale,
    resetInterfaceSettings,
    smartTypography,
    setSmartTypography,
    pictureInsert,
    setPictureInsert,
    printPageNumbers,
    setPrintPageNumbers,
    customEditorWidthPx,
    setCustomEditorWidthPx,
    customColorsLight,
    customColorsDark,
    setCustomColor,
    resetCustomColor,
    resetAllCustomColors,
  } = useTheme();

  const [systemFonts, setSystemFonts] = useState<string[]>([]);
  const [fontsLoading, setFontsLoading] = useState(true);
  const [fontError, setFontError] = useState('');
  async function loadFonts(refresh = false) {
    setFontsLoading(true);
    try {
      setSystemFonts(await invoke<string[]>('installed_fonts', { refresh }));
      setFontError('');
    } catch (error) {
      setFontError(error instanceof Error ? error.message : String(error));
    } finally { setFontsLoading(false); }
  }
  useEffect(() => { void loadFonts(); }, []);

  const hasCustomInterface =
    editorWidth !== "full" ||
    Math.round(interfaceZoom * 100) !== 100 ||
    (!plainText && (!toolbarVisible || toolbarAlignment !== 'left')) ||
    toolbarIconScale !== 1;

  return (
    <div className="space-y-8 py-8">
      {/* Appearance: Light or Dark, the colors of each, and saved themes. */}
      <section className="pb-2" aria-labelledby="appearance-heading">
        <h2 id="appearance-heading" className="text-xl font-medium mb-3">Appearance</h2>
        <div className="flex gap-2 p-1 rounded-[10px] border border-border" role="group" aria-label="Light or Dark">
          {(["light", "dark"] as const).map((mode) => (
            <Button
              key={mode}
              onClick={() => setTheme(mode)}
              variant={resolvedTheme === mode ? "primary" : "ghost"}
              size="md"
              className="flex-1"
              aria-pressed={resolvedTheme === mode}
            >
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </Button>
          ))}
        </div>
        {/* Customize Colors (for the mode in use) */}
        <ColorsExpandable
          label={`Customize colors (${resolvedTheme === "dark" ? "Dark" : "Light"})`}
          mode={resolvedTheme}
          customColors={
            resolvedTheme === "dark" ? customColorsDark : customColorsLight
          }
          setCustomColor={setCustomColor}
          resetCustomColor={resetCustomColor}
          resetAllCustomColors={resetAllCustomColors}
          className="mt-4"
        />
        {/* Save Theme, Load Theme and Restore Default Theme are put here by public/theme-presets-ui.js. */}
        <div data-saved-themes-slot className="mt-5" />
      </section>

      {/* Divider */}
      <div className="border-t border-border border-dashed" />

      <section aria-labelledby="typography-heading">
        <h2 id="typography-heading" className="text-xl font-medium mb-3">Typography</h2>
        <p className="text-xs text-text-muted mb-3">Font, size, line spacing and weight, set separately for Markdown documents and for plain text files.</p>
        <div className="space-y-2">
          <TypographyPanel mode="markdown" initiallyOpen={!plainText} systemFonts={systemFonts} />
          <TypographyPanel mode="text" initiallyOpen={plainText} systemFonts={systemFonts} />
        </div>
        <div className="flex items-center justify-between gap-3 mt-2 text-xs text-text-muted">
          <span role="status">{fontError || (fontsLoading ? "Reading installed fonts…" : `${systemFonts.length} installed font families`)}</span>
          <Button size="sm" variant="ghost" disabled={fontsLoading} onClick={() => loadFonts(true)}>Refresh fonts</Button>
        </div>
      </section>

      {/* Divider */}
      <div className="border-t border-border border-dashed" />

      {/* Layout: how wide, how large, and what a printed page carries. */}
      <section aria-labelledby="layout-heading">
        <div className="flex items-baseline justify-between mb-3">
          <h2 id="layout-heading" className="text-xl font-medium">Layout</h2>
          {hasCustomInterface && (
            <Button onClick={() => resetInterfaceSettings(plainText)} variant="ghost" size="sm">
              Reset to defaults
            </Button>
          )}
        </div>

        <div className="rounded-[10px] border border-border pl-4 py-3 pr-3 space-y-2">
          {/* Page Width */}
          <div className="flex items-center justify-between">
            <label htmlFor="editor-width" className="text-sm text-text font-medium">Page Width</label>
            <Select
              id="editor-width"
              value={editorWidth}
              onChange={(e) => setEditorWidth(e.target.value as EditorWidth)}
              className="w-40"
            >
              {editorWidthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </Select>
          </div>
          {editorWidth === "custom" && (
            <div className="flex items-center justify-between">
              <label htmlFor="custom-width" className="text-sm text-text font-medium">
                Custom Width
              </label>
              <div className="relative w-40 flex items-center gap-2">
                <NumberBox
                  id="custom-width"
                  min={480}
                  max={3840}
                  step="10"
                  wholeNumbers
                  value={customEditorWidthPx}
                  onCommit={setCustomEditorWidthPx}
                  className="w-full h-9 text-center [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <span className="text-sm text-text-muted">px</span>
              </div>
            </div>
          )}

          {/* Document Text Zoom: ten percent a step, like Ctrl+Plus and Ctrl+Minus. */}
          <div className="flex items-center justify-between">
            <label className="text-sm text-text font-medium">
              Text Zoom
            </label>
            <div className="flex items-center gap-1 w-40">
              <IconButton
                variant="outline"
                size="md"
                onClick={() => setInterfaceZoom((prev) => prev - 0.1)}
                disabled={interfaceZoom <= 0.5}
                title="Zoom Out (Ctrl+Minus)"
              >
                <MinusIcon className="w-4 h-4" />
              </IconButton>
              <span className="text-sm font-medium tabular-nums flex-1 text-center">
                {Math.round(interfaceZoom * 100)}%
              </span>
              <IconButton
                variant="outline"
                size="md"
                onClick={() => setInterfaceZoom((prev) => prev + 0.1)}
                disabled={interfaceZoom >= 2}
                title="Zoom In (Ctrl+Plus)"
              >
                <PlusIcon className="w-4 h-4" />
              </IconButton>
            </div>
          </div>
          {!plainText && (
            <div className="flex items-center justify-between">
              <label htmlFor="toolbar-position" className="text-sm text-text font-medium">Toolbar</label>
              <Select id="toolbar-position" value={toolbarVisible ? toolbarAlignment : 'off'} onChange={event => setToolbarPosition(event.target.value)} className="w-40">
                <option value="off">Off</option>
                <option value="left">Left</option>
                <option value="center">Centered</option>
                <option value="right">Right</option>
              </Select>
            </div>
          )}
          <div className="flex items-center justify-between">
            <label htmlFor="toolbar-icon-size" className="text-sm text-text font-medium">Icon Size</label>
            <Select id="toolbar-icon-size" value={toolbarIconScale} onChange={event => setToolbarIconScale(event.target.value === '2' ? 2 : event.target.value === '1.5' ? 1.5 : 1)} className="w-40">
              <option value="1">100%</option>
              <option value="1.5">150%</option>
              <option value="2">200%</option>
            </Select>
          </div>
          <div className="flex items-center justify-between gap-4 pt-1">
            <div>
              <label htmlFor="print-page-numbers" className="text-sm text-text font-medium">Page numbers on printouts</label>
              <p id="print-page-numbers-hint" className="text-xs text-text-muted mt-0.5">A number at the foot of each printed page.</p>
            </div>
            <Switch id="print-page-numbers" aria-label="Page numbers on printouts" aria-describedby="print-page-numbers-hint" checked={printPageNumbers} onChange={setPrintPageNumbers} />
          </div>
        </div>

      </section>

      <div className="border-t border-border border-dashed" />

      {/* Writing: what PicoMarQ does with what you type and add. */}
      <section aria-labelledby="writing-heading">
        <h2 id="writing-heading" className="text-xl font-medium mb-3">Writing</h2>
        <div className="rounded-[10px] border border-border p-4 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <label htmlFor="smart-typography" className="text-sm text-text font-medium">Smart Typography</label>
              <p id="smart-typography-hint" className="text-xs text-text-muted mt-0.5">In Markdown documents, changes the characters you type: straight quotes become curly, two hyphens become a dash, and three periods become an ellipsis. Text files keep what you type.</p>
            </div>
            <Switch id="smart-typography" aria-label="Smart Typography" aria-describedby="smart-typography-hint" checked={smartTypography} onChange={setSmartTypography} />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border border-dashed pt-4">
            <div className="min-w-0 flex-1 basis-64">
              <label htmlFor="picture-insert" className="text-sm text-text font-medium">Pictures</label>
              <p id="picture-insert-hint" className="text-xs text-text-muted mt-0.5">When you add a picture to a Markdown document. A linked picture stays a file of its own, in the “pictures” folder beside the document. An embedded picture is inside the document.</p>
            </div>
            <Select id="picture-insert" aria-label="When adding a picture" aria-describedby="picture-insert-hint" value={pictureInsert} onChange={event => setPictureInsert(event.target.value as PictureInsert)} className="w-52 max-w-full">
              <option value="ask">Ask each time</option>
              <option value="link">Link the picture</option>
              <option value="embed">Embed the picture</option>
            </Select>
          </div>
          <SpellingRows />
        </div>
      </section>

      <div className="border-t border-border border-dashed" />

      <section aria-labelledby="startup-heading">
        <h2 id="startup-heading" className="text-xl font-medium mb-3">Startup</h2>
        <div className="rounded-[10px] border border-border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label htmlFor="startup-behavior" className="text-sm text-text font-medium">When PicoMarQ starts</label>
            <Select
              id="startup-behavior"
              value={startupBehavior}
              onChange={event => setStartupBehavior(event.target.value as StartupBehavior)}
              aria-describedby="startup-description"
              className="w-64 max-w-full"
            >
              <option value="restore">Restore previous session</option>
              <option value="new">Start new session</option>
            </Select>
          </div>
          <p id="startup-description" className="text-xs text-text-muted">
            Applies the next time PicoMarQ starts. Preferences and recent files are kept. After an unexpected shutdown, unsaved work can still be recovered.
          </p>
        </div>
      </section>
    </div>
  );
}

// Words added with Add to Dictionary (right-click a misspelled word) stay in
// the dictionary until they are cleared here. The desktop shell asks first.
function SpellingRows() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const clearDictionary = async () => {
    setBusy(true);
    setStatus(null);
    try {
      const result = await invoke<{ removed: number; kept?: number; empty?: boolean } | null>('clear_custom_dictionary');
      if (!result) return;
      if (result.empty) setStatus('The custom dictionary is empty.');
      else setStatus(`Removed ${result.removed === 1 ? '1 word' : `${result.removed.toLocaleString()} words`} from the custom dictionary.${result.kept ? ` ${result.kept.toLocaleString()} could not be removed.` : ''}`);
    } catch (error) {
      setStatus(`Could not clear the custom dictionary: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="space-y-3 border-t border-border border-dashed pt-4" role="group" aria-label="Spelling">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-sm text-text font-medium">Spelling</span>
          <p id="custom-dictionary-description" className="text-xs text-text-muted mt-0.5">
            Clearing removes every word you added with Add to Dictionary, after asking. Those words are marked as misspelled again.
          </p>
        </div>
        <Button variant="outline" size="lg" onClick={clearDictionary} disabled={busy} aria-describedby="custom-dictionary-description">
          Clear Custom Dictionary…
        </Button>
      </div>
      {status && <p data-dictionary-status role="status" aria-live="polite" className="text-xs text-text-muted">{status}</p>}
    </div>
  );
}

// Expandable subsection for customizing colors for a single theme mode
function ColorsExpandable({
  label,
  mode,
  customColors,
  setCustomColor,
  resetCustomColor,
  resetAllCustomColors,
  className,
}: {
  label: string;
  mode: "light" | "dark";
  customColors: Partial<Record<ThemeColorKey, string>>;
  setCustomColor: (
    mode: "light" | "dark",
    key: ThemeColorKey,
    value: string,
  ) => void;
  resetCustomColor: (mode: "light" | "dark", key: ThemeColorKey) => void;
  resetAllCustomColors: (mode: "light" | "dark") => void;
  className?: string;
}) {
  const defaults = defaultThemeColors[mode];
  const hasAnyCustom = Object.keys(customColors).length > 0;

  return (
    <details className={cn("text-sm", className)}>
      <summary className="cursor-pointer text-text-muted hover:text-text select-none flex items-center gap-1 font-medium">
        <ChevronRightIcon className="w-3.5 h-3.5 stroke-2 transition-transform [[open]>&]:rotate-90" />
        {label}
        {hasAnyCustom && (
          <Button
            onClick={(e) => {
              e.preventDefault();
              resetAllCustomColors(mode);
            }}
            variant="ghost"
            size="sm"
            className="ml-auto"
          >
            Reset all
          </Button>
        )}
      </summary>
      <div className="mt-2 rounded-[10px] border border-border pl-4 py-3 pr-3 space-y-1.5">
        {(() => {
          let lastGroup = "";
          return colorLabels.map(({ key, label: colorLabel, group }) => {
            const showGroup = group !== lastGroup;
            lastGroup = group;
            return (
              <div key={key}>
                {showGroup && (
                  <div
                    className={`text-base text-text-muted font-medium ${key !== colorLabels[0].key ? "mt-6" : ""} mb-2.5`}
                  >
                    {group}
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <label className="text-sm text-text font-medium">
                    {colorLabel}
                  </label>
                  <ColorPicker
                    color={customColors[key] ?? defaults[key]}
                    defaultColor={defaults[key]}
                    onChange={(value) => setCustomColor(mode, key, value)}
                    onReset={() => resetCustomColor(mode, key)}
                  />
                </div>
              </div>
            );
          });
        })()}
      </div>
    </details>
  );
}
