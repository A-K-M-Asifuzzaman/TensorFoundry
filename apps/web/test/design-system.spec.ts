import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { SPECIMENS } from "../playwright.config";

test.use({ baseURL: SPECIMENS });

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

      // C7: Also verify WCAG 2.2 AA at mobile width (360x800), catching scrollable-region-focusable
      await page.setViewportSize({ width: 360, height: 800 });
      const mobileResult = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();
      expect(mobileResult.violations).toEqual([]);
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

  // C3: After running only η = 0.09, ComparisonTable must NOT leak η = 0.04 or η = 0.07 answers yet
  await expect(page.locator(".tf-compare")).toHaveCount(0);
  const bodyAfterOne = (await page.locator("body").textContent()) ?? "";
  expect(bodyAfterOne).not.toContain("2.4421");
  expect(bodyAfterOne).not.toContain("0.6860");

  // Predict η = 0.04 -> 1 step MUST NOT unlock ComparisonTable yet (R1); completing step 20 unlocks verified 2.4421
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.locator(".tf-compare")).toHaveCount(0);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Run 20 steps" }).click();
  await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 5000 });

  // After completing 0.09 (display limit) and 0.04 (step 20), ComparisonTable compares ONLY 0.04 and 0.09 (never 0.07!)
  await expect(page.locator(".tf-compare")).toBeVisible();
  const compareText = (await page.locator(".tf-compare").textContent()) ?? "";
  expect(compareText).toContain("2.4421");
  expect(compareText).not.toContain("2.4414");
  expect(compareText).not.toContain("0.6860");
});

test("C2: untouched drawing cannot be saved, switching η clears the draw pad, and editing locks Run", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  // Open Draw mode and immediately click Save without touching any point -> MUST NOT save
  await page.getByRole("button", { name: "Draw" }).click();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await expect(page.locator(".tf-gate .tf-field-error")).toBeVisible();
  await expect(page.getByText(/Prediction saved:/)).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();

  // Author a point at step 5 -> Save succeeds and Run unlocks
  const drawInputs = page.locator('.tf-draw-controls input[type="number"]');
  await drawInputs.nth(1).fill("11");
  await page.getByRole("button", { name: "Save prediction" }).click();
  await expect(page.getByText(/Prediction saved:/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeEnabled();

  // Editing a saved prediction locks Run until saved again (P03-R02 §5)
  await page.getByRole("button", { name: "Edit prediction" }).click();
  await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Next step" })).toBeDisabled();

  // P04 Commit 1 regression: re-clicking the already-selected η button while editing MUST NOT unlock Run
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await expect(page.getByRole("button", { name: "Save prediction" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Next step" })).toBeDisabled();

  await page.getByRole("button", { name: "Save prediction" }).click();
  await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeEnabled();

  // Switching η clears the draw pad for the new hypothesis (no stale step 5 = 11)
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("button", { name: "Draw" }).click();
  expect(await page.locator('.tf-draw-controls input[type="number"]').nth(1).inputValue()).toBe("");
});

test("C3: running η = 0.04 never leaks η = 0.07 results or explanations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await page.getByRole("button", { name: "Next step" }).click();

  // R1: After only 1 step, full solution MUST stay locked
  await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);

  // Complete all 20 steps -> full solution unlocks for η = 0.04 without leaking η = 0.07
  await page.getByRole("button", { name: "Run 20 steps" }).click();
  await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 5000 });
  await page.getByRole("button", { name: "Show full solution" }).click();
  const body = (await page.locator("body").textContent()) ?? "";
  expect(body).not.toContain("0.6860");
  expect(body).not.toContain("alternates sign");
  expect(body).toContain("0.96");
  await expect(page.locator(".tf-compare")).toHaveCount(0);
});

