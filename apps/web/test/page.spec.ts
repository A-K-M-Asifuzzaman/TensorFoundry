import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { REPOSITORY, SITE_NAME } from "../site";

test("shows the title, the status and the repository link", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(SITE_NAME);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SITE_NAME);
  await expect(
    page.getByText("In development. No laboratories are available yet.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link")).toHaveAttribute("href", REPOSITORY);
});

test("has no accessibility violation that axe can detect", async ({ page }, info) => {
  await page.goto("/");
  const result = await new AxeBuilder({ page }).analyze();
  info.annotations.push({ type: "axe", description: `${result.passes.length} rules passed` });
  expect(result.passes.length).toBeGreaterThan(0);
  expect(result.violations).toEqual([]);
});

test("the link can be reached and followed with the keyboard", async ({ page, browserName }) => {
  await page.route(REPOSITORY, (route) => route.fulfill({ body: "repository" }));
  await page.goto("/");
  // Safari skips links on Tab unless the user turns that on; Option+Tab always includes them.
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(page.getByRole("link")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(REPOSITORY);
});

test("loads nothing from another site and logs no error", async ({ page, baseURL }) => {
  const foreign: string[] = [];
  const errors: string[] = [];
  page.on("request", (r) => {
    if (!r.url().startsWith(`${baseURL}/`)) foreign.push(r.url());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/", { waitUntil: "networkidle" });
  expect(foreign).toEqual([]);
  expect(errors).toEqual([]);
});
