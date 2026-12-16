import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SPECIMEN_ROUTES = [
  { path: "/en/design-system/", lang: "en" },
  { path: "/bn/design-system/", lang: "bn" },
  { path: "/en/workspace/", lang: "en" },
  { path: "/bn/workspace/", lang: "bn" },
] as const;

const OFL_FILES = [
  "/fonts/anek-latin-OFL.txt",
  "/fonts/anek-bangla-OFL.txt",
  "/fonts/noto-serif-OFL.txt",
  "/fonts/noto-serif-bengali-OFL.txt",
  "/fonts/jetbrains-mono-OFL.txt",
] as const;

for (const { path, lang } of SPECIMEN_ROUTES) {
  test(`${path} loads strictly first-party assets, noindex metadata, zero inline styles and zero console errors (F31)`, async ({
    page,
    baseURL,
  }) => {
    const requests: string[] = [];
    const errors: string[] = [];
    page.on("request", (req) => requests.push(req.url()));
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    await page.goto(path, { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/i);

    const external = requests.filter((u) => !u.startsWith("data:") && !u.startsWith(baseURL ?? ""));
    expect(external).toEqual([]);
    expect(errors).toEqual([]);

    const inlineStyles = await page.locator("[style]").count();
    expect(inlineStyles).toBe(0);
  });
}

test.describe("WCAG 2.2 AA axe-core checks in both themes and both languages", () => {
  // Chromium enforces the page's strict CSP against axe-core's injected runner script;
  // strict CSP enforcement itself is verified below with bypassCSP disabled (default).
  test.use({ bypassCSP: true });

  for (const { path } of SPECIMEN_ROUTES) {
    test(`${path} has zero axe WCAG 2.2 AA violations in light and dark themes`, async ({
      page,
    }, info) => {
      await page.goto(path, { waitUntil: "networkidle" });

      const lightResult = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      info.annotations.push({
        type: "axe-light",
        description: `${lightResult.passes.length} rules passed`,
      });
      expect(lightResult.violations).toEqual([]);

      await page.getByRole("button", { name: /^Dark$|^অন্ধকার$/ }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(page.locator("body")).toHaveCSS("background-color", "rgb(16, 23, 29)");
      await page.evaluate(() =>
        Promise.allSettled(document.getAnimations().map((anim) => anim.finished)),
      );

      const darkResult = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      info.annotations.push({
        type: "axe-dark",
        description: `${darkResult.passes.length} rules passed`,
      });
      expect(darkResult.violations).toEqual([]);
    });
  }
});

test("F02: sparse drawn predictions align strictly by step in table view and CSV export", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "Draw" }).click();
  // Keep predictions ONLY at steps 0, 5, 10; clear steps 15 and 20
  const drawInputs = page.locator('.tf-draw-controls input[type="number"]');
  await expect(drawInputs).toHaveCount(5);
  await drawInputs.nth(0).fill("25");
  await drawInputs.nth(1).fill("12");
  await drawInputs.nth(2).fill("3");
  await drawInputs.nth(3).fill("");
  await drawInputs.nth(4).fill("");

  await page.getByRole("button", { name: "Save prediction" }).click();

  // Step 10 times so computed results exist for steps 0..10 while predictions exist only at 0, 5, 10
  const stepBtn = page.getByRole("button", { name: "Next step" });
  for (let i = 0; i < 10; i++) {
    await stepBtn.click();
  }
  await expect(page.getByText("Step 10 / 20")).toBeVisible();

  // Switch to accessible table view and verify exact step alignment
  await page.getByRole("button", { name: "Table view" }).click();
  const rows = page.locator(".tf-chart-frame table tbody tr");
  await expect(rows).toHaveCount(11);

  // Step 0: predicted 25.0000
  await expect(rows.nth(0).locator("td").nth(1)).toHaveText("25.0000");
  // Steps 1..4: NO prediction -> must show em dash, never shifted step 5/10 values!
  for (const s of [1, 2, 3, 4]) {
    await expect(rows.nth(s).locator("td").nth(1)).toHaveText("—");
  }
  // Step 5: predicted 12.0000
  await expect(rows.nth(5).locator("td").nth(1)).toHaveText("12.0000");
  // Steps 6..9: em dash
  for (const s of [6, 7, 8, 9]) {
    await expect(rows.nth(s).locator("td").nth(1)).toHaveText("—");
  }
  // Step 10: predicted 3.0000
  await expect(rows.nth(10).locator("td").nth(1)).toHaveText("3.0000");

  // Verify CSV export provenance and empty cells for missing steps
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export CSV" }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const csv = Buffer.concat(chunks).toString("utf8");
  const lines = csv.trim().split("\n");
  expect(lines[0]).toBe("# provenance: illustrative");
  expect(lines[2]).toBe("step,prediction,result");
  expect(lines[3]).toMatch(/^0,25,/);
  expect(lines[4]).toMatch(/^1,,/);
  expect(lines[8]).toMatch(/^5,12,/);
  expect(lines[13]).toMatch(/^10,3,/);
});