test("R1: final loss, outcomes, and comparison rows stay hidden until each experiment completes or reaches its display limit", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  // 1) Complete η = 0.04 (using reduced motion for fast completion)
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await page.getByRole("button", { name: "Run 20 steps" }).click();
  await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 5000 });

  // Restore real animation timing so Run does NOT finish instantaneously
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // 2) Predict η = 0.07 and press Run -> while incomplete (step 0 / mid-run / paused / reset), 0.6860 & solution stay hidden
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await page.getByRole("button", { name: "Run 20 steps" }).click();

  const bodyAtRunStart = (await page.locator("body").textContent()) ?? "";
  expect(bodyAtRunStart, "pressing Run on η=0.07 must not immediately reveal 0.6860").not.toContain(
    "0.6860",
  );
  await expect(page.locator(".tf-compare")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);

  // Pause mid-run (once step 1 appears) and reset unfinished experiment -> still NOT eligible
  await expect(page.getByText("Step 1 / 20")).toBeVisible({ timeout: 2000 });
  await page.getByRole("button", { name: "Pause" }).click();
  await expect(page.locator(".tf-compare")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);
  await page.getByRole("button", { name: "Reset experiment" }).click();
  await expect(page.getByText("Step 0 / 20")).toBeVisible();
  await expect(page.locator(".tf-compare")).toHaveCount(0);

  // Single Next step on η = 0.07 -> still incomplete, no 0.6860 or solution
  await page.getByRole("button", { name: "Next step" }).click();
  await expect(page.getByText("Step 1 / 20")).toBeVisible();
  const bodyAfterOneStep = (await page.locator("body").textContent()) ?? "";
  expect(bodyAfterOneStep).not.toContain("0.6860");
  await expect(page.locator(".tf-compare")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);

  // 3) Repeat with η = 0.09: 1 step & mid-run pause must NOT reveal 6463 or display-limit solution
  await page.getByRole("button", { name: "η = 0.09" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await page.getByRole("button", { name: "Next step" }).click();
  const bodyEta09Step1 = (await page.locator("body").textContent()) ?? "";
  expect(bodyEta09Step1).not.toContain("6463");
  expect(bodyEta09Step1).not.toContain("0.6860");
  await expect(page.locator(".tf-compare")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);

  // Complete η = 0.09 to its documented display limit (step 14) -> now eligible alongside completed η = 0.04 (still never 0.07!)
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Run 20 steps" }).click();
  await expect(page.getByText("Step 14 / 20")).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole("button", { name: "Show full solution" })).toBeVisible();
  await expect(page.locator(".tf-compare")).toBeVisible();
  const compare04And09 = (await page.locator(".tf-compare").textContent()) ?? "";
  expect(compare04And09).toContain("2.4421");
  expect(compare04And09).toContain("6463.24");
  expect(compare04And09).not.toContain("0.6860");

  // 4) Now complete η = 0.07 to step 20 -> 0.6860 becomes eligible and appears in ComparisonTable
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await page.getByRole("button", { name: "Run 20 steps" }).click();
  await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 5000 });
  await expect(page.getByRole("button", { name: "Show full solution" })).toBeVisible();
  const compareWith07 = (await page.locator(".tf-compare").textContent()) ?? "";
  expect(compareWith07).toContain("0.6860");
});

