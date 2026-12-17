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

test.describe("P04-C01 A1-A4, A9, B2-B3: full Predict-to-Explain cycle, non-spoiler, immutability, export/import", () => {
  test("A2: fresh EN and BN pages disclose no default results, lock transfer exercises, and scope full solution to active rate only", async ({
    page,
  }) => {
    // Fresh EN page: zero default-run spoilers, transfer exercises locked, full solution locked
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    const enBody = (await page.locator("body").textContent()) ?? "";
    expect(enBody).not.toContain("1.171194");
    expect(enBody).not.toContain("0.003171");
    await expect(page.getByRole("button", { name: "Check answer" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);
    await expect(page.locator(".tf-transfer-panel")).toContainText(/Complete at least one/i);

    // Fresh BN page: zero default-run spoilers, transfer exercises locked
    await page.goto(BN_LESSON, { waitUntil: "networkidle" });
    const bnBody = (await page.locator("body").textContent()) ?? "";
    expect(bnBody).not.toContain("১.১৭১১৯৪");
    expect(bnBody).not.toContain("০.০০৩১৭১");
    await expect(page.getByRole("button", { name: "উত্তর যাচাই করুন" })).toHaveCount(0);

    // Back to EN: a 1-step run MUST NOT unlock full solution (B3)
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    const stepsInput = page.getByRole("spinbutton", { name: "Planned steps" });
    await stepsInput.fill("1");
    await stepsInput.press("Enter");
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Run 1 steps" }).click();
    await expect(page.getByText("Step 1 / 1")).toBeVisible();
    await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);

    // Run full 20 steps at lr = 0.07 -> full solution unlocks and mentions ONLY lr = 0.07 (never 0.04, 0.08, 0.09)
    await stepsInput.fill("20");
    await stepsInput.press("Enter");
    await page.getByRole("button", { name: "Run 20 steps" }).click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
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
    await expect(q1).toContainText("Correct.");

    const q2 = page.locator(".tf-transfer-card").nth(1);
    await expect(q2).toContainText("Precomputed");
    await expect(q2).toContainText("scripts/verify_lesson_examples.py");
    await expect(q2).toContainText("29.8825");
    await expect(q2).toContainText("39.0894");
    await expect(q2).toContainText("54.7821");
    await expect(q2).toContainText("80.3840");
    await q2.getByRole("radio", { name: /Lower the learning rate below 2\/L/i }).check();
    await q2.getByRole("button", { name: "Check answer" }).click();
    await expect(q2).toContainText("Correct.");
  });

  test("A3, A4, B2, B3, A9f-h, C3: immutable original prediction, Observe/Compare/Explain, seek-back retention, export/file-import round trip, and Reset", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });

    // B3: Saving 3 "I don't know yet" predictions WITHOUT running must NOT unlock Free Exploration
    for (const presetName of [
      "Quadratic · η = 0.07",
      "Quadratic · η = 0.04",
      "Quadratic · η = 0.085",
    ]) {
      const btn = page.getByRole("button", { name: presetName, exact: true });
      if ((await btn.getAttribute("aria-pressed")) !== "true") await btn.click();
      await page.getByRole("checkbox", { name: "I don't know yet" }).check();
      await page.getByRole("button", { name: "Save prediction" }).click();
    }
    await expect(page.getByRole("checkbox", { name: /Free exploration/i })).toHaveCount(0);

    // Switch back to lr = 0.07, edit BEFORE running (allowed), save "Steps grow larger and diverge"
    await page.getByRole("button", { name: "Quadratic · η = 0.07", exact: true }).click();
    await page.getByRole("button", { name: "Edit prediction" }).click();
    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();
    // Re-selecting active surface/preset while editing MUST keep Run locked (2c35dbe)
    await page.getByRole("button", { name: "Quadratic bowl", exact: true }).click();
    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();

    await page.getByRole("radio", { name: /Steps grow larger and diverge/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    const runBtn = page.getByRole("button", { name: "Run 20 steps" });
    await expect(runBtn).toBeEnabled();

    // Run 20 steps
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });

    // A3: After observing the result, Edit prediction is GONE; original prediction cannot be rewritten
    await expect(page.getByRole("button", { name: "Edit prediction" })).toHaveCount(0);
    await expect(page.locator(".tf-gate")).toContainText(/cannot be rewritten retroactively/i);

    // A4: Observe, compare & explain panel appears comparing original prediction ("Steps grow larger") vs computed evidence
    const explainPanel = page.locator(".tf-explain-panel");
    await expect(explainPanel).toBeVisible();
    await expect(explainPanel).toContainText("Steps grow larger and diverge");
    await expect(explainPanel).toContainText(/differs from the computed evidence/i);

    // B2: Seeking backward to step 10 keeps observed behaviour, Explain panel, Show full solution, and Export JSON available!
    const seeker = page.getByRole("slider", { name: "Scrub computed step" });
    await seeker.fill("10");
    await expect(page.getByText("Step 10 / 20")).toBeVisible();
    const inspector = page.locator(".tf-inspector");
    await expect(inspector).toContainText("2.4199");
    await expect(inspector).toContainText("0.0563");
    await expect(inspector).toContainText("2.9676");
    await expect(explainPanel).toBeVisible();
    await expect(page.getByRole("button", { name: "Show full solution" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Export JSON" })).toBeEnabled();

    // A4 + B3: Complete the Explain mechanism question -> unlocks Free Exploration
    await explainPanel.getByRole("radio", { name: /1 < ηL < 2/i }).check();
    await explainPanel.getByRole("button", { name: "Check explanation" }).click();
    await expect(explainPanel).toContainText("Correct.");
    const freeToggle = page.getByRole("checkbox", { name: /Free exploration/i });
    await expect(freeToggle).toBeVisible();

    // A9f + A9g: Export JSON produces valid tf-experiment/1 with mode="prediction" and original prediction ("unsure" from first gate save!)
    await page.getByRole("button", { name: "Export JSON" }).click();
    const exportedRaw = (await page.getByTestId("last-exported-record").textContent()) ?? "";
    expect(exportedRaw.length).toBeGreaterThan(50);
    const exported = JSON.parse(exportedRaw) as {
      schema: string;
      mode: string;
      prediction: { kind: string; value: string; confidence: number } | null;
      result: { steps: number; summary: { loss: number } };
    };
    expect(exported.schema).toBe("tf-experiment/1");
    expect(exported.mode).toBe("prediction");
    expect(exported.prediction?.value).toBe("unsure");
    expect(exported.result.steps).toBe(20);
    expect(exported.result.summary.loss).toBeCloseTo(0.685974, 5);

    // A3: "New prediction attempt (resets to step 0)" resets the run to step 0 before allowing a new draft
    await page.getByRole("button", { name: /New prediction attempt/i }).click();
    await expect(page.getByText("Step 0 / 20")).toBeVisible();
    await expect(explainPanel).toHaveCount(0);

    // A9h: Test Reset experiment after stepping
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".tf-path-svg path.tf-line-computed")).toHaveCount(1);
    await page.getByRole("button", { name: "Reset experiment" }).click();
    await expect(page.getByText("Step 0 / 20")).toBeVisible();
    await expect(inspector).toContainText("5.0000");
    await expect(inspector).toContainText("25.0000");
    await expect(page.locator(".tf-path-svg path.tf-line-computed")).toHaveCount(0);

    // File upload round trip + C3 unverified claim display after recomputation
    const fileInput = page.getByLabel("Import JSON file");
    await fileInput.setInputFiles({
      name: "exported-pl04.json",
      mimeType: "application/json",
      buffer: Buffer.from(exportedRaw, "utf8"),
    });
    await expect(page.locator(".tf-record-panel")).toContainText(/stays hidden until you record/i);
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator("body")).toContainText("Unverified claim from imported record");

    // B3: Enable Free Exploration -> run Two minima without prediction -> marked Exploration
    await freeToggle.check();
    await page.getByRole("button", { name: "Two minima · (−0.2, 1)", exact: true }).click();
    await expect(page.getByRole("button", { name: "Run 60 steps" })).toBeEnabled();
    await page.getByRole("button", { name: "Run 60 steps" }).click();
    await expect(page.getByText("Step 60 / 60")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".tf-stage-strip")).toContainText("Exploration");
    await page.getByRole("button", { name: "Export JSON" }).click();
    const explExported = JSON.parse(
      (await page.getByTestId("last-exported-record").textContent()) ?? "{}",
    ) as { mode: string };
    expect(explExported.mode).toBe("exploration");

    // A4: ComparisonTable includes Original prediction, Observed behaviour, and Run mode
    const compareRegion = page.getByRole("region", { name: "Compare completed runs (computed)" });
    await expect(compareRegion).toBeVisible();
    await expect(compareRegion).toContainText("Original prediction");
    await expect(compareRegion).toContainText("Observed behaviour");
    await expect(compareRegion).toContainText("Exploration");
  });
});