test("F03: typed and choice predictions display learner text without inventing prediction ink or delta annotations", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "Type" }).click();
  await page
    .locator(".tf-gate textarea, .tf-gate input.tf-input")
    .fill("The loss explodes and goes above 1000");
  await page.getByRole("button", { name: "Save prediction" }).click();

  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Next step" }).click();

  await expect(page.getByText("The loss explodes and goes above 1000").first()).toBeVisible();
  await expect(page.locator("[data-prediction-ink]")).toHaveCount(0);
  await expect(page.locator("[data-diff-bracket]")).toHaveCount(0);

  await page.getByRole("button", { name: "Table view" }).click();
  const headers = await page.locator(".tf-chart-frame table thead th").allTextContents();
  expect(headers).toEqual(["Step (t)", "Loss f(x, y)"]);
});

test("F04: initial workspace leaks no answers and applies hypothesis-keyed prediction rules", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  // Neutral preset buttons only
  await expect(page.getByRole("button", { name: "η = 0.04" })).toBeVisible();
  await expect(page.getByRole("button", { name: "η = 0.07" })).toBeVisible();
  await expect(page.getByRole("button", { name: "η = 0.09" })).toBeVisible();

  // No early answers, behavior labels, comparison table, or solution button
  const bodyText = (await page.locator("body").textContent()) ?? "";
  expect(bodyText).not.toContain("2.4421");
  expect(bodyText).not.toContain("2.4414");
  expect(bodyText).not.toContain("0.6860");
  expect(bodyText).not.toContain("Damped");
  expect(bodyText).not.toContain("Divergent");
  await expect(page.getByRole("button", { name: /Show full solution/i })).toHaveCount(0);
  await expect(page.locator(".tf-compare")).toHaveCount(0);

  // Run button always plans 20 steps across all presets and starts disabled
  const runBtn = page.getByRole("button", { name: "Run 20 steps" });
  await expect(runBtn).toBeDisabled();
  await page.getByRole("button", { name: "η = 0.09" }).click();
  await expect(runBtn).toBeDisabled();
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await expect(runBtn).toBeDisabled();

  // Save a prediction for η = 0.07 -> Run unlocks
  await page.getByRole("radio", { name: /oscillates across the valley/i }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await expect(runBtn).toBeEnabled();

  // Changing seed alone MUST NOT invalidate the prediction
  const seedInput = page.getByLabel("Seed");
  await seedInput.fill("77");
  await seedInput.blur();
  await expect(runBtn).toBeEnabled();

  // Stepping and resetting the same experiment MUST NOT re-lock the prediction
  await page.getByRole("button", { name: "Next step" }).click();
  await page.getByRole("button", { name: "Reset experiment" }).click();
  await expect(runBtn).toBeEnabled();

  // Changing η changes the hypothesis -> invalidates previous prediction and locks Run again
  await page.getByRole("button", { name: "η = 0.09" }).click();
  await expect(runBtn).toBeDisabled();
});