test("R2: unsaved prediction drafts never contaminate another hypothesis across draw, edit-switch, choice, text, confidence, and unknown", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  // 1) Save a drawing for η = 0.07 containing 11 at step 5
  await page.getByRole("button", { name: "Draw" }).click();
  const step5Input = page.locator('.tf-draw-controls input[type="number"]').nth(1);
  await step5Input.fill("11");
  await page.getByRole("button", { name: "Save prediction" }).click();
  await expect(page.getByText(/Prediction saved:/)).toBeVisible();

  // 2) Switch to η = 0.04 and draw 19 at step 5 WITHOUT saving
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("button", { name: "Draw" }).click();
  await page.locator('.tf-draw-controls input[type="number"]').nth(1).fill("19");

  // 3) Return to η = 0.07 -> must show recorded state; pressing Edit prediction MUST load 11, NEVER 19
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await expect(page.getByRole("button", { name: "Edit prediction" })).toBeVisible();
  await page.getByRole("button", { name: "Edit prediction" }).click();
  expect(
    await page.locator('.tf-draw-controls input[type="number"]').nth(1).inputValue(),
    "η=0.07 edit form must retain its saved 11, never η=0.04 unsaved 19",
  ).toBe("11");

  // 4) Switch away DURING an open edit (change step 5 to 22 without saving)
  await page.locator('.tf-draw-controls input[type="number"]').nth(1).fill("22");
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("button", { name: "Draw" }).click();
  expect(
    await page.locator('.tf-draw-controls input[type="number"]').nth(1).inputValue(),
    "η=0.04 must start empty, never inheriting η=0.07 unsaved edit 22",
  ).toBe("");

  // Returning to η = 0.07 closes the abandoned edit form and still holds saved 11
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await expect(page.getByRole("button", { name: "Edit prediction" })).toBeVisible();
  await page.getByRole("button", { name: "Edit prediction" }).click();
  expect(await page.locator('.tf-draw-controls input[type="number"]').nth(1).inputValue()).toBe(
    "11",
  );

  // 5) Equivalent draft isolation for Type, Choice, Confidence, and Unknown on η = 0.04
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("button", { name: "Type" }).click();
  await page.locator(".tf-gate").getByRole("textbox").fill("unsaved typed note for 0.04");
  await page.locator(".tf-gate select").selectOption("5");
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();

  // Switching to η = 0.07 preserves η = 0.07's saved confidence (3), unknown=false, and drawn value 11
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await expect(page.getByRole("button", { name: "Edit prediction" })).toBeVisible();
  await page.getByRole("button", { name: "Edit prediction" }).click();
  expect(await page.locator(".tf-gate select").inputValue()).toBe("3");
  await expect(page.getByRole("checkbox", { name: "I don't know yet" })).not.toBeChecked();
  expect(await page.locator('.tf-draw-controls input[type="number"]').nth(1).inputValue()).toBe(
    "11",
  );

  // Returning to η = 0.04 clears all abandoned unsaved drafts (text, choice, confidence, unknown)
  await page.getByRole("button", { name: "η = 0.04" }).click();
  expect(await page.locator(".tf-gate select").inputValue()).toBe("3");
  await expect(page.getByRole("checkbox", { name: "I don't know yet" })).not.toBeChecked();
  await page.getByRole("button", { name: "Type" }).click();
  expect(await page.locator(".tf-gate").getByRole("textbox").inputValue()).toBe("");
  await page.getByRole("button", { name: "Choose" }).click();
  await page.locator('.tf-gate input[type="radio"]').first().check();
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("button", { name: "Choose" }).click();
  await expect(page.locator('.tf-gate input[type="radio"]').first()).not.toBeChecked();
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

test("C4 (F08 regression): focus stays on an enabled control after run end, display limit, Reset, Back, last step, hints, solution, and Reset parameter", async ({
  page,
}) => {
  const assertMeaningfulFocus = async (label: string) => {
    const state = await page.evaluate(() => {
      const el = document.activeElement;
      return {
        tag: el?.tagName ?? "NONE",
        disabled:
          el instanceof HTMLButtonElement || el instanceof HTMLInputElement ? el.disabled : false,
      };
    });
    expect(state.tag, `${label} should not fall back to BODY`).not.toBe("BODY");
    expect(state.disabled, `${label} should not stay on a disabled control`).toBe(false);
  };

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  // 1. Normal run end at step 20 (η = 0.04)
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  const runBtn = page.getByRole("button", { name: "Run 20 steps" });
  await runBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 5000 });
  await assertMeaningfulFocus("normal run end");

  // 2. Reset experiment
  const resetBtn = page.getByRole("button", { name: "Reset experiment" });
  await resetBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Step 0 / 20")).toBeVisible();
  await assertMeaningfulFocus("Reset experiment");

  // 3. Back to step 0
  const stepBtn = page.getByRole("button", { name: "Next step" });
  await stepBtn.click();
  const backBtn = page.getByRole("button", { name: "Back" });
  await backBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Step 0 / 20")).toBeVisible();
  await assertMeaningfulFocus("Back to step 0");

  // 4. Display-limit run end (η = 0.09)
  await page.getByRole("button", { name: "η = 0.09" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await runBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Step 14 / 20")).toBeVisible({ timeout: 5000 });
  await assertMeaningfulFocus("display-limit run end");

  // 5. Final Next step (back 1 then step to step 14 limit)
  await backBtn.click();
  await expect(page.getByText("Step 13 / 20")).toBeVisible();
  await stepBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText("Step 14 / 20")).toBeVisible();
  await assertMeaningfulFocus("final Next step");

  // 6. Last Show next hint & Show full solution
  const nextHintBtn = page.getByRole("button", { name: "Show next hint" });
  await nextHintBtn.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await assertMeaningfulFocus("last Show next hint");

  const solutionBtn = page.getByRole("button", { name: "Show full solution" });
  await solutionBtn.focus();
  await page.keyboard.press("Enter");
  await assertMeaningfulFocus("Show full solution");

  // 7. Reset parameter on /en/design-system/
  await page.goto("/en/design-system/", { waitUntil: "networkidle" });
  const firstParam = page.locator(".tf-param").first();
  await firstParam.locator('input[type="number"]').fill("0.05");
  const resetParamBtn = firstParam.getByRole("button", { name: "Reset parameter" });
  await resetParamBtn.focus();
  await page.keyboard.press("Enter");
  await assertMeaningfulFocus("Reset parameter");
});

