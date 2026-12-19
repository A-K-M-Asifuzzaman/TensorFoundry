import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { Lab, SURFACE } from "./lesson.ts";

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

test.describe("Geometry of the path chart, formula and code", () => {
  test("arrows follow -∇f exactly, the code line follows the step, MathML has both lines", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const lab = await new Lab(page).open();
    await expect(page.locator(".tf-math math mtable mtr")).toHaveCount(2);
    await expect(page.locator(".tf-math__latex")).toHaveCount(0);
    await page.getByRole("button", { name: "Show LaTeX" }).click();
    await expect(page.locator(".tf-math__latex")).toBeVisible();

    const activeLine = async () =>
      Number(
        await page.locator('.tf-code__line[data-active="true"] .tf-code__ln').first().textContent(),
      );
    expect(await activeLine()).toBe(2);
    await lab.cycle();
    expect(await activeLine()).toBe(4);
    await lab.exploring.check();

    // The arrow in pixels must point along -∇f in pixels: the gradient of the surface, written here,
    // scaled by the axes that the page shows.
    for (const [surface, x0, y0] of [
      ["quadratic", 5, 1],
      ["saddle", 5, 0.001],
      ["saddle", -3, 2],
      ["two-minima", 1.5, -2],
      ["valley", -1, 2],
    ] as const) {
      await lab.set({ surface, x0, y0, lr: 0.01 });
      const shown = (v: number) => v.toFixed(4).replace("-", "−");
      await expect(page.locator(".tf-path-chart .tf-chart-frame__summary")).toContainText(
        `step 0: (${shown(x0)}, ${shown(y0)})`,
      );
      const { x, y } = await lab.scale();
      const [gx, gy] = (SURFACE[surface] as (typeof SURFACE)[string]).g(x0, y0);
      const line = page.locator(".tf-path-svg .tf-path-grad-arrow line");
      const [x1, y1, x2, y2] = await Promise.all(
        ["x1", "y1", "x2", "y2"].map(async (k) => Number(await line.getAttribute(k))),
      );
      const [dx, dy] = [(x2 as number) - (x1 as number), (y2 as number) - (y1 as number)];
      const [wx, wy] = [-gx / x.per, -gy / y.per];
      const cos = (dx * wx + dy * wy) / (Math.hypot(dx, dy) * Math.hypot(wx, wy));
      const angle = Math.acos(Math.min(1, cos)); // rounding can give 1 + 1e-16
      expect((angle * 180) / Math.PI, `${surface} (${x0}, ${y0})`).toBeLessThan(0.5);
    }

    // Code lines of the other surfaces, after one step.
    for (const [surface, line] of [
      ["valley", 6],
      ["saddle", 4],
      ["two-minima", 5],
    ] as const) {
      await lab.set({ surface, x0: 1.5, y0: 0.5 });
      await page.locator(".tf-runbar__controls button").nth(1).click();
      await expect(page.locator(".tf-runbar__step")).toContainText("1 /");
      expect(await activeLine(), surface).toBe(line);
    }

    // A run that overflows ends at the last finite step and says so.
    await lab.set({ surface: "two-minima", x0: 10, y0: 1, lr: 0.1, steps: 150 });
    await lab.runButton.click();
    await expect(page.locator(".tf-runbar__status--diverged")).toBeVisible({ timeout: 10_000 });
    const loss = page.locator(".tf-chart-slot--loss");
    const lossChoice = page.locator(".tf-chart-choice button").nth(1);
    if (await lossChoice.isVisible()) await lossChoice.click(); // one chart at a time below 1280 px
    await loss.getByRole("button", { name: "Table view" }).click();
    const last = (await loss.locator("tbody tr").last().textContent()) ?? "";
    expect(last).toContain("—");
    expect(last).not.toMatch(/\b0\.0000\b/);
  });

  test("500 steps in the valley end near the minimum, and the table holds step 500", async ({
    page,
  }) => {
    await new Lab(page).open();
    await page.getByRole("button", { name: "Valley · η = 0.039 (500)", exact: true }).click();
    const lab = new Lab(page);
    await lab.predict("oscillates-shrinks");
    await lab.run();
    await expect(page.locator(".tf-runbar__step")).toContainText("500 / 500");
    const inspector = page.locator(".tf-inspector");
    await expect(inspector).toContainText("Near a local minimum");
    const path = page.locator(".tf-path-chart");
    await path.getByRole("button", { name: "Table view" }).click();
    await expect(path.locator("tbody tr").last()).toContainText("500");
  });
});

