import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const EN_LESSON = "/en/lessons/gradient-descent/";
const BN_LESSON = "/bn/lessons/gradient-descent/";

const REQUIRED_STATIC_HEADERS: ReadonlyArray<readonly [string, string]> = [
  ["x-content-type-options", "nosniff"],
  ["x-frame-options", "DENY"],
  ["referrer-policy", "no-referrer"],
  ["permissions-policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()"],
  ["cross-origin-opener-policy", "same-origin"],
  ["cross-origin-resource-policy", "same-origin"],
];

function parseRgb(color: string): [number, number, number] {
  const m = color.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (!m) return [0, 0, 0];
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(parseRgb(fg));
  const l2 = relativeLuminance(parseRgb(bg));
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return (hi + 0.05) / (lo + 0.05);
}

test.describe("P04 production security headers and specimen exclusion", () => {
  test("excludes development specimen routes and _headers from production with HTTP 404", async ({
    request,
  }) => {
    for (const forbidden of [
      "/en/design-system/",
      "/bn/design-system/",
      "/en/workspace/",
      "/bn/workspace/",
      "/_headers",
    ]) {
      const res = await request.get(forbidden);
      expect(res.status(), `${forbidden} must not be published in production`).toBe(404);
      const csp = res.headers()["content-security-policy"] ?? "";
      expect(csp).toContain("frame-ancestors 'none'");
    }
  });

  test("emits strict HTTP security response headers on every public route", async ({ request }) => {
    for (const route of ["/", "/404.html", EN_LESSON, BN_LESSON]) {
      const res = await request.get(route);
      expect(res.status(), `${route} should return 200`).toBe(200);
      const headers = res.headers();
      for (const [name, expected] of REQUIRED_STATIC_HEADERS) {
        expect(headers[name], `${route} missing ${name}`).toBe(expected);
      }
      const csp = headers["content-security-policy"] ?? "";
      expect(csp).toContain("frame-ancestors 'none'");
      expect(csp).toContain("default-src 'self'");
      expect(csp).toContain("object-src 'none'");
      expect(csp).toContain("worker-src 'self'");
      expect(csp).not.toContain("'unsafe-inline'");
      expect(csp).not.toContain("'unsafe-eval'");
    }
  });

  test("enforces CSP against injected inline scripts and uses zero inline styles on class-highlighted code", async ({
    page,
    baseURL,
  }) => {
    const errors: string[] = [];
    const externalRequests: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      const url = r.url();
      if (
        !url.startsWith("data:") &&
        !url.startsWith("blob:") &&
        baseURL &&
        !url.startsWith(baseURL)
      ) {
        externalRequests.push(url);
      }
    });

    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    await expect(page.locator("code .tf-tok-keyword").first()).toBeVisible();
    await expect(page.locator("[style]")).toHaveCount(0);

    const injectedExecuted = await page.evaluate(async () => {
      const w = window as unknown as { __p04CspFlag?: boolean };
      w.__p04CspFlag = false;
      const script = document.createElement("script");
      script.textContent = "window.__p04CspFlag = true;";
      document.head.appendChild(script);
      await new Promise((r) => setTimeout(r, 50));
      return Boolean((window as unknown as { __p04CspFlag?: boolean }).__p04CspFlag);
    });
    expect(injectedExecuted).toBe(false);
    expect(externalRequests).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test.describe("P04-C02 M1-M2, M5, R2-R4, R7: single-source attempt lifecycle, non-spoiler gating, scientific explanations, and drawn-gap invariance", () => {
  test("A2 & R2 & R3: fresh EN/BN pages disclose zero spoilers (even after pre-run hints), lock transfer until substantive run + CORRECT Explain", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    // Expand every available pre-run hint and confirm ZERO 0.04 / 0.08 / 1/L / 2/L spoilers (R2)
    const nextHintBtn = page.getByRole("button", { name: "Show next hint" });
    while (await nextHintBtn.isEnabled()) {
      await nextHintBtn.click();
    }
    const hintsText = (await page.locator(".tf-hints").textContent()) ?? "";
    expect(hintsText).not.toContain("0.04");
    expect(hintsText).not.toContain("0.08");
    expect(hintsText).not.toContain("1/L");
    expect(hintsText).not.toContain("2/L");

    const enBody = (await page.locator("body").textContent()) ?? "";
    expect(enBody).not.toContain("1.171194");
    expect(enBody).not.toContain("0.003171");
    await expect(page.getByRole("button", { name: "Check answer" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);
    await expect(page.locator(".tf-transfer-panel")).toContainText(/full predicted cycle/i);

    // Fresh BN page: zero default-run spoilers, transfer exercises locked
    await page.goto(BN_LESSON, { waitUntil: "networkidle" });
    const bnBody = (await page.locator("body").textContent()) ?? "";
    expect(bnBody).not.toContain("১.১৭১১৯৪");
    expect(bnBody).not.toContain("০.০০৩১৭১");
    await expect(page.getByRole("button", { name: "উত্তর যাচাই করুন" })).toHaveCount(0);

    // Back to EN: 1-step "I don't know yet" run MUST NOT unlock full solution OR Transfer (R3/B3)
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    const stepsInput = page.getByRole("spinbutton", { name: "Planned steps" });
    await stepsInput.fill("1");
    await stepsInput.press("Enter");
    await page.getByRole("checkbox", { name: "I don't know yet" }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Run 1 steps" }).click();
    await expect(page.getByText("Step 1 / 1")).toBeVisible();
    await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Check answer" })).toHaveCount(0);

    // M1.2: Changing steps from 1 -> 20 after observation mints a fresh attempt requiring a prediction
    await stepsInput.fill("20");
    await stepsInput.press("Enter");
    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Run 20 steps" }).click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });

    // R3: Before passing Explain (and after a WRONG Explain), Transfer stays LOCKED!
    await expect(page.getByRole("button", { name: "Check answer" })).toHaveCount(0);
    const explainPanel = page.locator(".tf-explain-panel");
    await explainPanel.getByRole("radio", { name: /0 < ηL < 1/i }).check();
    await explainPanel.getByRole("button", { name: "Check explanation" }).click();
    await expect(explainPanel).toContainText(/Re-check the mechanism/i);
    await expect(page.getByRole("button", { name: "Check answer" })).toHaveCount(0);

    // Correct Explain check unlocks Transfer (and never prints doubled "Correct. Correct.")
    await explainPanel.getByRole("radio", { name: /1 < ηL < 2/i }).check();
    await explainPanel.getByRole("button", { name: "Check explanation" }).click();
    await expect(explainPanel).toContainText("Mechanism confirmed");
    const explainText = (await explainPanel.textContent()) ?? "";
    expect(explainText).not.toContain("Correct. Correct.");

    // Full solution unlocks and scopes strictly to active rate 0.07
    const showSolBtn = page.getByRole("button", { name: "Show full solution" });
    await expect(showSolBtn).toBeVisible();
    await showSolBtn.click();
    const solutionText = (await page.locator(".tf-hints__item--solution").textContent()) ?? "";
    expect(solutionText).toContain("0.07");
    expect(solutionText).not.toContain("0.04");
    expect(solutionText).not.toContain("0.08");
    expect(solutionText).not.toContain("0.09");

    // Transfer exercises unlock with non-preset Q1 and exact kernel-verified Precomputed Q2 log (A1)
    await expect(page.getByRole("button", { name: "Check answer" })).toHaveCount(2);
    const q1 = page.locator(".tf-transfer-card").first();
    await q1.getByRole("radio", { name: "η = 0.015" }).check();
    await q1.getByRole("button", { name: "Check answer" }).click();
    await expect(q1).toContainText("Correct");

    const q2 = page.locator(".tf-transfer-card").nth(1);
    await expect(q2).toContainText("Precomputed");
    await expect(q2).toContainText("scripts/verify_lesson_examples.py");
    await expect(q2).toContainText("29.8825");
    await expect(q2).toContainText("39.0894");
    await expect(q2).toContainText("54.7821");
    await expect(q2).toContainText("80.3840");
    await q2.getByRole("radio", { name: /Lower the learning rate below 2\/L/i }).check();
    await q2.getByRole("button", { name: "Check answer" }).click();
    await expect(q2).toContainText("Correct");
  });

  test("M1 (all 5 rows), R4, R7, B2, C3: single-source UI/Export agreement, Reset lock, New attempt, Exploration preservation, and no JSON live region", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });

    // M1.3: Save prediction A ("I don't know yet"), then pre-observation Edit -> B ("Steps grow larger and diverge")
    await page.getByRole("checkbox", { name: "I don't know yet" }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Edit prediction" }).click();
    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();
    // Re-selecting active surface while editing MUST keep Run locked (2c35dbe)
    await page.getByRole("button", { name: "Quadratic bowl", exact: true }).click();
    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();

    await page.getByRole("radio", { name: /Steps grow larger and diverge/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    const runBtn = page.getByRole("button", { name: "Run 20 steps" });
    await expect(runBtn).toBeEnabled();
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });

    // A3: After observation, Edit is GONE and Export MUST equal B ("grows"), matching UI 100% (M1.3)!
    await expect(page.getByRole("button", { name: "Edit prediction" })).toHaveCount(0);
    await expect(page.locator(".tf-explain-panel")).toContainText("Steps grow larger and diverge");
    await page.getByRole("button", { name: "Export JSON" }).click();

    // R7: Export JSON MUST NOT be dumped into an <output> live region
    await expect(page.locator("output[data-testid='last-exported-record']")).toHaveCount(0);
    const exportedRaw = (await page.getByTestId("last-exported-record").textContent()) ?? "";
    const exported = JSON.parse(exportedRaw) as {
      schema: string;
      mode: string;
      prediction: { value: string } | null;
      result: { steps: number; summary: { loss: number } };
    };
    expect(exported.schema).toBe("tf-experiment/1");
    expect(exported.mode).toBe("prediction");
    expect(exported.prediction?.value).toBe("grows");
    expect(exported.result.steps).toBe(20);
    expect(exported.result.summary.loss).toBeCloseTo(0.685974, 5);

    // B2: Seeking backward to step 10 preserves completed summary, Explain, and Export
    const seeker = page.getByRole("slider", { name: "Scrub computed step" });
    await seeker.fill("10");
    await expect(page.getByText("Step 10 / 20")).toBeVisible();
    await expect(page.locator(".tf-inspector")).toContainText("2.4199");
    await expect(page.locator(".tf-explain-panel")).toBeVisible();
    await expect(page.getByRole("button", { name: "Export JSON" })).toBeEnabled();

    // Complete Explain to unlock Free Exploration & Transfer
    await page
      .locator(".tf-explain-panel")
      .getByRole("radio", { name: /1 < ηL < 2/i })
      .check();
    await page
      .locator(".tf-explain-panel")
      .getByRole("button", { name: "Check explanation" })
      .click();
    await expect(page.getByRole("checkbox", { name: /Free exploration/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Check answer" })).toHaveCount(2);

    // M1.1: Press Reset experiment -> Edit prediction MUST STAY LOCKED!
    await page.getByRole("button", { name: "Reset experiment" }).click();
    await expect(page.getByText("Step 0 / 20")).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit prediction" })).toHaveCount(0);

    // M1.4: Press "New prediction attempt" -> old result disappears immediately, second run is "prediction" (NOT Exploration!)
    await page.getByRole("button", { name: /New prediction attempt/i }).click();
    await expect(page.locator(".tf-explain-panel")).toHaveCount(0);
    await expect(runBtn).toBeDisabled();
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
    await page.getByRole("button", { name: "Export JSON" }).click();
    const exported2 = JSON.parse(
      (await page.getByTestId("last-exported-record").textContent()) ?? "{}",
    ) as { mode: string; prediction: { value: string } | null };
    expect(exported2.mode).toBe("prediction");
    expect(exported2.prediction?.value).toBe("oscillates-shrinks");

    // R4: Enable Free Exploration and run the SAME settings -> preserves earlier predicted row & keeps Transfer unlocked!
    await page.getByRole("checkbox", { name: /Free exploration/i }).check();
    await page.getByRole("button", { name: "Reset experiment" }).click();
    await expect(page.getByText("Step 0 / 20")).toBeVisible();
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Check answer" })).toHaveCount(2);
    const compareRegion = page.getByRole("region", { name: "Compare completed runs (computed)" });
    await expect(compareRegion).toContainText("Predicted");
    await expect(compareRegion).toContainText("Exploration");
    await expect(compareRegion).toContainText("Oscillates across the valley");

    // M1.5 & C3: Re-import record with identical settings -> clears old view & locks until predicted
    const fileInput = page.getByLabel("Import JSON file");
    await fileInput.setInputFiles({
      name: "exported-pl04.json",
      mimeType: "application/json",
      buffer: Buffer.from(exportedRaw, "utf8"),
    });
    await expect(page.locator(".tf-explain-panel")).toHaveCount(0);
    await expect(runBtn).toBeDisabled();
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("body")).toContainText("Unverified claim from imported record");
  });

  test("M2 (live browser) & M5 (slider invariance): y0 = 0 rejects diverging explanation, and drawn-prediction gap stays invariant under slider scrub", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });

    // M5: Draw a prediction curve on default (5, 1), lr = 0.07, run 20 steps, scrub back to 0 -> gap text MUST NOT change!
    await page.getByRole("button", { name: "Draw", exact: true }).click();
    const step10Input = page.getByRole("spinbutton", { name: /Step 10/i });
    await step10Input.fill("19");
    await step10Input.press("Enter");
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Run 20 steps" }).click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });

    const compareNotice = page.locator(".tf-explain-panel .tf-notice").first();
    const feedbackAt20 = (await compareNotice.textContent()) ?? "";
    expect(feedbackAt20).toContain("step 10");
    expect(feedbackAt20).not.toContain("step 0");

    const seeker = page.getByRole("slider", { name: "Scrub computed step" });
    await seeker.fill("0");
    await expect(page.getByText("Step 0 / 20")).toBeVisible();
    const feedbackAt0 = (await compareNotice.textContent()) ?? "";
    expect(feedbackAt0).toBe(feedbackAt20);

    // M2: Switch to Quadratic y0 = 0, lr = 0.09, 60 steps -> loss falls to ~0.0002; "ηL > 2 grows" MUST be rejected!
    const y0Input = page.getByRole("spinbutton", { name: "Start y₀" });
    await y0Input.fill("0");
    await y0Input.press("Enter");
    const lrInput = page.getByRole("spinbutton", { name: "Learning rate (η)" });
    await lrInput.fill("0.09");
    await lrInput.press("Enter");
    const stepsInput = page.getByRole("spinbutton", { name: "Planned steps" });
    await stepsInput.fill("60");
    await stepsInput.press("Enter");

    await page.getByRole("button", { name: "Choose", exact: true }).click();
    await page.getByRole("radio", { name: /Steps shrink without oscillating/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Run 60 steps" }).click();
    await expect(page.getByText("Step 60 / 60")).toBeVisible({ timeout: 10_000 });

    const explainPanel = page.locator(".tf-explain-panel");
    await explainPanel.getByRole("radio", { name: /ηL > 2/i }).check();
    await explainPanel.getByRole("button", { name: "Check explanation" }).click();
    await expect(explainPanel).toContainText(/Re-check the mechanism/i);

    await explainPanel.getByRole("radio", { name: /Because y₀ = 0/i }).check();
    await explainPanel.getByRole("button", { name: "Check explanation" }).click();
    await expect(explainPanel).toContainText("Mechanism confirmed");
  });
});

test.describe("P04-C02 M3, R1, A9a-c, B5c/g, B6, Direct Manipulation: 2D geometry, arrow angles, contours, MathML, code highlighting", () => {
  test("verifies plotted SVG coordinates, <3° descent arrows across Quadratic & Saddle, 56x56 labeled contours, direct-manipulation drag, MathML, and code lines", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });

    // B5c: Native MathML renders BOTH surface formula and update rule inside <mtable>, with collapsed LaTeX toggle
    await expect(page.locator(".tf-math math mtable mtr")).toHaveCount(2);
    await expect(page.locator(".tf-math__latex")).toHaveCount(0);
    await page.getByRole("button", { name: "Show LaTeX" }).click();
    await expect(page.locator(".tf-math__latex")).toBeVisible();

    // Direct manipulation (Workstream G): clicking inside 2D contour plot updates (x0, y0)
    const pathSvg = page.locator(".tf-path-svg");
    await pathSvg.scrollIntoViewIfNeeded();
    const svgBox = await pathSvg.boundingBox();
    expect(svgBox).toBeTruthy();
    if (svgBox) {
      await page.mouse.click(svgBox.x + svgBox.width * 0.35, svgBox.y + svgBox.height * 0.35);
      await expect
        .poll(async () =>
          Number(await page.getByRole("spinbutton", { name: "Start x₀" }).inputValue()),
        )
        .not.toBe(5);
    }

    // Return to default preset Quadratic (5, 1), lr = 0.07
    await page.getByRole("button", { name: "Quadratic · η = 0.07", exact: true }).click();
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Run 20 steps" }).click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });

    // A9a-c: Parse actual SVG trajectory vertices
    const dAttr = await page.locator(".tf-path-svg path.tf-line-computed").getAttribute("d");
    expect(dAttr).toBeTruthy();
    const coords = Array.from((dAttr ?? "").matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)).map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
    }));
    expect(coords.length).toBe(21);
    const p0 = coords[0] as { x: number; y: number };
    const p1 = coords[1] as { x: number; y: number };
    const p2 = coords[2] as { x: number; y: number };
    const p20 = coords[20] as { x: number; y: number };
    expect(p0.y).toBeLessThan(p1.y - 30);
    expect(p2.y).toBeLessThan(p1.y - 25);
    expect(p0.x).toBeGreaterThan(p1.x);
    expect(p1.x).toBeGreaterThan(p2.x);
    expect(p2.x).toBeGreaterThan(p20.x + 60);

    // R1: >= 5 contour paths AND inline numeric contour labels
    expect(await page.locator(".tf-path-svg path.tf-path-contour").count()).toBeGreaterThanOrEqual(
      5,
    );
    expect(
      await page.locator(".tf-path-svg text.tf-path-contour-label").count(),
    ).toBeGreaterThanOrEqual(1);

    // B6 + A9j: Active code line for quadratic = 4
    const activeLineNum = async () =>
      Number(
        await page.locator('.tf-code__line[data-active="true"] .tf-code__ln').first().textContent(),
      );
    expect(await activeLineNum()).toBe(4);

    // Complete Explain + enable Free Exploration to verify Saddle arrow angle (< 3°) + all 4 surface code lines
    await page
      .locator(".tf-explain-panel")
      .getByRole("radio", { name: /1 < ηL < 2/i })
      .check();
    await page
      .locator(".tf-explain-panel")
      .getByRole("button", { name: "Check explanation" })
      .click();
    await page.getByRole("checkbox", { name: /Free exploration/i }).check();

    // M3: Saddle (5, 0.001) step 0 arrow MUST point left (dx < -10) and slightly UP (dy <= 0, NEVER down!)
    await page.getByRole("button", { name: "Saddle · (5, 0.001)", exact: true }).click();
    await expect(page.locator(".tf-path-svg .tf-path-grad-arrow")).toHaveCount(1);
    const arrowGeom = await page.evaluate(() => {
      const g = document.querySelector(".tf-path-svg .tf-path-grad-arrow");
      const line = g?.querySelector("line");
      if (!g || !line) return null;
      return {
        dx: Number(line.getAttribute("x2")) - Number(line.getAttribute("x1")),
        dy: Number(line.getAttribute("y2")) - Number(line.getAttribute("y1")),
        ux: Number(g.getAttribute("data-ux")),
        uy: Number(g.getAttribute("data-uy")),
      };
    });
    expect(arrowGeom).toBeTruthy();
    if (arrowGeom) {
      expect(arrowGeom.dx).toBeLessThan(-10);
      expect(arrowGeom.dy).toBeLessThanOrEqual(0.01);
      const len = Math.hypot(arrowGeom.dx, arrowGeom.dy);
      const cos = Math.min(
        1,
        Math.max(-1, (arrowGeom.dx * arrowGeom.ux + arrowGeom.dy * arrowGeom.uy) / len),
      );
      const deg = (Math.acos(cos) * 180) / Math.PI;
      expect(deg).toBeLessThan(1.0);
    }

    // Valley (line 6), Saddle (line 4), Two minima (line 5)
    await page.getByRole("button", { name: "Narrow curved valley", exact: true }).click();
    await page.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(page.getByText("Step 1 / 150")).toBeVisible();
    expect(await activeLineNum()).toBe(6);

    await page.getByRole("button", { name: "Saddle surface", exact: true }).click();
    await page.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(page.getByText("Step 1 / 150")).toBeVisible();
    expect(await activeLineNum()).toBe(4);

    await page.getByRole("button", { name: "Two minima", exact: true }).click();
    await page.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(page.getByText("Step 1 / 150")).toBeVisible();
    expect(await activeLineNum()).toBe(5);

    // A9i: Overflowing run stops at last finite step and shows "—" for non-finite
    const x0Input = page.getByRole("spinbutton", { name: "Start x₀" });
    await x0Input.fill("10");
    await x0Input.press("Enter");
    const lrInput = page.getByRole("spinbutton", { name: "Learning rate (η)" });
    await lrInput.fill("0.1");
    await lrInput.press("Enter");
    await page.getByRole("button", { name: "Run 150 steps" }).click();
    await expect(page.locator(".tf-notice--error")).toBeVisible({ timeout: 10_000 });
    const lossCard = page.locator(".tf-chart-slot--loss");
    await lossCard.getByRole("button", { name: "Table view" }).click();
    const lastLossRow = (await lossCard.locator("tbody tr").last().textContent()) ?? "";
    expect(lastLossRow).toContain("—");
    expect(lastLossRow).not.toMatch(/\b0\.0000\b/);
  });

  test("executes 500-step narrow valley preset cleanly and includes step 500 in accessible path table (C1)", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Valley · η = 0.039 (500)", exact: true }).click();
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Run 500 steps" }).click();
    await expect(page.getByText("Step 500 / 500")).toBeVisible({ timeout: 15_000 });

    const inspector = page.locator(".tf-inspector");
    await expect(inspector).toContainText("0.9997");
    await expect(inspector).toContainText("0.9994");
    await expect(inspector).toContainText("Near a local minimum");

    const pathCard = page.locator(".tf-path-chart");
    await pathCard.getByRole("button", { name: "Table view" }).click();
    await expect(pathCard.locator("tbody tr").last()).toContainText("500");
    await expect(pathCard.locator("tbody tr").last()).toContainText("0.9997");
  });
});