test("C5 (F09 complete walk): reverse keyboard traversal never hides controls behind sticky regions at 360x800, 640x360, and 640x400", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  // 1) Landscape 640x360 and 200% zoom 640x400: walk every visible focusable control in right pane in reverse
  for (const vp of [
    { width: 640, height: 360 },
    { width: 640, height: 400 },
  ]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(80);
    const selector =
      '.tf-workspace__prediction-slot button:not(:disabled), .tf-workspace__prediction-slot input:not(:disabled), .tf-workspace__prediction-slot select:not(:disabled), .tf-workspace__controls button:not(:disabled), .tf-workspace__controls input:not(:disabled), .tf-workspace__guidance button:not(:disabled), .tf-workspace__guidance [tabindex="0"]';
    const locs = page.locator(selector);
    const total = await locs.count();
    expect(total).toBeGreaterThan(10);

    // Scroll to bottom first so walking backwards mimics Shift+Tab past sticky RunBar
    await locs.nth(total - 1).scrollIntoViewIfNeeded();
    let hidden = 0;
    for (let i = total - 1; i >= 0; i--) {
      const loc = locs.nth(i);
      if (!(await loc.isVisible())) continue;
      await loc.focus();
      const visPx = await loc.evaluate((el, vh) => {
        const r = el.getBoundingClientRect();
        const bar = document.querySelector(".tf-workspace__runbar-slot")?.getBoundingClientRect();
        const topLimit = bar ? bar.bottom : 0;
        const visibleTop = Math.max(r.top, topLimit);
        const visibleBottom = Math.min(r.bottom, vh);
        return visibleBottom - visibleTop;
      }, vp.height);
      if (visPx < 4) hidden++;
    }
    expect(hidden, `hidden focused controls at ${vp.width}x${vp.height}`).toBe(0);
  }

  // 2) Portrait 360x800: walk every visible focusable control below the pinned visual in reverse
  await page.setViewportSize({ width: 360, height: 800 });
  await page.waitForTimeout(80);
  const portraitSelector =
    '.tf-workspace__prediction-slot button:not(:disabled), .tf-workspace__prediction-slot input:not(:disabled), .tf-workspace__runbar-slot button:not(:disabled), .tf-workspace__runbar-slot input:not(:disabled), .tf-workspace__controls button:not(:disabled), .tf-workspace__guidance button:not(:disabled), .tf-workspace__guidance [tabindex="0"]';
  const portraitLocs = page.locator(portraitSelector);
  const portraitCount = await portraitLocs.count();
  await portraitLocs.nth(portraitCount - 1).scrollIntoViewIfNeeded();
  let portraitHidden = 0;
  for (let i = portraitCount - 1; i >= 0; i--) {
    const loc = portraitLocs.nth(i);
    if (!(await loc.isVisible())) continue;
    await loc.focus();
    const visPx = await loc.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const visual = document.querySelector(".tf-workspace__visual")?.getBoundingClientRect();
      const topLimit = visual ? visual.bottom : 0;
      const visibleTop = Math.max(r.top, topLimit);
      const visibleBottom = Math.min(r.bottom, 800);
      return visibleBottom - visibleTop;
    });
    if (visPx < 4) portraitHidden++;
  }
  expect(portraitHidden, "hidden focused controls at 360x800").toBe(0);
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

  // C8 & P03-C03: Verify drawing-pad labels render at ~13 CSS px (never stretched > 13.5 px on tablet/wide)
  await page.getByRole("button", { name: "Draw" }).click();
  for (const vp of [
    { width: 320, height: 640 },
    { width: 360, height: 800 },
    { width: 640, height: 360 },
    { width: 1024, height: 768 },
    { width: 1280, height: 800 },
    { width: 1600, height: 900 },
  ]) {
    await page.setViewportSize(vp);
    await page.waitForTimeout(80);
    const drawMetrics = await page.evaluate(() => {
      const svg = document.querySelector<SVGSVGElement>(".tf-draw-svg");
      const texts = [...document.querySelectorAll(".tf-draw-svg text")];
      const sizes = texts.map((el) => {
        if (!svg) return 0;
        const vb = svg.viewBox.baseVal;
        const rect = svg.getBoundingClientRect();
        const scale = vb && vb.width > 0 ? rect.width / vb.width : 1;
        return Number.parseFloat(getComputedStyle(el).fontSize) * scale;
      });
      return {
        svgWidth: svg ? svg.getBoundingClientRect().width : 0,
        minPx: Math.min(...sizes),
        maxPx: Math.max(...sizes),
      };
    });
    expect(
      drawMetrics.minPx,
      `min rendered draw-pad label size at ${vp.width}x${vp.height}`,
    ).toBeGreaterThanOrEqual(12.8);
    expect(
      drawMetrics.maxPx,
      `max rendered draw-pad label size at ${vp.width}x${vp.height}`,
    ).toBeLessThanOrEqual(13.5);
    expect(
      drawMetrics.svgWidth,
      `draw-pad SVG width at ${vp.width}x${vp.height}`,
    ).toBeLessThanOrEqual(482);
  }

  // Also verify wide design-system specimen page does not stretch .tf-draw-svg beyond 480 px
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/en/design-system/", { waitUntil: "networkidle" });
  const wideDraw = await page.evaluate(() => {
    const svg = document.querySelector<SVGSVGElement>(".tf-draw-svg");
    const texts = [...document.querySelectorAll(".tf-draw-svg text")];
    const sizes = texts.map((el) => {
      if (!svg) return 0;
      const vb = svg.viewBox.baseVal;
      const rect = svg.getBoundingClientRect();
      const scale = vb && vb.width > 0 ? rect.width / vb.width : 1;
      return Number.parseFloat(getComputedStyle(el).fontSize) * scale;
    });
    return {
      svgWidth: svg ? svg.getBoundingClientRect().width : 0,
      minPx: Math.min(...sizes),
      maxPx: Math.max(...sizes),
    };
  });
  expect(wideDraw.svgWidth).toBeLessThanOrEqual(482);
  expect(wideDraw.minPx).toBeGreaterThanOrEqual(12.8);
  expect(wideDraw.maxPx).toBeLessThanOrEqual(13.5);
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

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

  // F15: Draw pointer coordinate mapping (top line = 28, zero line = 0) with pixel-true draw pad (C8)
  await page.getByRole("button", { name: "Edit prediction" }).click();
  await page.getByRole("checkbox", { name: "I don't know yet" }).uncheck();
  await page.getByRole("button", { name: "Draw" }).click();
  await page.waitForTimeout(80);
  const drawSvg = page.locator(".tf-draw-svg");
  const drawBox = await drawSvg.boundingBox();
  expect(drawBox).not.toBeNull();
  if (drawBox) {
    const plotW = drawBox.width - 42 - 18;
    const midX = drawBox.x + 42 + plotW / 2;
    const topY = drawBox.y + 18;
    const botY = drawBox.y + (drawBox.height - 34);
    const midInput = page.locator('.tf-draw-controls input[type="number"]').nth(2);

    await page.mouse.click(midX, topY);
    expect(Number(await midInput.inputValue())).toBeGreaterThanOrEqual(27.5);
    await page.mouse.click(midX, botY);
    expect(Number(await midInput.inputValue())).toBeLessThanOrEqual(0.5);
    await midInput.fill("");
    expect(await midInput.inputValue()).toBe("");
  }

  // F18 (part 2 — external PredictionGate submitted prop sync):
  // Predict η = 0.07 -> switch to η = 0.04 (gate opens) -> return to η = 0.07 (arriving submitted prop shows saved state)
  await page.getByRole("checkbox", { name: "I don't know yet" }).check();
  await page.getByRole("button", { name: "Save prediction" }).click();
  await page.getByRole("button", { name: "η = 0.04" }).click();
  await expect(page.getByRole("button", { name: "Save prediction" })).toBeVisible();
  await page.getByRole("button", { name: "η = 0.07" }).click();
  await expect(page.getByRole("button", { name: "Edit prediction" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeEnabled();

  // F16: Mobile portrait puts PredictionGate BEFORE RunBar
  await page.setViewportSize({ width: 360, height: 800 });
  const gateMob = await page.locator(".tf-gate").boundingBox();
  const runMob = await page.locator(".tf-runbar").boundingBox();
  expect(gateMob?.y ?? 999).toBeLessThan(runMob?.y ?? 0);

  // F18 (part 1 — external ParameterControl value prop clears stale draft and error WITHOUT pressing Reset)
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/en/design-system/", { waitUntil: "networkidle" });
  const firstParam = page.locator(".tf-param").first();
  const paramNumber = firstParam.locator('input[type="number"]');
  await paramNumber.fill("99");
  await paramNumber.blur();
  await expect(firstParam.locator(".tf-field-error")).toBeVisible();
  await page.getByRole("button", { name: "Apply external η = 0.04" }).click();
  await expect(firstParam.locator(".tf-field-error")).toHaveCount(0);
  expect(await paramNumber.inputValue()).toBe("0.04");
});

test("C7: MathML uses math font directly with stretchy matrix brackets and keyboard-focusable scroll areas", async ({
  page,
  browserName,
}) => {
  await page.goto("/en/design-system/", { waitUntil: "networkidle" });
  const mathMetrics = await page.evaluate(() => {
    const math = document.querySelector("math");
    const mtable = document.querySelector("mtable");
    const bracket = [...document.querySelectorAll("mo")].find(
      (el) => el.textContent?.trim() === "[",
    );
    const scrollAreas = [...document.querySelectorAll<HTMLElement>(".tf-math__scroll")];
    return {
      mathFont: math ? getComputedStyle(math).fontFamily : "",
      tableH: mtable ? mtable.getBoundingClientRect().height : 0,
      bracketH: bracket ? bracket.getBoundingClientRect().height : 0,
      allScrollFocusable: scrollAreas.length >= 4 && scrollAreas.every((s) => s.tabIndex === 0),
    };
  });
  expect(mathMetrics.mathFont).toMatch(/STIX Two Math|Cambria Math|Apple Symbols/i);
  // Chromium MathML Core stretches <mo> vertically only when an OpenType MATH font is installed
  // on the host OS (present on macOS/Windows; absent on minimal headless Ubuntu runners, whereas
  // Firefox and WebKit stretch geometrically everywhere).
  if (browserName !== "chromium" || process.platform !== "linux") {
    expect(mathMetrics.bracketH).toBeGreaterThanOrEqual(mathMetrics.tableH * 0.85);
  }
  expect(mathMetrics.allScrollFocusable).toBe(true);
});

test("C6 (F28 regression): mobile 360x800 CLS stays <= 0.10 across all four routes including Bangla workspace with delayed fonts", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.route("**/*.woff2", async (route) => {
    await new Promise((r) => setTimeout(r, 250));
    await route.continue();
  });

  for (const { path } of SPECIMEN_ROUTES) {
    await page.goto(path, { waitUntil: "networkidle" });
    await page.evaluate(() => document.fonts.ready);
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
    expect(cls, `mobile 360x800 CLS on ${path}`).toBeLessThanOrEqual(0.1);
  }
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