test.describe("When the worker fails", () => {
  test("a blocked worker keeps Run locked, shows the example computed earlier, and recovers", async ({
    page,
  }) => {
    let block = true;
    await page.route("**/pl04.worker*", (route) =>
      block ? route.abort("failed") : route.continue(),
    );
    await page.goto(EN_LESSON, { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).toContainText("An example that was computed earlier", {
      timeout: 10_000,
    });
    const lab = new Lab(page);
    await lab.predict("oscillates-shrinks");
    await expect(lab.runButton).toBeDisabled();
    await expect(page.locator(".tf-runbar__controls button").nth(1)).toBeDisabled();
    await expect(page.getByRole("button", { name: "Export this run (JSON)" })).toBeDisabled();
    await expect(page.getByRole("button", { name: "Show full solution" })).toHaveCount(0);
    block = false;
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(lab.runButton).toBeEnabled({ timeout: 10_000 });
    await lab.run();
    await expect(page.locator(".tf-runbar__step")).toContainText("20 / 20");
  });
});

test.describe("When the worker stops answering", () => {
  test("after Pause, a second press stops the run, and Try again works", async ({ page }) => {
    // The first worker goes silent once a run starts: Pause gets no answer. A new worker answers.
    await page.addInitScript(`{
      const Real = window.Worker;
      let made = 0;
      window.Worker = class extends Real {
        constructor(...args) { super(...args); this.first = ++made === 1; this.silent = false; }
        postMessage(message, ...rest) {
          if (this.first && message && message.type === "run") this.silent = true;
          super.postMessage(message, ...rest);
        }
        set onmessage(f) { super.onmessage = f && ((e) => (this.silent ? undefined : f(e))); }
      };
    }`);
    const lab = await new Lab(page).open();
    await lab.set({ surface: "valley", x0: -2, y0: 3, lr: 0.001, steps: 500 });
    await lab.predict("shrinks");
    await lab.runButton.click();
    const pause = page.locator(".tf-runbar__controls button").first();
    await expect(pause).toHaveText("Pause");
    await pause.click(); // the worker does not answer
    await pause.click(); // so this press stops the run
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible({ timeout: 5_000 });
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(lab.runButton).toBeEnabled({ timeout: 10_000 });
    await lab.runButton.click();
    await expect(page.locator(".tf-runbar__step")).toContainText("500 / 500", { timeout: 10_000 });
  });
});

test.describe("Layout, CLS, keyboard, fonts", () => {
  test("Run is on the first screen at 1280 x 800, and the prediction near the top on a tablet", async ({
    browser,
    baseURL,
  }) => {
    for (const [viewport, check] of [
      [{ width: 1280, height: 800 }, ".tf-runbar__controls button"],
      [{ width: 820, height: 1180 }, ".tf-gate"],
      [{ width: 360, height: 800 }, ".tf-gate"],
    ] as const) {
      const context = await browser.newContext({ viewport, baseURL: baseURL as string });
      const page = await context.newPage();
      await page.goto(EN_LESSON, { waitUntil: "networkidle" });
      await expect(page.locator(check).first()).toBeInViewport();
      await context.close();
    }
  });

  test("M4 (A7): delayed-font CLS stays <= 0.10 at 16 widths from 325 to 1280 px in EN and BN", async ({
    browser,
    baseURL,
    browserName,
  }) => {
    test.setTimeout(180_000);
    const widths =
      browserName === "chromium"
        ? [325, 348, 360, 390, 412, 440, 535, 640, 768, 820, 888, 896, 1000, 1020, 1024, 1280]
        : [360, 768];
    const worst: Record<string, [number, number]> = {};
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
          const w = window as unknown as { __tfCls?: number; __tfMoved?: string[] };
          w.__tfCls = 0;
          w.__tfMoved = [];
          try {
            new PerformanceObserver((list) => {
              for (const entry of list.getEntries()) {
                const shift = entry as unknown as {
                  value?: number;
                  hadRecentInput?: boolean;
                  sources?: { node?: Element | null }[];
                };
                if (!shift.hadRecentInput && typeof shift.value === "number") {
                  w.__tfCls = (w.__tfCls ?? 0) + shift.value;
                  // What moved, so that a failure on another system can be understood.
                  for (const source of shift.sources ?? []) {
                    const name = source.node?.getAttribute?.("class") ?? source.node?.nodeName;
                    if (name) w.__tfMoved?.push(`${name} (${shift.value.toFixed(3)})`);
                  }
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
          const { cls, moved } = await page.evaluate(() => {
            const w = window as unknown as { __tfCls?: number; __tfMoved?: string[] };
            return { cls: w.__tfCls ?? 0, moved: (w.__tfMoved ?? []).slice(0, 6).join("; ") };
          });
          expect(
            cls,
            `${route} at ${width}px delayed-font CLS=${cls}: ${moved}`,
          ).toBeLessThanOrEqual(0.1);
          if (cls >= (worst[route]?.[0] ?? -1)) worst[route] = [cls, width];
        }
        await ctx.close();
      }
    }
    // The measured values, for the record of the run (the limit above is what passes or fails).
    for (const [route, [cls, width]] of Object.entries(worst))
      console.log(`CLS worst ${route}: ${cls.toFixed(4)} at ${width} px`);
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
      // The title and "Concept path" are drawn, not clipped away by their row.
      for (const sel of ["h1", ".tf-workspace__drawer-trigger"]) {
        const shown = await page
          .locator(sel)
          .first()
          .evaluate((el) => {
            if (getComputedStyle(el).display === "none") return true; // a side panel from 1280 px
            const r = el.getBoundingClientRect();
            const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
            return hit !== null && (hit === el || el.contains(hit));
          });
        expect(shown, `${sel} at ${vp.width}x${vp.height}`).toBe(true);
      }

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

  test("damaged records are refused with a message in the language of the page", async ({
    page,
  }) => {
    const lab = await new Lab(page).open();
    const good = {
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
    };
    await lab.paste('{"schema":"tf-experiment/1","schema":"tf-experiment/1"}');
    await expect(page.getByRole("alert")).toContainText("schema appears more than once");
    await lab.paste(JSON.stringify(good).replace('"loss":0.5', '"__proto__":1,"loss":0.5'));
    await expect(page.getByRole("alert")).toContainText("__proto__");
    await lab.paste(JSON.stringify({ ...good, kernelVersion: "9.9.9" }));
    await expect(page.locator(".tf-record-panel")).toContainText("PL-04 v9.9.9");
    await expect(page.locator(".tf-record-panel .tf-notice button")).toHaveCount(1);

    await lab.open("bn");
    for (const bad of [
      "{not-json",
      '{"schema":"tf-experiment/1","extra":1}',
      JSON.stringify({ ...good, mode: "x" }),
    ]) {
      await lab.paste(bad);
      const text = (await page.getByRole("alert").textContent()) ?? "";
      expect(text).not.toMatch(/is not valid JSON|is not expected|must be one of/i);
      expect(text).toMatch(/[\u0980-\u09FF]/);
    }
    await lab.paste(JSON.stringify({ ...good, mode: "x" }));
    await expect(page.getByRole("alert")).toContainText("mode");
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
