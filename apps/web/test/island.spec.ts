/**
 * A laboratory as a React island, built with the configuration of the site and Astro's Content
 * Security Policy. packages/lab-ui tests the laboratory itself; this tests that it works in Astro.
 */
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import fixture from "../../../reference/fixtures/pl-04.json" with { type: "json" };
import { ISLAND } from "../playwright.config";

test("runs in its worker, jumps back, runs again to the same result", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  // The plain test laboratory has `style` attributes, which the policy refuses. The components of
  // P03 use style sheets instead. Nothing else may be refused, above all no script and no worker.
  page.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("style-src")) problems.push(m.text());
  });
  const worker = page.waitForEvent("worker");
  await page.goto(ISLAND);
  expect((await worker).url()).toContain("/_astro/lab.worker-");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const result = page.getByRole("region", { name: "Result" });
  await expect(result).toContainText("Ready");

  // With the keyboard alone, so the island really reacts and is not only HTML from the build.
  await page.getByRole("radio", { name: "It swings from side to side, and" }).press("Space");
  await button("Record prediction").press("Enter");
  await button("Run").press("Enter");
  const end = "In 20 steps the loss went from 25 to 0.685974";
  await expect(result).toContainText(end);
  await page.getByText("Values of every step").click();
  const cells = await page
    .getByRole("table")
    .locator("tbody tr")
    .last()
    .locator("td")
    .allTextContents();
  const [, x, y, loss] = (fixture.cases[0]?.rows ?? []).at(-1) as number[];
  [x, y, loss].forEach((want, i) => {
    expect(Number(cells[i])).toBeCloseTo(want as number, 5);
  });

  await page.getByLabel("Step shown").fill("7");
  await expect(page.getByText("Step 7 of 20 computed")).toBeVisible();
  await expect(result).toContainText("In 7 steps the loss went from 25 to 4.748274");
  await button("Resume").press("Enter");
  await expect(result).toContainText(end);

  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(problems).toEqual([]);
});

test("the policy is active: a script that the build did not write is refused", async ({ page }) => {
  await page.goto(ISLAND);
  const ran = await page.evaluate(() => {
    const script = document.createElement("script");
    script.textContent = "window.planted = true";
    document.body.append(script);
    return "planted" in window;
  });
  expect(ran).toBe(false);
});