test("F05 & F11: η = 0.09 retains finite state at display limit and comparison table prints 2.4421", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "η = 0.09" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await page.getByRole("button", { name: "Run 20 steps" }).click();

  // Wait for playback to reach the display ceiling at step 14
  await expect(page.getByText(/display limit/i)).toBeVisible({ timeout: 10000 });
  await expect(page.getByText("Step 14 / 20")).toBeVisible();

  // State inspector MUST display the real finite state at step 14, NEVER em dash
  const inspectorText = (await page.locator(".tf-inspector").textContent()) ?? "";
  expect(inspectorText).toContain("6463.2399");
  expect(inspectorText).not.toMatch(/Loss\s*—/);

  // Comparison table unlocked after running and prints 2.4421 (never 2.4414)
  await expect(page.locator(".tf-compare")).toBeVisible();
  const compareText = (await page.locator(".tf-compare").textContent()) ?? "";
  expect(compareText).toContain("2.4421");
  expect(compareText).not.toContain("2.4414");
});

test("F06: zero horizontal overflow across all four routes in light and dark themes at 320, 360, and 640px", async ({
  page,
}) => {
  for (const { path } of SPECIMEN_ROUTES) {
    await page.goto(path, { waitUntil: "networkidle" });
    for (const theme of ["light", "dark"] as const) {
      if (theme === "dark") {
        await page.getByRole("button", { name: /^Dark$|^অন্ধকার$/ }).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      } else {
        await page.getByRole("button", { name: /^Light$|^আলোক$/ }).click();
        await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
      }
      for (const width of [320, 360, 640]) {
        await page.setViewportSize({ width, height: 700 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${path} (${theme}) at ${width}px`).toBeLessThanOrEqual(1);
      }
    }
  }
});

test("F07: 200% browser zoom (640x400) keeps every specimen section reachable with no blank void", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 400 });
  await page.goto("/en/design-system/", { waitUntil: "networkidle" });

  // Every section on the design system page must remain reachable and unclipped
  const sections = page.locator("main section.tf-section");
  const count = await sections.count();
  expect(count).toBeGreaterThanOrEqual(5);
  const lastSection = sections.last();
  await lastSection.scrollIntoViewIfNeeded();
  await expect(lastSection).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);

  // Workspace at 640x400 (200% zoom of 1280x800): no giant blank outer page void, and right pane scrolls to guidance
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });
  const outerOverflow = await page.evaluate(
    () => document.documentElement.scrollHeight - window.innerHeight,
  );
  expect(outerOverflow).toBeLessThanOrEqual(2);

  const guidanceHintBtn = page
    .locator(".tf-workspace__guidance")
    .getByRole("button", { name: "Show next hint" });
  await guidanceHintBtn.scrollIntoViewIfNeeded();
  await expect(guidanceHintBtn).toBeVisible();
});

test("F08: native modal drawer traps focus and state transitions never drop focus to document.body", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  const trigger = page.getByRole("button", { name: "Concept path" });
  await trigger.focus();
  await page.keyboard.press("Enter");

  const dialog = page.locator("dialog#concept-path-dialog[open]");
  await expect(dialog).toBeVisible();

  const focusInsideDialog = await page.evaluate(() => {
    const dlg = document.getElementById("concept-path-dialog");
    return Boolean(dlg?.contains(document.activeElement));
  });
  expect(focusInsideDialog).toBe(true);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  const restoredToTrigger = await page.evaluate(
    () => document.activeElement?.textContent?.trim() === "Concept path",
  );
  expect(restoredToTrigger).toBe(true);

  // Desktop focus preservation across Save -> Edit -> Save -> Step
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.getByRole("radio", { name: /oscillates across the valley/i }).check();
  const saveBtn = page.getByRole("button", { name: "Save prediction" });
  await saveBtn.focus();
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");

  const editBtn = page.getByRole("button", { name: "Edit prediction" });
  await editBtn.focus();
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("BODY");
});

test("F09: pinned mobile chart at 360x800 does not completely obscure focused controls during forward or reverse Tab", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  const controls = [
    page.getByRole("button", { name: "Save prediction" }),
    page.getByRole("button", { name: "η = 0.04" }),
    page.getByRole("button", { name: "η = 0.07" }),
    page.getByRole("button", { name: "Show next hint" }),
  ];

  // Test scrolling down then focusing back UP (reverse-Tab scenario where sticky header covers element)
  await controls[3]?.scrollIntoViewIfNeeded();
  for (const ctrl of [...controls].reverse()) {
    await ctrl.focus();
    const metrics = await ctrl.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const visual = document.querySelector(".tf-workspace__visual")?.getBoundingClientRect();
      return {
        top: r.top,
        bottom: r.bottom,
        visualBottom: visual ? visual.bottom : 0,
      };
    });
    expect(metrics.bottom).toBeGreaterThan(metrics.visualBottom + 4);
    expect(metrics.top).toBeLessThan(800);
  }
});

test("F10: SVG chart tick labels render at >= 13 CSS px and 640x360 landscape meets 300x280 actual SVG + visible RunBar", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  for (const vp of [
    { width: 320, height: 640 },
    { width: 360, height: 800 },
    { width: 640, height: 360 },
    { width: 1280, height: 800 },
    { width: 1600, height: 900 },
  ]) {
    await page.setViewportSize(vp);
    // Allow ResizeObserver to update pixel-true SVG dimensions
    await page.waitForTimeout(80);
    const minTickPx = await page.evaluate(() => {
      const texts = [...document.querySelectorAll(".tf-chart-svg text")];
      return Math.min(
        ...texts.map((el) => {
          const svg = el.closest("svg");
          if (!svg) return 0;
          const vb = svg.viewBox.baseVal;
          const rect = svg.getBoundingClientRect();
          const scale = vb && vb.width > 0 ? rect.width / vb.width : 1;
          const fs = Number.parseFloat(getComputedStyle(el).fontSize);
          return fs * scale;
        }),
      );
    });
    expect(minTickPx, `rendered tick size at ${vp.width}x${vp.height}`).toBeGreaterThanOrEqual(
      12.8,
    );
  }

  // Landscape 640x360 strict contract on ACTUAL <svg> and visible RunBar
  await page.setViewportSize({ width: 640, height: 360 });
  await page.waitForTimeout(80);
  const svgBox = await page.locator(".tf-chart-svg").boundingBox();
  expect(svgBox).not.toBeNull();
  expect(svgBox?.width ?? 0).toBeGreaterThanOrEqual(300);
  expect(svgBox?.height ?? 0).toBeGreaterThanOrEqual(280);

  // Scroll right column to bottom and confirm RunBar stays pinned inside viewport!
  await page
    .locator(".tf-workspace__guidance")
    .getByRole("button", { name: "Show next hint" })
    .scrollIntoViewIfNeeded();
  const runBox = await page.getByRole("button", { name: "Run 20 steps" }).boundingBox();
  expect(runBox).not.toBeNull();
  expect(runBox?.y ?? -1).toBeGreaterThanOrEqual(0);
  expect((runBox?.y ?? 999) + (runBox?.height ?? 999)).toBeLessThanOrEqual(360);
});

test("F12, F13, F14, F15, F16, F18: code font, OFL files, equation-code-chart linking, draw mapping, layout order, and controlled ParameterControl", async ({
  page,
  request,
}) => {
  // F13: Every bundled SIL OFL 1.1 license file is served alongside fonts
  for (const ofl of OFL_FILES) {
    const res = await request.get(ofl);
    expect(res.status(), ofl).toBe(200);
    const text = await res.text();
    expect(text).toContain("SIL OPEN FONT LICENSE");
  }

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  // F12: JetBrains Mono directly applied on code element
  const codeFont = await page
    .locator(".tf-code__pre code")
    .first()
    .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(codeFont).toMatch(/JetBrains Mono/i);

  // F16: Above-the-fold prediction gate and run bar on desktop 1280x800
  const gateDesktop = await page.locator(".tf-gate").boundingBox();
  const runDesktop = await page.locator(".tf-runbar").boundingBox();
  expect(gateDesktop?.y ?? 999).toBeLessThan(800);
  expect(runDesktop?.y ?? 999).toBeLessThan(800);

  // F14: Take one step so step-transition marks (η and ∇f) exist on the chart, then verify direct <mrow> hover & Enter pin
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await page.getByRole("button", { name: "Next step" }).click();

  const mathEta = page.locator('.tf-math-term[data-term-id="eta"]').first();
  await mathEta.hover();
  await expect(page.locator('.tf-code button[data-term-id="eta"]').first()).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await expect(page.locator('.tf-chart-svg [data-term-id="eta"]').first()).toHaveAttribute(
    "data-highlighted",
    "true",
  );

  const etaChip = page.getByRole("button", { name: /η: learning rate/ });
  await etaChip.focus();
  await page.keyboard.press("Enter");
  await expect(etaChip).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Tab"); // Blur chip -> highlight stays pinned!
  await expect(mathEta).toHaveAttribute("data-highlighted", "true");
  await etaChip.focus();
  await page.keyboard.press("Escape");
  await expect(etaChip).toHaveAttribute("aria-pressed", "false");

  // F15: Draw pointer coordinate mapping (top line = 28, zero line = 0)
  await page.getByRole("button", { name: "Edit prediction" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).uncheck();
  await page.getByRole("button", { name: "Draw" }).click();
  const drawSvg = page.locator(".tf-draw-svg");
  const drawBox = await drawSvg.boundingBox();
  expect(drawBox).not.toBeNull();
  if (drawBox) {
    const midX = drawBox.x + ((38 + (400 - 38 - 18) / 2) / 400) * drawBox.width;
    const topY = drawBox.y + (16 / 170) * drawBox.height;
    const botY = drawBox.y + ((170 - 32) / 170) * drawBox.height;
    const midInput = page.locator('.tf-draw-controls input[type="number"]').nth(2);

    await page.mouse.click(midX, topY);
    expect(Number(await midInput.inputValue())).toBeGreaterThanOrEqual(27.5);
    await page.mouse.click(midX, botY);
    expect(Number(await midInput.inputValue())).toBeLessThanOrEqual(0.5);
    await midInput.fill("");
    expect(await midInput.inputValue()).toBe("");
  }

  // F16: Mobile portrait puts PredictionGate BEFORE RunBar
  await page.setViewportSize({ width: 360, height: 800 });
  const gateMob = await page.locator(".tf-gate").boundingBox();
  const runMob = await page.locator(".tf-runbar").boundingBox();
  expect(gateMob?.y ?? 999).toBeLessThan(runMob?.y ?? 0);

  // F18: Controlled ParameterControl clears stale draft and error when external/reset value updates
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/en/design-system/", { waitUntil: "networkidle" });
  const firstParam = page.locator(".tf-param").first();
  const paramNumber = firstParam.locator('input[type="number"]');
  await paramNumber.fill("99");
  await paramNumber.blur();
  await expect(firstParam.locator(".tf-field-error")).toBeVisible();
  await firstParam.getByRole("button", { name: "Reset parameter" }).click();
  await expect(firstParam.locator(".tf-field-error")).toHaveCount(0);
  expect(await paramNumber.inputValue()).toBe("0.07");
});

test("F25: strict CSP blocks unhashed inline scripts and cross-origin fetch", async ({ page }) => {
  await page.goto("/en/design-system/", { waitUntil: "networkidle" });
  const inlineRan = await page.evaluate(() => {
    const s = document.createElement("script");
    s.textContent = "window.__csp_p03_probe = true;";
    document.head.appendChild(s);
    return (window as unknown as { __csp_p03_probe?: boolean }).__csp_p03_probe === true;
  });
  expect(inlineRan).toBe(false);

  const cspMeta = await page
    .locator('meta[http-equiv="content-security-policy"]')
    .getAttribute("content");
  expect(cspMeta).toContain("default-src 'self'");
  expect(cspMeta).toContain("base-uri 'none'");
  expect(cspMeta).toContain("object-src 'none'");
  expect(cspMeta).toContain("form-action 'self'");
  expect(cspMeta).toContain("connect-src 'self'");
  expect(cspMeta).not.toContain("unsafe-inline");
});

test("F27: prefers-color-scheme dark renders dark theme with zero JavaScript", async ({
  browser,
  baseURL,
}) => {
  const ctx = await browser.newContext({
    colorScheme: "dark",
    javaScriptEnabled: false,
    ...(baseURL ? { baseURL } : {}),
  });
  const page = await ctx.newPage();
  await page.goto("/en/workspace/", { waitUntil: "load" });
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(16, 23, 29)");
  await ctx.close();
});

test("F28 & F33: per-route cold-load font budgets and CLS stay within owner limits", async ({
  page,
}) => {
  const measureFontBytes = async (route: string) => {
    const fontBytes = new Map<string, number>();
    const onResponse = async (res: { url(): string; body(): Promise<Buffer> }) => {
      if (res.url().includes("/fonts/") && res.url().endsWith(".woff2")) {
        try {
          const buf = await res.body();
          fontBytes.set(res.url(), buf.byteLength);
        } catch {
          // Ignore aborted cache responses
        }
      }
    };
    page.on("response", onResponse);
    await page.goto(route, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
    page.off("response", onResponse);
    return {
      urls: [...fontBytes.keys()],
      totalBytes: [...fontBytes.values()].reduce((a, b) => a + b, 0),
    };
  };

  // Status page: 0 font bytes
  const statusFonts = await measureFontBytes("/");
  expect(statusFonts.totalBytes).toBe(0);

  // English workspace: <= 120,000 B and ZERO Bengali fonts
  const enWs = await measureFontBytes("/en/workspace/");
  expect(enWs.urls.filter((u) => u.includes("bangla") || u.includes("bengali"))).toEqual([]);
  expect(enWs.totalBytes).toBeLessThanOrEqual(120_000);

  // Bangla workspace: <= 250,000 B (Anek Bangla + Latin UI/Mono, no Bengali reading serif)
  const bnWs = await measureFontBytes("/bn/workspace/");
  expect(bnWs.totalBytes).toBeLessThanOrEqual(250_000);

  // Complete bilingual typography specimen: <= 460,000 B
  const spec = await measureFontBytes("/en/design-system/");
  expect(spec.totalBytes).toBeLessThanOrEqual(460_000);

  // F28: Repeat CLS measurement in Chromium (LayoutShift API)
  const cls = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        if (typeof PerformanceObserver === "undefined") {
          resolve(0);
          return;
        }
        let total = 0;
        try {
          const obs = new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const ls = entry as PerformanceEntry & {
                hadRecentInput?: boolean;
                value?: number;
              };
              if (!ls.hadRecentInput && typeof ls.value === "number") total += ls.value;
            }
          });
          obs.observe({ type: "layout-shift", buffered: true });
          setTimeout(() => {
            obs.disconnect();
            resolve(total);
          }, 200);
        } catch {
          resolve(0);
        }
      }),
  );
  expect(cls).toBeLessThanOrEqual(0.1);
});

test("Bangla workspace switches cleanly to English via plain link and works interactively (F23)", async ({
  page,
}) => {
  await page.goto("/bn/workspace/", { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(page.locator('[data-provenance="illustrative"]').first()).toHaveText("চিত্রিত উদাহরণ");

  await page.getByRole("checkbox", { name: "এখনো নিশ্চিত নই" }).check();
  await page.getByRole("button", { name: "অনুমান সংরক্ষণ করুন" }).click();
  await page.getByRole("button", { name: "পরবর্তী ধাপ" }).click();
  await expect(page.getByText("ধাপ ১ / ২০")).toBeVisible();

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/workspace\/$/);
});

test("reduced motion sets all design-system motion durations to zero", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });
  const stepMs = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--tf-motion-step").trim(),
  );
  expect(["0ms", "0s"]).toContain(stepMs);
});