test.describe("P04-C01 A9a-c, A9i-j, B5c/g, B6: plotted 2D path geometry, contours, MathML, overflow & code highlighting", () => {
  test("verifies actual plotted SVG path coordinates (detects inverted Y, swapped axes, missing line), contours, gradient arrow, MathML surface formula, and per-surface code highlighting", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });

    // B5c: Native MathML renders BOTH surface formula and update rule inside <mtable>
    await expect(page.locator(".tf-math math mtable mtr")).toHaveCount(2);

    // Run default quadratic (5, 1), lr = 0.07, 20 steps
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Run 20 steps" }).click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });

    // A9a, A9b, A9c: Parse actual SVG <path class="tf-line-computed" d="..."> vertices
    const dAttr = await page.locator(".tf-path-svg path.tf-line-computed").getAttribute("d");
    expect(dAttr, "2D path line must exist and have coordinate data").toBeTruthy();
    const coords = Array.from((dAttr ?? "").matchAll(/[ML](-?[\d.]+),(-?[\d.]+)/g)).map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
    }));
    expect(coords.length).toBe(21);
    const p0 = coords[0] as { x: number; y: number }; // data (5, +1.0)
    const p1 = coords[1] as { x: number; y: number }; // data (4.65, -0.75)
    const p2 = coords[2] as { x: number; y: number }; // data (4.3245, +0.5625)
    const p20 = coords[20] as { x: number; y: number }; // data (1.1712, +0.0032)

    // Detecting inverted Y (A9a): y=+1.0 (p0) MUST be higher on screen (smaller svgY) than y=-0.75 (p1),
    // and p2 (y=+0.5625) MUST bounce back above p1 (smaller svgY than p1)
    expect(p0.y, "Step 0 (y=+1) must render above step 1 (y=-0.75)").toBeLessThan(p1.y - 40);
    expect(p2.y, "Step 2 (y=+0.5625) must bounce above step 1 (y=-0.75)").toBeLessThan(p1.y - 30);
    // Detecting swapped X/Y (A9b): x shrinks monotonically from 5 -> 4.65 -> 4.32 -> 1.17 (strictly decreasing svgX)
    expect(p0.x).toBeGreaterThan(p1.x);
    expect(p1.x).toBeGreaterThan(p2.x);
    expect(p2.x).toBeGreaterThan(p20.x + 80);

    // B5g: Level-set contours, gradient arrow, and named legend markers exist
    expect(await page.locator(".tf-path-svg line.tf-path-contour").count()).toBeGreaterThan(10);
    await expect(page.locator(".tf-path-svg .tf-path-grad-arrow")).toHaveCount(1);
    await expect(page.locator(".tf-path-chart .tf-chart-legend")).toContainText("Start");
    await expect(page.locator(".tf-path-chart .tf-chart-legend")).toContainText("Minimum");

    // B6 + A9j: Verify per-surface active code line after stepping on all 4 surfaces
    const activeLineNum = async () =>
      Number(
        await page.locator('.tf-code__line[data-active="true"] .tf-code__ln').first().textContent(),
      );
    // Quadratic update line = 4
    expect(await activeLineNum()).toBe(4);

    // Unlock Free Exploration so we can inspect valley, saddle, two-minima code lines quickly
    await page
      .locator(".tf-explain-panel")
      .getByRole("radio", { name: /1 < ηL < 2/i })
      .check();
    await page
      .locator(".tf-explain-panel")
      .getByRole("button", { name: "Check explanation" })
      .click();
    await page.getByRole("checkbox", { name: /Free exploration/i }).check();

    // Valley update line = 6
    await page.getByRole("button", { name: "Narrow curved valley", exact: true }).click();
    await page.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(page.getByText("Step 1 / 20")).toBeVisible();
    expect(await activeLineNum()).toBe(6);

    // Saddle update line = 4
    await page.getByRole("button", { name: "Saddle surface", exact: true }).click();
    await page.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(page.getByText("Step 1 / 20")).toBeVisible();
    expect(await activeLineNum()).toBe(4);

    // Two minima update line = 5
    await page.getByRole("button", { name: "Two minima", exact: true }).click();
    await page.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(page.getByText("Step 1 / 20")).toBeVisible();
    expect(await activeLineNum()).toBe(5);

    // A9i: Overflowing run (two-minima, x0 = 10, lr = 0.1) stops at last finite step and never plots 0 for non-finite
    const x0Input = page.getByRole("spinbutton", { name: "Start x₀" });
    await x0Input.fill("10");
    await x0Input.press("Enter");
    const lrInput = page.getByRole("spinbutton", { name: "Learning rate (η)" });
    await lrInput.fill("0.1");
    await lrInput.press("Enter");
    await page.getByRole("button", { name: "Run 20 steps" }).click();
    await expect(page.locator(".tf-notice--error")).toBeVisible({ timeout: 10_000 });
    const lossCard = page.locator(".tf-chart-frame").first();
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

    // C1: Path table must include step 500 (not cut off at step 199)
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

    // Save a prediction while worker is failed
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();

    // Run, Next step, Export, and Show full solution MUST all be disabled/absent when worker failed at step 0
    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Next step" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Export JSON" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Reset experiment" })).toBeEnabled();

    // Unblock worker and click "Reset & retry worker" -> recovers cleanly and runs to step 20!
    blockWorker = false;
    await page.getByRole("button", { name: "Reset & retry worker" }).click();
    await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeEnabled({
      timeout: 10_000,
    });
    await page.getByRole("button", { name: "Run 20 steps" }).click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
  });
});

