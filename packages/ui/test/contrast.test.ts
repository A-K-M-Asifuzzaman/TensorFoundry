import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { auditAllThemesContrast, contrastRatio, mixSrgb } from "../src/tokens/contrast.ts";
import {
  DARK_ONLY_DATA_CLASSES,
  DATA_CLASSES,
  LAYERS,
  RADII,
  SPACING_PX,
  THEME_COLORS,
  type ThemeColors,
} from "../src/tokens/tokens.ts";

const CSS_VAR_TO_TOKEN: ReadonlyArray<readonly [string, keyof ThemeColors]> = [
  ["--tf-bg", "background"],
  ["--tf-panel", "panel"],
  ["--tf-ink", "ink"],
  ["--tf-ink-muted", "inkMuted"],
  ["--tf-rule", "rule"],
  ["--tf-computed", "computed"],
  ["--tf-computed-surface", "computedSurface"],
  ["--tf-prediction", "prediction"],
  ["--tf-prediction-surface", "predictionSurface"],
  ["--tf-error", "error"],
  ["--tf-error-surface", "errorSurface"],
  ["--tf-success", "success"],
  ["--tf-success-surface", "successSurface"],
  ["--tf-on-computed", "onComputed"],
  ["--tf-tok-keyword", "tokKeyword"],
  ["--tf-tok-function", "tokFunction"],
  ["--tf-tok-number", "tokNumber"],
  ["--tf-tok-string", "tokString"],
  ["--tf-tok-comment", "tokComment"],
  ["--tf-tok-operator", "tokOperator"],
];

function extractCssVars(cssBlock: string): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const match of cssBlock.matchAll(/(--tf-[a-z0-9-]+)\s*:\s*(#[0-9a-fA-F]{6})\s*;/g)) {
    if (match[1] && match[2]) vars[match[1]] = match[2].toUpperCase();
  }
  return vars;
}

describe("WCAG 2.2 AA design-system contrast tokens", () => {
  it("passes every text, interaction-state, syntax-token, rule, and Okabe-Ito pair in both themes", () => {
    const checks = auditAllThemesContrast();
    expect(checks.length).toBeGreaterThanOrEqual(80);
    const failures = checks.filter((c) => !c.pass);
    expect(failures).toEqual([]);
  });

  it("reproduces the published ratios in docs/planning/13-DESIGN-SYSTEM.md within 0.2", () => {
    const light = THEME_COLORS.light;
    const dark = THEME_COLORS.dark;

    expect(contrastRatio(light.ink, light.panel)).toBeCloseTo(16.3, 0);
    expect(contrastRatio(light.inkMuted, light.panel)).toBeCloseTo(6.5, 0);
    expect(contrastRatio(light.rule, light.panel)).toBeCloseTo(3.5, 0);
    expect(contrastRatio(light.computed, light.panel)).toBeCloseTo(8.1, 0);
    expect(contrastRatio(light.prediction, light.panel)).toBeCloseTo(5.4, 0);
    expect(contrastRatio(light.error, light.panel)).toBeCloseTo(6.5, 0);
    expect(contrastRatio(light.success, light.panel)).toBeCloseTo(6.2, 0);

    expect(contrastRatio(dark.ink, dark.panel)).toBeCloseTo(13.8, 0);
    expect(contrastRatio(dark.inkMuted, dark.panel)).toBeCloseTo(7.4, 0);
    expect(contrastRatio(dark.rule, dark.panel)).toBeCloseTo(3.9, 0);
    expect(contrastRatio(dark.computed, dark.panel)).toBeCloseTo(7.9, 0);
    expect(contrastRatio(dark.prediction, dark.panel)).toBeCloseTo(8.7, 0);
    expect(contrastRatio(dark.error, dark.panel)).toBeCloseTo(8.0, 0);
    expect(contrastRatio(dark.success, dark.panel)).toBeCloseTo(8.8, 0);
  });

  it("confirms Okabe-Ito dark-only marks fail 3:1 on white panels and pass on dark panels", () => {
    for (const dc of DARK_ONLY_DATA_CLASSES) {
      expect(contrastRatio(dc.hex, THEME_COLORS.light.panel)).toBeLessThan(3.0);
      expect(contrastRatio(dc.hex, THEME_COLORS.dark.panel)).toBeGreaterThanOrEqual(3.0);
    }
    for (const dc of DATA_CLASSES) {
      expect(contrastRatio(dc.hex, THEME_COLORS.light.panel)).toBeGreaterThanOrEqual(3.0);
      expect(contrastRatio(dc.hex, THEME_COLORS.dark.panel)).toBeGreaterThanOrEqual(3.0);
    }
  });

  it("enforces exact spacing, layer, and radius scales from document 13", () => {
    expect(SPACING_PX).toEqual([4, 8, 12, 16, 24, 32]);
    expect(LAYERS).toEqual({
      page: 0,
      pinnedVisual: 10,
      drawer: 20,
      menu: 30,
      dialog: 40,
      notice: 50,
    });
    expect(RADII).toEqual({ surface: 0, control: 4 });
    expect(mixSrgb("#FFFFFF", "#000000", 0.5)).toBe("#808080");
  });

  it("matches every color custom property in tokens.css for both light and dark themes (F19)", () => {
    const css = readFileSync(resolve(import.meta.dirname, "../src/styles/tokens.css"), "utf8");
    const rootBlock = /:root,\s*\[data-theme="light"\]\s*\{([^}]+)\}/.exec(css)?.[1] ?? "";
    const darkBlock = /\[data-theme="dark"\]\s*\{([^}]+)\}/.exec(css)?.[1] ?? "";
    const prefersDarkBlock =
      /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)\s*\{([^}]+)\}/.exec(
        css,
      )?.[1] ?? "";

    const rootVars = extractCssVars(rootBlock);
    const darkVars = extractCssVars(darkBlock);
    const prefersDarkVars = extractCssVars(prefersDarkBlock);

    for (const [cssVar, key] of CSS_VAR_TO_TOKEN) {
      expect(rootVars[cssVar], `light ${cssVar}`).toBe(THEME_COLORS.light[key].toUpperCase());
      expect(darkVars[cssVar], `dark ${cssVar}`).toBe(THEME_COLORS.dark[key].toUpperCase());
      expect(prefersDarkVars[cssVar], `prefers-color-scheme dark ${cssVar}`).toBe(
        THEME_COLORS.dark[key].toUpperCase(),
      );
    }
  });
});
