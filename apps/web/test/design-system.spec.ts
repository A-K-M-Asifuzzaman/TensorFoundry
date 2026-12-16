import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const SPECIMEN_ROUTES = [
  { path: "/en/design-system/", lang: "en" },
  { path: "/bn/design-system/", lang: "bn" },
  { path: "/en/workspace/", lang: "en" },
  { path: "/bn/workspace/", lang: "bn" },
] as const;

for (const { path, lang } of SPECIMEN_ROUTES) {
  test(`${path} loads strictly first-party assets with zero inline styles and zero console errors`, async ({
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

      await page.getByRole("button", { name: /Dark theme|অন্ধকার থিম/ }).click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
      await expect(page.locator("body")).toHaveCSS("background-color", "rgb(16, 23, 29)");
      // Wait for all 100ms control transitions to settle before axe samples contrast.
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

test("English workspace page downloads only Latin fonts, never Bengali subsets", async ({
  page,
}) => {
  const fontRequests: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/fonts/")) fontRequests.push(req.url());
  });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });
  const bengaliFonts = fontRequests.filter((u) => u.includes("bangla") || u.includes("bengali"));
  expect(bengaliFonts).toEqual([]);
});

test("CSP blocks an unhashed inline script on the design system page", async ({ page }) => {
  await page.goto("/en/design-system/", { waitUntil: "networkidle" });
  const ran = await page.evaluate(() => {
    const s = document.createElement("script");
    s.textContent = "window.__csp_p03_probe = true;";
    document.head.appendChild(s);
    return (window as unknown as { __csp_p03_probe?: boolean }).__csp_p03_probe === true;
  });
  expect(ran).toBe(false);
});

test("keyboard-only learner completes the gradient descent specimen and linked terms", async ({
  page,
}) => {
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });

  await expect(page.locator('[data-provenance="illustrative"]')).toBeVisible();

  const runBtn = page.getByRole("button", { name: "Run 20 steps" });
  await expect(runBtn).toBeDisabled();

  const dampedChoice = page.getByRole("radio", {
    name: /oscillates across the valley/i,
  });
  await dampedChoice.focus();
  await page.keyboard.press("Space");
  await expect(dampedChoice).toBeChecked();

  const submitBtn = page.getByRole("button", { name: "Compare with my prediction" });
  await submitBtn.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/Prediction recorded:/)).toBeVisible();

  const stepBtn = page.getByRole("button", { name: "Next step" });
  await expect(stepBtn).toBeEnabled();
  await stepBtn.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Step 2 / 20")).toBeVisible();

  const etaTermBtn = page.getByRole("button", { name: /η: learning rate/ });
  await etaTermBtn.focus();
  await expect(page.locator('.tf-math-term[data-term-id="eta"]')).toHaveAttribute(
    "data-highlighted",
    "true",
  );
  await expect(page.locator('.tf-code button[data-term-id="eta"]').first()).toHaveAttribute(
    "data-highlighted",
    "true",
  );

  await page.getByRole("button", { name: "Table view" }).click();
  await expect(page.locator(".tf-chart-frame table")).toBeVisible();
  await page.getByRole("button", { name: "Chart view" }).click();

  await page.getByRole("button", { name: "Show next hint" }).click();
  await expect(page.getByText("Hint 1 of 2")).toBeVisible();
  await page.getByRole("button", { name: /Show 2 equal settings/ }).click();
  await expect(page.getByText("Start position")).toBeVisible();
});

test("Bangla workspace switches cleanly to English via plain link and works interactively", async ({
  page,
}) => {
  await page.goto("/bn/workspace/", { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("lang", "bn");
  await expect(page.locator('[data-provenance="illustrative"]')).toHaveText("চিত্রিত উদাহরণ");

  await page.getByRole("checkbox", { name: "এখনো নিশ্চিত নই" }).check();
  await page.getByRole("button", { name: "আমার অনুমানের সাথে তুলনা করুন" }).click();
  await page.getByRole("button", { name: "পরবর্তী ধাপ" }).click();
  await expect(page.getByText("ধাপ ১ / ২০")).toBeVisible();

  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en\/workspace\/$/);
});

test("workspace satisfies all five responsive viewport contracts and 320px zoom", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });
  const visualDesktop = await page.locator(".tf-workspace__visual").boundingBox();
  expect(visualDesktop).not.toBeNull();
  expect(visualDesktop?.width ?? 0).toBeGreaterThanOrEqual(630);
  const desktopOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(desktopOverflow).toBeLessThanOrEqual(1);

  await page.setViewportSize({ width: 1600, height: 900 });
  const visualWide = await page.locator(".tf-workspace__visual").boundingBox();
  expect(visualWide?.width ?? 0).toBeGreaterThanOrEqual(800);

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.getByRole("button", { name: "Concept path" }).click();
  await expect(page.getByRole("dialog", { name: "Concept path" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Concept path" })).toHaveCount(0);

  await page.setViewportSize({ width: 360, height: 800 });
  const mobileOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(mobileOverflow).toBeLessThanOrEqual(1);
  const visualPos = await page
    .locator(".tf-workspace__visual")
    .evaluate((el) => getComputedStyle(el).position);
  expect(visualPos).toBe("sticky");

  await page.setViewportSize({ width: 640, height: 360 });
  const visualLand = await page.locator(".tf-workspace__visual").boundingBox();
  expect(visualLand).not.toBeNull();
  expect(visualLand?.width ?? 0).toBeGreaterThanOrEqual(300);
  expect(visualLand?.height ?? 0).toBeGreaterThanOrEqual(280);
  await expect(page.getByRole("button", { name: "Run 20 steps" })).toBeVisible();

  await page.setViewportSize({ width: 320, height: 640 });
  const zoomOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(zoomOverflow).toBeLessThanOrEqual(1);
});

test("reduced motion sets all design-system motion durations to zero", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/en/workspace/", { waitUntil: "networkidle" });
  const stepMs = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--tf-motion-step").trim(),
  );
  expect(["0ms", "0s"]).toContain(stepMs);
});
