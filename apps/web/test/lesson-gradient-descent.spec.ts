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
      expect(csp, `${route} CSP missing frame-ancestors 'none'`).toContain(
        "frame-ancestors 'none'",
      );
      expect(csp, `${route} CSP missing default-src 'self'`).toContain("default-src 'self'");
      expect(csp, `${route} CSP missing object-src 'none'`).toContain("object-src 'none'");
      expect(csp, `${route} CSP missing worker-src 'self'`).toContain("worker-src 'self'");
      expect(csp, `${route} CSP must not allow unsafe-inline`).not.toContain("'unsafe-inline'");
      expect(csp, `${route} CSP must not allow unsafe-eval`).not.toContain("'unsafe-eval'");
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

    // Attempt to inject an unhashed inline script; strict CSP must block execution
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

test.describe("P04 live PL-04 Web Worker computation and numerical parity", () => {
  test("computes Document 09 quadratic run in Web Worker and matches exact 10-step kernel state on seek", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });

    // Before prediction: Run is locked and outcome is not leaked
    const runBtn = page.getByRole("button", { name: "Run 20 steps" });
    await expect(runBtn).toBeDisabled();
    await expect(page.locator(".tf-compare-table")).toHaveCount(0);

    // Select a choice prediction and save it
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await expect(runBtn).toBeEnabled();

    // Run 20 steps inside the real PL-04 Web Worker
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });

    // Verify published Document 09 results: x = 1.171194, y = 0.003171, loss = 0.685974
    const inspector = page.locator(".tf-inspector");
    await expect(inspector).toContainText("1.1712");
    await expect(inspector).toContainText("0.0032");
    await expect(inspector).toContainText("0.6860");
    await expect(inspector).toContainText("Gradient flipped sign across steps while shrinking");
    await expect(inspector).toContainText("Computed");
    await expect(page.locator(".tf-compare-hint")).toBeVisible();

    // Seek back to step 10 and verify exact closed-form float64 PL-04 parity:
    // x(10) = 5 * 0.93^10 = 2.419912..., y(10) = (-0.75)^10 = 0.0563135..., loss(10) = 2.967628...
    const seeker = page.getByRole("slider", { name: "Scrub computed step" });
    await expect(seeker).toBeEnabled();
    await seeker.fill("10");
    await expect(page.getByText("Step 10 / 20")).toBeVisible();
    await expect(inspector).toContainText("2.4199");
    await expect(inspector).toContainText("0.0563");
    await expect(inspector).toContainText("2.9676");

    // Switch Loss chart to accessible table view and verify step 10 row matches kernel state
    const lossCard = page.locator(".tf-chart-frame").first();
    await lossCard.getByRole("button", { name: "Table view" }).click();
    const step10Row = lossCard.locator("tbody tr").nth(10);
    await expect(step10Row).toContainText("10");
    await expect(step10Row).toContainText("2.9676");

    // Switch 2D Path chart to accessible table view and verify step 10 (x, y) matches kernel state
    const pathCard = page.locator(".tf-chart-frame").nth(1);
    await pathCard.getByRole("button", { name: "Table view" }).click();
    const pathStep10Row = pathCard.locator("tbody tr").nth(10);
    await expect(pathStep10Row).toContainText("10");
    await expect(pathStep10Row).toContainText("2.4199");
    await expect(pathStep10Row).toContainText("0.0563");
  });

  test("executes 500-step narrow valley preset cleanly inside the Web Worker without raising PL-04 limits", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Valley · η = 0.039 (500)", exact: true }).click();

    const runBtn = page.getByRole("button", { name: "Run 500 steps" });
    await expect(runBtn).toBeDisabled();

    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await expect(runBtn).toBeEnabled();
    await runBtn.click();

    await expect(page.getByText("Step 500 / 500")).toBeVisible({ timeout: 15_000 });
    const inspector = page.locator(".tf-inspector");
    // Exact 500-step narrow valley reference: (0.99968147..., 0.99935004..., loss 5.157e-8)
    await expect(inspector).toContainText("0.9997");
    await expect(inspector).toContainText("0.9994");
    await expect(inspector).toContainText("Near a local minimum");
  });

  test("enforces prediction-without-fatigue, R1/R2 isolation, edit-lock preservation, and Free Exploration after 3 hypotheses", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });

    // Hypothesis 1: Quadratic default (lr = 0.07)
    await page.getByRole("radio", { name: /Oscillates across the valley/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    const runBtn = page.getByRole("button", { name: "Run 20 steps" });
    await expect(runBtn).toBeEnabled();

    // Editing saved prediction locks Run; re-clicking the active surface/preset MUST keep Run locked
    await page.getByRole("button", { name: "Edit prediction" }).click();
    await expect(runBtn).toBeDisabled();
    await page.getByRole("button", { name: "Quadratic bowl", exact: true }).click();
    await expect(runBtn).toBeDisabled();
    await page.getByRole("button", { name: "Quadratic · η = 0.07", exact: true }).click();
    await expect(runBtn).toBeDisabled();

    // Save again and verify changing seed does NOT invalidate prediction
    await page.getByRole("button", { name: "Save prediction" }).click();
    await expect(runBtn).toBeEnabled();
    const seedInput = page.getByRole("spinbutton", { name: "Seed" });
    await seedInput.fill("42");
    await seedInput.press("Enter");
    await expect(runBtn).toBeEnabled();

    // Complete run 1 so comparison waits for a second completed run
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".tf-compare-hint")).toBeVisible();

    // Hypothesis 2: Quadratic η = 0.04 — R1: single Step must NOT reveal completed outcome or show ComparisonTable
    await page.getByRole("button", { name: "Quadratic · η = 0.04", exact: true }).click();
    await expect(runBtn).toBeDisabled();
    await page.getByRole("radio", { name: /Steps shrink monotonically/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();
    await page.getByRole("button", { name: "Next step", exact: true }).click();
    await expect(page.getByText("Step 1 / 20")).toBeVisible();
    await expect(page.locator(".tf-inspector")).toContainText("Hidden until run ends");
    await expect(
      page.getByRole("region", { name: "Compare completed runs (computed)" }),
    ).toHaveCount(0);

    // Completing run 2 now unlocks the honest side-by-side comparison table (0.685974 vs 2.442077)
    await runBtn.click();
    await expect(page.getByText("Step 20 / 20")).toBeVisible({ timeout: 10_000 });
    const compareRegion = page.getByRole("region", { name: "Compare completed runs (computed)" });
    await expect(compareRegion).toBeVisible();
    await expect(compareRegion).toContainText("0.685974");
    await expect(compareRegion).toContainText("2.442077");

    // Hypothesis 3: Saddle preset — saving 3rd distinct hypothesis unlocks Free Exploration
    await expect(page.getByRole("checkbox", { name: /Free exploration/i })).toHaveCount(0);
    await page.getByRole("button", { name: "Saddle · (5, 0.001)", exact: true }).click();
    await page.getByRole("radio", { name: /Steps grow larger/i }).check();
    await page.getByRole("button", { name: "Save prediction" }).click();

    const freeExploreToggle = page.getByRole("checkbox", { name: /Free exploration/i });
    await expect(freeExploreToggle).toBeVisible();
    await freeExploreToggle.check();

    // Switch to a brand-new 4th hypothesis (Two minima): Run is immediately enabled in Free Exploration
    await page.getByRole("button", { name: "Two minima · (−0.2, 1)", exact: true }).click();
    await expect(page.getByRole("button", { name: "Run 60 steps" })).toBeEnabled();
  });

  test("validates imported tf-experiment/1 records, hides untrusted summaries, and rejects malformed/duplicate-key JSON", async ({
    page,
  }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    const pasteBox = page.getByLabel("Or paste tf-experiment/1 JSON");
    const applyBtn = page.getByRole("button", { name: "Validate & load record" });

    // 1. Duplicate JSON keys must be rejected
    await pasteBox.fill('{"schema":"tf-experiment/1","schema":"tf-experiment/1"}');
    await applyBtn.click();
    await expect(page.getByRole("alert")).toContainText(/more than once|duplicate/i);

    // 2. Prototype-pollution key (__proto__) must be rejected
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

    // 3. Incompatible kernel version renders read-only metadata without overwriting/running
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

    // 4. Valid record loads configuration, hides untrusted summary, and keeps Run locked until predicted
    await pasteBox.fill(
      JSON.stringify({
        schema: "tf-experiment/1",
        lab: "PL-04",
        kernelVersion: "1.1.0",
        seed: 7,
        config: { surface: "two-minima", x0: 0.2, y0: 0.5, lr: 0.08, steps: 25 },
        dataset: { kind: "none", id: "two-minima" },
        prediction: null,
        mode: "prediction",
        result: {
          label: "computed",
          end: "completed",
          steps: 25,
          summary: { loss: 0.001, behaviour: "shrinks" },
        },
        environment: { userAgentFamily: "chromium" },
      }),
    );
    await applyBtn.click();
    await expect(page.locator(".tf-record-panel")).toContainText(/hidden until you record/i);
    await expect(page.getByRole("button", { name: "Run 25 steps" })).toBeDisabled();
  });

  test("checks L05 transfer exercises interactively", async ({ page }) => {
    await page.goto(EN_LESSON, { waitUntil: "networkidle" });
    const firstQuestion = page.locator(".tf-transfer-card").first();
    await firstQuestion.getByRole("radio", { name: /η = 0\.07/i }).check();
    await firstQuestion.getByRole("button", { name: "Check answer" }).click();
    await expect(firstQuestion).toContainText("Correct.");

    const secondQuestion = page.locator(".tf-transfer-card").nth(1);
    await secondQuestion
      .getByRole("radio", { name: /Lower the learning rate below 2\/L/i })
      .check();
    await secondQuestion.getByRole("button", { name: "Check answer" }).click();
    await expect(secondQuestion).toContainText("Correct.");
  });
});