test.describe("P04-C01 A5, A7, A8, B5e, N1: mobile path visibility, contrast, CLS sweep, landscape, keyboard occlusion, Bangla parity", () => {
  test("A8: 2D path chart axis titles meet WCAG AA (>= 4.5:1) contrast in BOTH light and dark themes", async ({
    page,
  }) => {
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(EN_LESSON, { waitUntil: "networkidle" });
      const colors = await page.evaluate(() => {
        const frame = document.querySelector(".tf-path-chart") as HTMLElement | null;
        const labels = Array.from(
          document.querySelectorAll(".tf-path-svg text.tf-chart-label--ink"),
        );
        const bg = frame ? getComputedStyle(frame).backgroundColor : "rgb(255, 255, 255)";
        return {
          bg,
          titles: labels.map((el) => ({
            text: el.textContent?.trim() ?? "",
            fill: getComputedStyle(el).fill,
          })),
        };
      });
      expect(colors.titles.length).toBe(2);
      for (const title of colors.titles) {
        const ratio = contrastRatio(title.fill, colors.bg);
        expect(
          ratio,
          `${theme} mode path axis title "${title.text}" contrast ${ratio.toFixed(2)}:1 < 4.5:1`,
        ).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  test("A5, A4 (mobile 360px), A9d, B5e: 2D path chart is visible without nested scrolling on phones, landscape tabs and toolbar stay unclipped, and guest completes Predict-to-Explain at 360px", async ({
    browser,
    baseURL,
  }) => {
    // 1. Mobile 360x800: EN & BN Predict -> Run -> Observe -> Explain, and 2D path chart unclipped in flow
    for (const [route, isBn] of [
      [EN_LESSON, false],
      [BN_LESSON, true],
    ] as const) {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
      const page = await ctx.newPage();
      await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });

      const visualStyle = await page.evaluate(() => {
        const v = document.querySelector(".tf-workspace__visual") as HTMLElement | null;
        if (!v) return null;
        const cs = getComputedStyle(v);
        return {
          position: cs.position,
          overflowY: cs.overflowY,
          scrollHeight: v.scrollHeight,
          clientHeight: v.clientHeight,
        };
      });
      expect(visualStyle?.position).toBe("static");
      expect(visualStyle?.overflowY).toBe("visible");

      // Complete Predict -> Run -> Observe -> Explain at 360px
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

      // Path chart SVG is fully rendered and visible in normal flow (not trapped in 42dvh box)
      const pathSvg = page.locator(".tf-path-svg");
      await pathSvg.scrollIntoViewIfNeeded();
      const box = await pathSvg.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(260);
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(200);
      await expect(page.locator(".tf-path-svg path.tf-line-computed")).toHaveCount(1);

      // Complete Explain step at 360px
      const explain = page.locator(".tf-explain-panel");
      await expect(explain).toBeVisible();
      await explain.getByRole("radio", { name: isBn ? /১ < ηL < ২/ : /1 < ηL < 2/i }).check();
      await explain
        .getByRole("button", { name: isBn ? "ব্যাখ্যা যাচাই করুন" : "Check explanation" })
        .click();
      await expect(explain).toContainText(isBn ? "সঠিক।" : "Correct.");
      await ctx.close();
    }

    // 2. Landscape 640x360: Loss/Path switcher works AND Loss chart toolbar buttons (Table view, Export CSV) stay inside viewport (B5e)
    const ctxLand = await browser.newContext({ viewport: { width: 640, height: 360 } });
    const pLand = await ctxLand.newPage();
    await pLand.goto(`${baseURL}${EN_LESSON}`, { waitUntil: "networkidle" });
    const tableBtn = pLand
      .locator(".tf-chart-slot--loss")
      .getByRole("button", { name: "Table view" });
    const csvBtn = pLand
      .locator(".tf-chart-slot--loss")
      .getByRole("button", { name: "Export CSV" });
    const tBox = await tableBtn.boundingBox();
    const cBox = await csvBtn.boundingBox();
    expect(tBox && tBox.x + tBox.width <= 325, "Table view clipped in landscape").toBe(true);
    expect(cBox && cBox.x + cBox.width <= 325, "Export CSV clipped in landscape").toBe(true);

    // Switch landscape tab to 2D path and verify path SVG is visible
    await pLand.getByRole("tab", { name: "2D path (x, y)" }).click();
    await expect(pLand.locator(".tf-path-svg")).toBeVisible();
    await ctxLand.close();
  });

  test("A7: layout shift stays <= 0.10 across 360, 768, 884, 888, 896, 1024, and 1280 px in EN and BN with delayed fonts", async ({
    browser,
    baseURL,
    browserName,
  }) => {
    test.setTimeout(90_000);
    const widths = browserName === "chromium" ? [360, 768, 884, 888, 896, 1024, 1280] : [360, 768];
    for (const route of [EN_LESSON, BN_LESSON]) {
      for (const width of widths) {
        const ctx = await browser.newContext({
          viewport: { width, height: width === 768 ? 1024 : 800 },
        });
        const page = await ctx.newPage();
        await page.route("**/*.woff2", async (routeReq) => {
          await new Promise((r) => setTimeout(r, 120));
          await routeReq.continue();
        });
        await page.addInitScript(() => {
          const w = window as unknown as { __tfCls?: number; __tfClsLog?: string[] };
          w.__tfCls = 0;
          w.__tfClsLog = [];
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                const shift = entry as unknown as {
                  value?: number;
                  hadRecentInput?: boolean;
                  sources?: Array<{
                    node?: Element | null;
                    previousRect?: DOMRectReadOnly;
                    currentRect?: DOMRectReadOnly;
                  }>;
                };
                if (!shift.hadRecentInput && typeof shift.value === "number") {
                  w.__tfCls = (w.__tfCls ?? 0) + shift.value;
                  const src = (shift.sources ?? [])
                    .slice(0, 3)
                    .map((s) => {
                      const tag = s.node ? `${s.node.tagName}.${s.node.className}` : "null";
                      const dy =
                        s.previousRect && s.currentRect
                          ? Math.round(s.currentRect.y - s.previousRect.y)
                          : 0;
                      return `${tag}(dy=${dy})`;
                    })
                    .join(",");
                  w.__tfClsLog?.push(`${shift.value.toFixed(4)}:[${src}]`);
                }
              }
            }).observe({ type: "layout-shift", buffered: true });
          } catch {
            // Layout Instability API is Chromium-only.
          }
        });

        await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(250);
        await expect(page.locator("h1")).toBeVisible();
        if (width === 360) {
          expect(await page.evaluate(() => window.scrollY)).toBe(0);
        }
        if (browserName === "chromium") {
          const { cls, log } = await page.evaluate(() => {
            const w = window as unknown as { __tfCls?: number; __tfClsLog?: string[] };
            return { cls: w.__tfCls ?? 0, log: (w.__tfClsLog ?? []).join(" | ") };
          });
          expect(
            cls,
            `${route} at ${width}px delayed-font CLS=${cls} exceeded 0.10 (${log})`,
          ).toBeLessThanOrEqual(0.1);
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
            rect: [
              Math.round(r.left),
              Math.round(r.top),
              Math.round(r.right),
              Math.round(r.bottom),
            ],
            coveredBySticky,
            scrollY: Math.round(window.scrollY),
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

  test("rejects malformed, duplicate-key, prototype-pollution, and out-of-range tf-experiment/1 JSON records", async ({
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
  });
});

test.describe("P04 automated WCAG 2.2 AA accessibility", () => {
  test.use({ bypassCSP: true });

  for (const route of [EN_LESSON, BN_LESSON]) {
    for (const theme of ["light", "dark"] as const) {
      test(`${route} (${theme}) has zero axe WCAG 2.2 AA violations`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        await page.goto(route, { waitUntil: "networkidle" });
        const result = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
          .analyze();
        expect(result.violations).toEqual([]);
      });
    }
  }
});