test.describe("P04-C01 B1: worker load failure and timeout recovery", () => {
  test("B1: blocked worker disables Run/Next step, keeps solution/Export locked, shows precomputed fallback, and recovers on retry", async ({
    page,
  }) => {
    let blockWorker = true;
    await page.route("**/pl04.worker*", async (route) => {
      if (blockWorker) {
        await route.abort("failed");
      } else {
        await route.continue();
      }
    });

    await page.goto(EN_LESSON, { waitUntil: "domcontentloaded" });
    await expect(page.locator(".tf-notice--error")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("body")).toContainText("Precomputed reference example");

    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();

    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Next step" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Export JSON" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reset experiment" })).toBeEnabled();

    blockWorker = false;
    await page.getByRole("button", { name: "Reset & retry worker" }).click();
    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeEnabled({
      timeout: 10_000,
    });
    await page.getByRole("button", { name: "Run 20 steps" }).click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
  });
});

test.describe("P04-C02 M4, R1, R5-R9, A5, A8, N1: contrast, layout ergonomics, touch targets, dense CLS sweep, keyboard order, Bangla import errors", () => {
  test("A8 & R1: 2D path axis titles (>= 4.5:1) and contours (>= 2.8:1) meet contrast in BOTH light and dark themes", async ({
    page,
  }) => {
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(EN_LESSON, { waitUntil: "networkidle" });
      const colors = await page.evaluate(() => {
        const frame = document.querySelector(".tf-path-chart") as HTMLElement | null;
        const surf = document.querySelector(".tf-path-surface-bg") as SVGElement | null;
        const contour = document.querySelector(".tf-path-contour--primary") as SVGElement | null;
        const labels = Array.from(
          document.querySelectorAll(".tf-path-svg text.tf-chart-label--ink"),
        );
        return {
          bg: frame ? getComputedStyle(frame).backgroundColor : "rgb(255, 255, 255)",
          surfBg: surf ? getComputedStyle(surf).fill : "rgb(255, 255, 255)",
          contourStroke: contour ? getComputedStyle(contour).stroke : "rgb(0, 0, 0)",
          titles: labels.map((el) => ({
            text: el.textContent?.trim() ?? "",
            fill: getComputedStyle(el).fill,
          })),
        };
      });
      expect(colors.titles.length).toBe(2);
      for (const title of colors.titles) {
        expect(contrastRatio(title.fill, colors.bg)).toBeGreaterThanOrEqual(4.5);
      }
      expect(contrastRatio(colors.contourStroke, colors.surfBg)).toBeGreaterThanOrEqual(2.8);
    }
  });

  test("R5, R6, R7, R8: desktop ergonomics (Run on screen 1, Explain in right col, early PredictionGate focus), tablet above-fold prediction, mobile 44px touch targets, and landscape tab ARIA", async ({
    browser,
    baseURL,
  }) => {
    // 1. Desktop 1280x800 ergonomics + keyboard stop <= 16 (R5, R8)
    const ctxDesk = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pDesk = await ctxDesk.newPage();
    await pDesk.goto(`${baseURL}${EN_LESSON}`, { waitUntil: "networkidle" });
    const deskCheck = await pDesk.evaluate(() => {
      const runBtn = Array.from(document.querySelectorAll("button")).find((b) =>
        /Run 20 steps/.test(b.textContent ?? ""),
      );
      const focusables = Array.from(
        document.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      return {
        runBottom: runBtn ? Math.round(runBtn.getBoundingClientRect().bottom) : 9999,
        predStop: focusables.findIndex((el) => el.closest(".tf-gate")) + 1,
      };
    });
    expect(deskCheck.runBottom).toBeLessThanOrEqual(790);
    expect(deskCheck.predStop).toBeGreaterThan(0);
    expect(deskCheck.predStop).toBeLessThanOrEqual(16);
    await ctxDesk.close();

    // 2. Tablet 768x1024: PredictionGate beside 2D path above the fold (R5)
    const ctxTab = await browser.newContext({ viewport: { width: 768, height: 1024 } });
    const pTab = await ctxTab.newPage();
    await pTab.goto(`${baseURL}${EN_LESSON}`, { waitUntil: "networkidle" });
    const gateTop = await pTab.evaluate(
      () => document.querySelector(".tf-gate")?.getBoundingClientRect().top ?? 9999,
    );
    expect(gateTop).toBeLessThan(320);
    await ctxTab.close();

    // 3. Mobile 360x800: EN & BN Predict -> Run -> Explain, unclipped 2D path, 44px touch targets (A5, R6, R7)
    for (const [route, isBn] of [
      [EN_LESSON, false],
      [BN_LESSON, true],
    ] as const) {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await ctx.newPage();
      await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });

      const mobCheck = await page.evaluate(() => {
        const v = document.querySelector(".tf-workspace__visual") as HTMLElement | null;
        const scrub = document.querySelector(".tf-seek-bar input[type='range']");
        const lr = document.querySelector(".tf-param__slider");
        return {
          position: v ? getComputedStyle(v).position : "",
          overflowY: v ? getComputedStyle(v).overflowY : "",
          scrubH: scrub ? Math.round(scrub.getBoundingClientRect().height) : 0,
          lrH: lr ? Math.round(lr.getBoundingClientRect().height) : 0,
        };
      });
      expect(mobCheck.position).toBe("static");
      expect(mobCheck.overflowY).toBe("visible");
      expect(mobCheck.scrubH).toBeGreaterThanOrEqual(44);
      expect(mobCheck.lrH).toBeGreaterThanOrEqual(44);

      await page
        .getByRole("radio", {
          name: isBn ? /একপাশ থেকে অন্যপাশে দুলবে/ : /Oscillates across the valley/i,
        })
        .check();
      await page
        .getByRole("button", { name: isBn ? "অনুমান সংরক্ষণ করুন" : "Save prediction" })
        .click();
      await page.getByRole("button", { name: isBn ? /২০টি ধাপ চালান/ : "Run 20 steps" }).click();
      await expect(page.getByText(isBn ? "ধাপ ২০ / ২০" : "Step 20 / 20")).toBeVisible({
        timeout: 10_000,
      });

      // R7: Done stage pills display non-color checkmark + sr-only label
      await expect(page.locator('.tf-stage-pill[data-stage-state="done"]').first()).toContainText(
        "✓",
      );

      const explain = page.locator(".tf-explain-panel");
      await expect(explain).toBeVisible();
      await explain.getByRole("radio", { name: isBn ? /১ < ηL < ২/ : /1 < ηL < 2/i }).check();
      await explain
        .getByRole("button", { name: isBn ? "ব্যাখ্যা যাচাই করুন" : "Check explanation" })
        .click();
      await expect(explain).toContainText(isBn ? "ব্যাখ্যা নিশ্চিত হয়েছে" : "Mechanism confirmed");
      await ctx.close();
    }

    // 4. Landscape 640x360: ARIA tab/tabpanel wiring (R7) + unclipped Loss toolbar (B5e)
    const ctxLand = await browser.newContext({ viewport: { width: 640, height: 360 } });
    const pLand = await ctxLand.newPage();
    await pLand.goto(`${baseURL}${EN_LESSON}`, { waitUntil: "networkidle" });
    const lossTab = pLand.getByRole("tab", { name: "Loss vs. step" });
    const pathTab = pLand.getByRole("tab", { name: "2D path (x, y)" });
    const lossControls = await lossTab.getAttribute("aria-controls");
    const pathControls = await pathTab.getAttribute("aria-controls");
    expect(lossControls).toBeTruthy();
    expect(pathControls).toBeTruthy();
    await expect(pLand.locator(`#${lossControls}[role="tabpanel"]`)).toHaveCount(1);
    await expect(pLand.locator(`#${pathControls}[role="tabpanel"]`)).toHaveCount(1);

    await lossTab.click();
    const tableBtn = pLand
      .locator(".tf-chart-slot--loss")
      .getByRole("button", { name: "Table view" });
    const csvBtn = pLand
      .locator(".tf-chart-slot--loss")
      .getByRole("button", { name: "Export CSV" });
    const tBox = await tableBtn.boundingBox();
    const cBox = await csvBtn.boundingBox();
    expect(tBox && tBox.x + tBox.width <= 325).toBe(true);
    expect(cBox && cBox.x + cBox.width <= 325).toBe(true);
    await pathTab.click();
    await expect(pLand.locator(".tf-path-svg")).toBeVisible();
    await ctxLand.close();
  });

  test("M4 (A7): delayed-font CLS stays <= 0.10 across 325, 348, 360, 390, 412, 535, 768, 888, 896, 1024, and 1280 px in EN and BN", async ({
    browser,
    baseURL,
    browserName,
  }) => {
    test.setTimeout(120_000);
    const widths =
      browserName === "chromium"
        ? [325, 348, 360, 390, 412, 535, 768, 888, 896, 1024, 1280]
        : [360, 768];
    for (const route of [EN_LESSON, BN_LESSON]) {
      for (const width of widths) {
        const ctx = await browser.newContext({
          viewport: { width, height: width < 640 ? 844 : width < 1024 ? 1024 : 800 },
        });
        const page = await ctx.newPage();
        await page.route("**/*.woff2", async (routeReq) => {
          await new Promise((r) => setTimeout(r, 150));
          await routeReq.continue();
        });
        await page.addInitScript(() => {
          const w = window as unknown as { __tfCls?: number };
          w.__tfCls = 0;
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                const shift = entry as unknown as { value?: number; hadRecentInput?: boolean };
                if (!shift.hadRecentInput && typeof shift.value === "number") {
                  w.__tfCls = (w.__tfCls ?? 0) + shift.value;
                }
              }
            }).observe({ type: "layout-shift", buffered: true });
          } catch {
            // Layout Instability API is Chromium-only.
          }
        });

        await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(250);
        await expect(page.locator("h1")).toBeVisible();
        if (browserName === "chromium") {
          const cls = await page.evaluate(
            () => (window as unknown as { __tfCls?: number }).__tfCls ?? 0,
          );
          expect(cls, `${route} at ${width}px delayed-font CLS=${cls}`).toBeLessThanOrEqual(0.1);
        }
        await ctx.close();
      }
    }
  });

  test("N1: keyboard Tab and Shift+Tab traversal never fully obscures focused controls at 360x800, 640x360, and 1280x800", async ({
    browser,
    baseURL,
    browserName,
  }) => {
    const tabKey = browserName === "webkit" ? "Alt+Tab" : "Tab";
    const viewports = [
      { width: 360, height: 800 },
      { width: 640, height: 360 },
      { width: 1280, height: 800 },
    ];
    for (const vp of viewports) {
      const ctx = await browser.newContext({ viewport: vp });
      const page = await ctx.newPage();
      await page.goto(`${baseURL}${EN_LESSON}`, { waitUntil: "networkidle" });

      const checkActiveFocus = async (dir: string) => {
        const check = await page.evaluate(async () => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body) return { ok: true, reason: "body" };
          if (el.classList.contains("tf-skip-link")) return { ok: true, reason: "skip" };
          const r = el.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) return { ok: true, reason: "zero" };
          const inY = r.bottom > 0 && r.top < window.innerHeight;
          const inX = r.right > 0 && r.left < window.innerWidth;
          const cx = Math.max(1, Math.min(window.innerWidth - 2, r.left + r.width / 2));
          const cy = Math.max(1, Math.min(window.innerHeight - 2, r.top + r.height / 2));
          const hit = document.elementFromPoint(cx, cy);
          const stickyAncestor = hit?.closest(
            ".tf-workspace__runbar-slot, .tf-workspace__visual",
          ) as HTMLElement | null;
          const stickyPos = stickyAncestor ? getComputedStyle(stickyAncestor).position : "static";
          const coveredBySticky =
            hit !== null &&
            hit !== el &&
            !el.contains(hit) &&
            !hit.contains(el) &&
            stickyPos === "sticky";
          return {
            ok: inY && inX && !coveredBySticky,
            tag: `${el.tagName}.${el.className}`,
            coveredBySticky,
          };
        });
        expect(
          check.ok,
          `Focused element obscured (${dir}) at ${vp.width}x${vp.height}: ${JSON.stringify(check)}`,
        ).toBe(true);
      };

      for (let i = 0; i < 35; i++) {
        await page.keyboard.press(tabKey);
        await checkActiveFocus("forward");
      }
      const reverseKey = browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab";
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press(reverseKey);
        await checkActiveFocus("reverse");
      }
      await ctx.close();
    }
  });

  test("enforces per-route cold-load font budgets (<= 120 KB EN, <= 400 KB BN) and zero cross-script waste", async ({
    browser,
    baseURL,
  }) => {
    const measureFonts = async (route: string) => {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      const loaded: Array<{ url: string; bytes: number }> = [];
      page.on("response", async (res) => {
        if (res.url().endsWith(".woff2")) {
          const body = await res.body();
          loaded.push({ url: res.url(), bytes: body.byteLength });
        }
      });
      await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });
      await ctx.close();
      return loaded;
    };

    expect(await measureFonts("/")).toEqual([]);
    const enFonts = await measureFonts(EN_LESSON);
    const enBytes = enFonts.reduce((sum, f) => sum + f.bytes, 0);
    expect(enBytes).toBeGreaterThan(0);
    expect(enBytes).toBeLessThanOrEqual(120_000);
    expect(enFonts.some((f) => f.url.includes("bangla") || f.url.includes("bengali"))).toBe(false);

    const bnFonts = await measureFonts(BN_LESSON);
    const bnBytes = bnFonts.reduce((sum, f) => sum + f.bytes, 0);
    expect(bnBytes).toBeGreaterThan(0);
    expect(bnBytes).toBeLessThanOrEqual(400_000);
    expect(
      bnFonts.some((f) => f.url.includes("anek-latin") || f.url.includes("noto-serif-var")),
    ).toBe(false);
  });

  test("has zero page-level horizontal overflow at 320, 360, 390, 430, 640, and 768 px and renders core lesson prose without JS", async ({
    browser,
    page,
    baseURL,
  }) => {
    for (const route of [EN_LESSON, BN_LESSON]) {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`${baseURL}${route}`, { waitUntil: "load" });
      await page.locator(".tf-chart-frame").first().waitFor({ state: "visible" });
      for (const width of [320, 360, 390, 430, 640, 768]) {
        await page.setViewportSize({ width, height: 800 });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        expect(overflow, `${route} at ${width}px overflowed by ${overflow}px`).toBeLessThanOrEqual(
          1,
        );
      }
    }

    const noJsCtx = await browser.newContext({ javaScriptEnabled: false });
    const noJsPage = await noJsCtx.newPage();
    for (const route of [EN_LESSON, BN_LESSON]) {
      await noJsPage.goto(`${baseURL}${route}`, { waitUntil: "domcontentloaded" });
      await expect(noJsPage.locator("h1")).toBeVisible();
      await expect(noJsPage.locator(".tf-lesson-reading")).toBeVisible();
    }
    await noJsCtx.close();
  });

  test("R9 (C2) & C3: rejects malformed, duplicate-key, prototype-pollution records in EN and pure Bangla (zero English leak)", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    const pasteBox = page.getByLabel("Or paste tf-experiment/1 JSON");
    const applyBtn = page.getByRole("button", { name: "Validate & load record" });

    await pasteBox.fill('{"schema":"tf-experiment/1","schema":"tf-experiment/1"}');
    await applyBtn.click();
    await expect(page.getByRole("alert")).toContainText(/more than once|duplicate/i);

    await pasteBox.fill(
      JSON.stringify({
        schema: "tf-experiment/1",
        lab: "PL-04",
        kernelVersion: "1.1.0",
        seed: 7,
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 },
        dataset: { kind: "none", id: "quadratic" },
        prediction: null,
        mode: "prediction",
        result: { label: "computed", end: "completed", steps: 20, summary: { loss: 0.5 } },
        environment: { userAgentFamily: "chromium" },
      }).replace('"loss":0.5', '"__proto__":1,"loss":0.5'),
    );
    await applyBtn.click();
    await expect(page.getByRole("alert")).toContainText(/not allowed|reserved|invalid/i);

    await pasteBox.fill(
      JSON.stringify({
        schema: "tf-experiment/1",
        lab: "PL-04",
        kernelVersion: "9.9.9",
        seed: 7,
        config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.04, steps: 20 },
        dataset: { kind: "none", id: "quadratic" },
        prediction: null,
        mode: "prediction",
        result: { label: "computed", end: "completed", steps: 20, summary: { loss: 2.4421 } },
        environment: { userAgentFamily: "chromium" },
      }),
    );
    await applyBtn.click();
    await expect(page.locator(".tf-record-panel")).toContainText("PL-04 v9.9.9");

    // R9: Bangla route emits pure Bangla error messages with zero English phrases
    await page.goto(BN_LESSON, { waitUntil: "networkidle" });
    const bnPaste = page.getByLabel("অথবা tf-experiment/1 JSON পেস্ট করুন");
    const bnApply = page.getByRole("button", { name: "যাচাই ও লোড করুন" });
    for (const badJson of [
      "{not-json",
      '{"schema":"tf-experiment/1","extra":1}',
      '{"schema":"tf-experiment/1","lab":"PL-04","kernelVersion":"1.1.0","seed":0,"config":{"surface":"quadratic","x0":5,"y0":1,"lr":0.07,"steps":20},"dataset":{"kind":"none","id":"quadratic"},"prediction":null,"mode":"invalid","result":{"label":"computed","end":"completed","steps":20,"summary":{"loss":0.5}},"environment":{"userAgentFamily":"chromium"}}',
    ]) {
      await bnPaste.fill(badJson);
      await bnApply.click();
      const errText = (await page.getByRole("alert").textContent()) ?? "";
      expect(errText).not.toMatch(/is not valid JSON|is not expected|must be one of/i);
      expect(errText).toMatch(/[\u0980-\u09FF]/);
    }
  });
});

test.describe("P04 automated WCAG 2.2 AA & best-practice accessibility (R7: 0 violations, 0 landmark-unique)", () => {
  test.use({ bypassCSP: true });

  for (const route of [EN_LESSON, BN_LESSON]) {
    for (const theme of ["light", "dark"] as const) {
      test(`${route} (${theme}) has zero axe WCAG 2.2 AA and best-practice violations`, async ({
        page,
      }) => {
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(route, { waitUntil: "networkidle" });
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
          .analyze();
        expect(result.violations).toEqual([]);
      });
    }
  }
});