test.describe("P04 Bangla parity, font budgets, CLS, accessibility and responsive layout", () => {
  test("Bangla lesson computes live PL-04 results, formats Bengali digits, and links cleanly to English", async ({
    page,
  }) => {
    await page.goto(BN_LESSON, { waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("lang", "bn");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("গ্রেডিয়েন্ট ডিসেন্ট");

    await page.getByRole("radio", { name: /একপাশ থেকে অন্যপাশে দুলবে/ }).check();
    await page.getByRole("button", { name: "অনুমান সংরক্ষণ করুন" }).click();
    const runBtn = page.getByRole("button", { name: /২০টি ধাপ চালান/ });
    await expect(runBtn).toBeEnabled();
    await runBtn.click();

    await expect(page.getByText("ধাপ ২০ / ২০")).toBeVisible({ timeout: 10_000 });
    await expect(page.locator(".tf-inspector")).toContainText("০.৬৮৬০");

    const enLink = page.getByRole("link", { name: "English" });
    await expect(enLink).toHaveAttribute("href", EN_LESSON);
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

    const statusFonts = await measureFonts("/");
    expect(statusFonts).toEqual([]);

    const enFonts = await measureFonts(EN_LESSON);
    const enBytes = enFonts.reduce((sum, f) => sum + f.bytes, 0);
    expect(enBytes, `EN lesson font transfer ${enBytes} B exceeded 120,000 B`).toBeGreaterThan(0);
    expect(enBytes, `EN lesson font transfer ${enBytes} B exceeded 120,000 B`).toBeLessThanOrEqual(
      120_000,
    );
    expect(enFonts.some((f) => f.url.includes("bangla") || f.url.includes("bengali"))).toBe(false);

    const bnFonts = await measureFonts(BN_LESSON);
    const bnBytes = bnFonts.reduce((sum, f) => sum + f.bytes, 0);
    expect(bnBytes, `BN lesson font transfer ${bnBytes} B exceeded 400,000 B`).toBeGreaterThan(0);
    expect(bnBytes, `BN lesson font transfer ${bnBytes} B exceeded 400,000 B`).toBeLessThanOrEqual(
      400_000,
    );
    // Bangla long-reading page must NOT download Anek Latin or Latin Noto Serif
    expect(
      bnFonts.some((f) => f.url.includes("anek-latin") || f.url.includes("noto-serif-var")),
    ).toBe(false);
  });

  test("keeps mobile delayed-font CLS <= 0.10 on both English and Bangla lessons", async ({
    browser,
    baseURL,
    browserName,
  }) => {
    for (const route of [EN_LESSON, BN_LESSON]) {
      const ctx = await browser.newContext({ viewport: { width: 360, height: 800 } });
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
          // Layout Instability API is Chromium-only; non-Chromium engines still verify delayed-font load cleanly.
        }
      });

      await page.goto(`${baseURL}${route}`, { waitUntil: "networkidle" });
      await page.waitForTimeout(350);
      await expect(page.locator("h1")).toBeVisible();
      const scrollY = await page.evaluate(() => window.scrollY);
      expect(scrollY, `${route} should not auto-scroll on initial load`).toBe(0);
      if (browserName === "chromium") {
        const cls = await page.evaluate(
          () => (window as unknown as { __tfCls?: number }).__tfCls ?? 0,
        );
        expect(cls, `${route} mobile delayed-font CLS=${cls} exceeded 0.10`).toBeLessThanOrEqual(
          0.1,
        );
      }
      await ctx.close();
    }
  });

  test("has zero page-level horizontal overflow at 320, 360, and 640 px and renders core lesson prose without JS", async ({
    browser,
    page,
    baseURL,
  }) => {
    for (const route of [EN_LESSON, BN_LESSON]) {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.goto(`${baseURL}${route}`, { waitUntil: "load" });
      await page.locator(".tf-chart-frame").first().waitFor({ state: "visible" });
      for (const width of [320, 360, 640]) {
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
