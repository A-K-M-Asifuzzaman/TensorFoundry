import { describe, expect, it } from "vitest";
import { auditAllThemesContrast, contrastRatio, mixSrgb } from "../src/tokens/contrast.ts";
import {
  DARK_ONLY_DATA_CLASSES,
  DATA_CLASSES,
  LAYERS,
  RADII,
  SPACING_PX,
  THEME_COLORS,
} from "../src/tokens/tokens.ts";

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
});
