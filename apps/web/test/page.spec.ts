import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { REPOSITORY, SITE_NAME } from "../site";

test("shows the title, the status, the L05 lesson links and the repository link", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page).toHaveTitle(SITE_NAME);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SITE_NAME);
  await expect(
    page.getByText(
      "In development. First interactive laboratory available: Gradient descent (L05, PL-04).",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Gradient descent (English)" })).toHaveAttribute(
    "href",
    "/en/lessons/gradient-descent/",
  );
  await expect(page.getByRole("link", { name: "গ্রেডিয়েন্ট ডিসেন্ট (বাংলা)" })).toHaveAttribute(
    "href",
    "/bn/lessons/gradient-descent/",
  );
  await expect(page.getByRole("link", { name: "Source code on GitHub" })).toHaveAttribute(
    "href",
    REPOSITORY,
  );
});

test.describe("automated accessibility checks", () => {
  // Chromium enforces the page's strict CSP against axe-core's injected runner script.
  test.use({ bypassCSP: true });

  for (const address of ["/", "/no-such-page/"])
    test(`${address} has no accessibility violation that axe can detect`, async ({
      page,
    }, info) => {
      await page.goto(address);
      const result = await new AxeBuilder({ page }).analyze();
      info.annotations.push({ type: "axe", description: `${result.passes.length} rules passed` });
      expect(result.passes.length).toBeGreaterThan(0);
      expect(result.violations).toEqual([]);
    });
});

test("an unknown address gives status 404 and a page that leads back", async ({ page }) => {
  const answer = await page.goto("/no-such-page/");
  expect(answer?.status()).toBe(404);
  await expect(page).toHaveTitle(`Page not found | ${SITE_NAME}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Page not found");
  await page.getByRole("link").press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SITE_NAME);
});

test("the links can be reached and followed with the keyboard", async ({ page, browserName }) => {
  await page.route(REPOSITORY, (route) => route.fulfill({ body: "repository" }));
  await page.goto("/");
  // Safari skips links on Tab unless the user turns that on; Option+Tab always includes them.
  const tabKey = browserName === "webkit" ? "Alt+Tab" : "Tab";
  await page.keyboard.press(tabKey);
  await expect(page.getByRole("link", { name: "Gradient descent (English)" })).toBeFocused();
  await page.keyboard.press(tabKey);
  await expect(page.getByRole("link", { name: "গ্রেডিয়েন্ট ডিসেন্ট (বাংলা)" })).toBeFocused();
  await page.keyboard.press(tabKey);
  await expect(page.getByRole("link", { name: "Source code on GitHub" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(REPOSITORY);
});

test("is one HTML file: no script, no other request, no error", async ({ page, baseURL }) => {
  const requests: string[] = [];
  const errors: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/", { waitUntil: "networkidle" });
  expect(requests.filter((url) => !url.startsWith("data:"))).toEqual([`${baseURL}/`]);
  await expect(page.locator("script, astro-island")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("works without JavaScript", async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto(`${baseURL}/`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SITE_NAME);
  await context.close();
});
