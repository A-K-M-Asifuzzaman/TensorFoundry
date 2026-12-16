/**
 * Versioned design tokens for "the marked-up instrument" (docs/planning/13-DESIGN-SYSTEM.md).
 * Single source of truth consumed by automated WCAG contrast tests and UI utilities.
 */

export const DESIGN_TOKENS_VERSION = "1.0.0" as const;

export type ThemeName = "light" | "dark";

export interface ThemeColors {
  readonly background: string;
  readonly panel: string;
  readonly ink: string;
  readonly inkMuted: string;
  readonly rule: string;
  readonly computed: string;
  readonly prediction: string;
  readonly error: string;
  readonly success: string;
  /** Subtle tint surfaces for notices & selected rows (verified >= 4.5:1 with ink). */
  readonly computedSurface: string;
  readonly predictionSurface: string;
  readonly errorSurface: string;
  readonly successSurface: string;
  /** Text on solid computed-accent primary button (verified >= 4.5:1). */
  readonly onComputed: string;
  /** CSP-safe syntax highlighting tokens (verified >= 4.5:1 against panel). */
  readonly tokKeyword: string;
  readonly tokFunction: string;
  readonly tokNumber: string;
  readonly tokString: string;
  readonly tokComment: string;
  readonly tokOperator: string;
}

export const THEME_COLORS: Record<ThemeName, ThemeColors> = {
  light: {
    background: "#F7F9FA",
    panel: "#FFFFFF",
    ink: "#16212B",
    inkMuted: "#51606D",
    rule: "#7C8A96",
    computed: "#1D4F91",
    prediction: "#9A5B00",
    error: "#B3261E",
    success: "#1B6E4B",
    computedSurface: "#EEF4FB",
    predictionSurface: "#FCF5E8",
    errorSurface: "#FDEEEC",
    successSurface: "#EAF6F0",
    onComputed: "#FFFFFF",
    tokKeyword: "#1D4F91",
    tokFunction: "#6A3687",
    tokNumber: "#9A5B00",
    tokString: "#1B6E4B",
    tokComment: "#51606D",
    tokOperator: "#16212B",
  },
  dark: {
    background: "#10171D",
    panel: "#18222B",
    ink: "#E8EEF2",
    inkMuted: "#A3B1BD",
    rule: "#6F7F8C",
    computed: "#8DB8F0",
    prediction: "#F0B45A",
    error: "#FF9B92",
    success: "#7BD0A6",
    computedSurface: "#1E2D3D",
    predictionSurface: "#2D261B",
    errorSurface: "#322023",
    successSurface: "#1B2E28",
    onComputed: "#10171D",
    tokKeyword: "#8DB8F0",
    tokFunction: "#D8A6F0",
    tokNumber: "#F0B45A",
    tokString: "#7BD0A6",
    tokComment: "#A3B1BD",
    tokOperator: "#E8EEF2",
  },
};

export interface DataClassToken {
  readonly id: string;
  readonly nameEn: string;
  readonly nameBn: string;
  readonly hex: string;
  readonly shape: "circle" | "square" | "triangle" | "diamond";
  readonly darkOnly?: boolean;
}

/** Okabe-Ito colour-blind safe marks (>= 3:1 against both panels; never used for text). */
export const DATA_CLASSES: readonly DataClassToken[] = [
  {
    id: "blue",
    nameEn: "Class A (blue)",
    nameBn: "শ্রেণি ক (নীল)",
    hex: "#0072B2",
    shape: "circle",
  },
  {
    id: "vermillion",
    nameEn: "Class B (vermillion)",
    nameBn: "শ্রেণি খ (সিঁদুরে)",
    hex: "#D55E00",
    shape: "square",
  },
  {
    id: "green",
    nameEn: "Class C (green)",
    nameBn: "শ্রেণি গ (সবুজ)",
    hex: "#009E73",
    shape: "triangle",
  },
  {
    id: "purple",
    nameEn: "Class D (purple)",
    nameBn: "শ্রেণি ঘ (বেগুনি)",
    hex: "#CC79A7",
    shape: "diamond",
  },
];

/** Dark-theme-only Okabe-Ito marks (below 3:1 on white panels, >= 3:1 on dark panels). */
export const DARK_ONLY_DATA_CLASSES: readonly DataClassToken[] = [
  {
    id: "sky",
    nameEn: "Class E (sky, dark theme only)",
    nameBn: "শ্রেণি ঙ (আকাশি, কেবল অন্ধকার থিমে)",
    hex: "#56B4E9",
    shape: "circle",
    darkOnly: true,
  },
  {
    id: "orange",
    nameEn: "Class F (orange, dark theme only)",
    nameBn: "শ্রেণি চ (কমলা, কেবল অন্ধকার থিমে)",
    hex: "#E69F00",
    shape: "square",
    darkOnly: true,
  },
];

/** Allowed spacing tokens in pixels (docs/planning/13-DESIGN-SYSTEM.md). */
export const SPACING_PX = [4, 8, 12, 16, 24, 32] as const;

/** Allowed z-index layer tokens (docs/planning/13-DESIGN-SYSTEM.md). */
export const LAYERS = {
  page: 0,
  pinnedVisual: 10,
  drawer: 20,
  menu: 30,
  dialog: 40,
  notice: 50,
} as const;

/** Allowed radii in pixels. */
export const RADII = {
  surface: 0,
  control: 4,
} as const;

/** Allowed motion durations in milliseconds. */
export const MOTION_MS = {
  control: 100,
  panel: 180,
  step: 240,
} as const;

/** Mix weights for hover and pressed interaction states (mixed with ink). */
export const INTERACTION_MIX = {
  hoverInkRatio: 0.08,
  pressedInkRatio: 0.14,
} as const;
