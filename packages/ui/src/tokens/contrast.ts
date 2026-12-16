/**
 * WCAG 2.2 relative luminance, sRGB color-mix simulation, and automated token contrast audit.
 */

import {
  DARK_ONLY_DATA_CLASSES,
  DATA_CLASSES,
  INTERACTION_MIX,
  THEME_COLORS,
  type ThemeName,
} from "./tokens.ts";

export interface Rgb {
  readonly r: number;
  readonly g: number;
  readonly b: number;
}

export function parseHex(hex: string): Rgb {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    throw new RangeError(`Expected 6-digit hex color, got: ${hex}`);
  }
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

export function formatHex({ r, g, b }: Rgb): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp(r), clamp(g), clamp(b)]
    .map((v) => v.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

/** Matches CSS `color-mix(in srgb, base, overlay overlayRatio*100%)`. */
export function mixSrgb(baseHex: string, overlayHex: string, overlayRatio: number): string {
  const a = parseHex(baseHex);
  const b = parseHex(overlayHex);
  const t = Math.max(0, Math.min(1, overlayRatio));
  return formatHex({
    r: a.r * (1 - t) + b.r * t,
    g: a.g * (1 - t) + b.g * t,
    b: a.b * (1 - t) + b.b * t,
  });
}

function channelLuminance(c8: number): number {
  const s = c8 / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface ContrastCheck {
  readonly theme: ThemeName;
  readonly pair: string;
  readonly fg: string;
  readonly bg: string;
  readonly ratio: number;
  readonly minimum: number;
  readonly pass: boolean;
}

/** Audits every text, interaction-state, syntax-token, rule, and Okabe-Ito mark pair. */
export function auditThemeContrast(theme: ThemeName): ContrastCheck[] {
  const c = THEME_COLORS[theme];
  const hoverPanel = mixSrgb(c.panel, c.ink, INTERACTION_MIX.hoverInkRatio);
  const pressedPanel = mixSrgb(c.panel, c.ink, INTERACTION_MIX.pressedInkRatio);
  const hoverBg = mixSrgb(c.background, c.ink, INTERACTION_MIX.hoverInkRatio);
  const pressedBg = mixSrgb(c.background, c.ink, INTERACTION_MIX.pressedInkRatio);
  const hoverComputed = mixSrgb(c.computed, c.ink, INTERACTION_MIX.hoverInkRatio);
  const pressedComputed = mixSrgb(c.computed, c.ink, INTERACTION_MIX.pressedInkRatio);

  const cases: Array<[string, string, string, number]> = [
    // Primary tokens on panel
    ["ink on panel", c.ink, c.panel, 4.5],
    ["ink-muted on panel", c.inkMuted, c.panel, 4.5],
    ["rule on panel", c.rule, c.panel, 3.0],
    ["computed on panel", c.computed, c.panel, 4.5],
    ["prediction on panel", c.prediction, c.panel, 4.5],
    ["error on panel", c.error, c.panel, 4.5],
    ["success on panel", c.success, c.panel, 4.5],
    // Primary tokens on page background
    ["ink on background", c.ink, c.background, 4.5],
    ["ink-muted on background", c.inkMuted, c.background, 4.5],
    ["rule on background", c.rule, c.background, 3.0],
    ["computed on background", c.computed, c.background, 4.5],
    ["prediction on background", c.prediction, c.background, 4.5],
    // Hover & pressed surfaces (8% and 14% ink mix)
    ["ink on hover panel (8% ink)", c.ink, hoverPanel, 4.5],
    ["ink-muted on hover panel (8% ink)", c.inkMuted, hoverPanel, 4.5],
    ["computed on hover panel (8% ink)", c.computed, hoverPanel, 4.5],
    ["ink on pressed panel (14% ink)", c.ink, pressedPanel, 4.5],
    ["ink-muted on pressed panel (14% ink)", c.inkMuted, pressedPanel, 4.5],
    ["computed on pressed panel (14% ink)", c.computed, pressedPanel, 4.5],
    ["ink on hover background", c.ink, hoverBg, 4.5],
    ["ink on pressed background", c.ink, pressedBg, 4.5],
    // Primary action button (computed fill)
    ["on-computed on computed", c.onComputed, c.computed, 4.5],
    ["on-computed on hover computed", c.onComputed, hoverComputed, 4.5],
    ["on-computed on pressed computed", c.onComputed, pressedComputed, 4.5],
    // Selected & semantic surfaces
    ["ink on computed-surface (selected)", c.ink, c.computedSurface, 4.5],
    ["computed on computed-surface (selected)", c.computed, c.computedSurface, 4.5],
    ["ink on prediction-surface", c.ink, c.predictionSurface, 4.5],
    ["prediction on prediction-surface", c.prediction, c.predictionSurface, 4.5],
    ["ink on error-surface", c.ink, c.errorSurface, 4.5],
    ["error on error-surface", c.error, c.errorSurface, 4.5],
    ["ink on success-surface", c.ink, c.successSurface, 4.5],
    ["success on success-surface", c.success, c.successSurface, 4.5],
    // CSP-safe syntax highlighting tokens on panel AND active code line surface
    ["tok-keyword on panel", c.tokKeyword, c.panel, 4.5],
    ["tok-function on panel", c.tokFunction, c.panel, 4.5],
    ["tok-number on panel", c.tokNumber, c.panel, 4.5],
    ["tok-string on panel", c.tokString, c.panel, 4.5],
    ["tok-comment on panel", c.tokComment, c.panel, 4.5],
    ["tok-operator on panel", c.tokOperator, c.panel, 4.5],
    ["tok-keyword on computed-surface (active line)", c.tokKeyword, c.computedSurface, 4.5],
    ["tok-function on computed-surface (active line)", c.tokFunction, c.computedSurface, 4.5],
    ["tok-number on computed-surface (active line)", c.tokNumber, c.computedSurface, 4.5],
    ["tok-string on computed-surface (active line)", c.tokString, c.computedSurface, 4.5],
    ["tok-comment on computed-surface (active line)", c.tokComment, c.computedSurface, 4.5],
    ["tok-operator on computed-surface (active line)", c.tokOperator, c.computedSurface, 4.5],
  ];

  // Okabe-Ito marks (>= 3:1 non-text contrast on panel)
  for (const dc of DATA_CLASSES) {
    cases.push([`data-class ${dc.id} mark on panel`, dc.hex, c.panel, 3.0]);
  }
  if (theme === "dark") {
    for (const dc of DARK_ONLY_DATA_CLASSES) {
      cases.push([`data-class ${dc.id} (dark-only) mark on panel`, dc.hex, c.panel, 3.0]);
    }
  }

  return cases.map(([pair, fg, bg, minimum]) => {
    const ratio = contrastRatio(fg, bg);
    return { theme, pair, fg, bg, ratio, minimum, pass: ratio >= minimum };
  });
}

export function auditAllThemesContrast(): ContrastCheck[] {
  return [...auditThemeContrast("light"), ...auditThemeContrast("dark")];
}
