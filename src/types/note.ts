export interface NoteMetadata {
  id: string;
  title: string;
  preview: string;
  modified: number;
}

export interface Note {
  id: string;
  title: string;
  content: string;
  path: string;
  modified: number;
}

export interface ThemeSettings {
  mode: "light" | "dark" | "system";
}

export type FontFamily = "system-sans" | "serif" | "monospace" | "ibm-plex-mono" | "system-font";
export type TextDirection = "auto" | "ltr" | "rtl";
export type EditorWidth = "full" | "custom";
export type StartupBehavior = 'restore' | 'new';
export type PictureInsert = 'ask' | 'link' | 'embed';

export interface FontSettings {
  baseFontFamily?: FontFamily;
  systemFontFamily?: string;
  baseFontSize?: number; // CSS pixels at 100% text zoom
  lineHeight?: number;
}

export interface EditorFontSettings extends FontSettings {
  boldWeight?: number;
}

export interface PlainTextFontSettings extends FontSettings {
  textWeight?: number;
}

// Customizable theme color keys (maps to CSS --color-* variables)
export type ThemeColorKey =
  | "bg"
  | "bg-secondary"
  | "bg-muted"
  | "bg-emphasis"
  | "text"
  | "heading-1"
  | "heading-2"
  | "heading-3"
  | "heading-4"
  | "bold"
  | "italic"
  | "text-muted"
  | "border"
  | "accent"
  | "selection";

// Partial map of color overrides (hex strings)
export type CustomColors = Partial<Record<ThemeColorKey, string>>;

// Appearance settings, saved separately from document files.
export interface Settings {
  theme: ThemeSettings;
  /** Behavior on the next launch; existing profiles default to restore. */
  startupBehavior?: StartupBehavior;
  editorFont?: EditorFontSettings;
  plainTextFont?: PlainTextFontSettings;
  editorWidth?: EditorWidth;
  customEditorWidthPx?: number;
  interfaceZoom?: number;
  toolbarIconScale?: 1 | 1.5 | 2;
  toolbarLayout?: string[];
  toolbarAlignment?: 'left' | 'center' | 'right';
  toolbarVisible?: boolean;
  panels?: import('../lib/panels').Panels;
  controlSections?: import('../lib/panels').Sections;
  /** Curly quotes, em dashes and ellipses as you type (default on). */
  smartTypography?: boolean;
  /** The heading outline beside the text (default off). */
  outlineOpen?: boolean;
  /** A picture added to a document: ask each time (the default), link it, or embed it. */
  pictureInsert?: PictureInsert;
  /** Page numbers at the foot of printed pages (default on). */
  printPageNumbers?: boolean;
  customColorsLight?: CustomColors;
  customColorsDark?: CustomColors;
}

export interface FolderNode {
  name: string;
  path: string;
  children: FolderNode[];
  notes: NoteMetadata[];
}
