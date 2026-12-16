import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";
import fixture from "../../../reference/fixtures/pl-04.json" with { type: "json" };

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const result = (page: Page) => page.getByRole("region", { name: "Result" });
const metric = (page: Page, name: string) =>
  result(page)
    .locator("dl > div", { hasText: `${name}: ` })
    .locator("dd")
    .first();
const shows = (page: Page, text: string) => expect(result(page)).toContainText(text);

async function open(page: Page, address = "/") {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(String(e)));
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  await page.goto(address);
  await shows(page, "Ready");
  return problems;
}

async function predict(
  page: Page,
  what = "It swings from side to side, and the steps get smaller",
) {
  await page.getByRole("radio", { name: what }).check();
  await button(page, "Record prediction").click();
  await expect(page.getByText(`Recorded: ${what}. Confidence 3.`)).toBeVisible();
}

async function set(page: Page, values: Record<string, string>) {
  for (const [name, value] of Object.entries(values)) {
    const field = page.getByLabel(name, { exact: true });
    if (name === "Surface") await field.selectOption({ label: value });
    else await field.fill(value);
  }
}

test("a prediction, a run and its result, with real numbers", async ({ page }) => {
  const problems = await open(page);
  await expect(button(page, "Run")).toHaveAttribute("aria-disabled", "true");
  await button(page, "Run").click({ force: true }); // has no effect before a prediction
  await shows(page, "Ready");
  await predict(page);
  await button(page, "Run").click();
  await shows(page, "Completed");
  await shows(page, "Computed in this browser by PL-04, version 1.1.0.");
  await expect(metric(page, "x")).toHaveText("1.171194");
  await expect(metric(page, "y")).toHaveText("0.003171");
  await expect(metric(page, "Loss")).toHaveText("0.685974");
  await shows(page, "In 20 steps the loss went from 25 to 0.685974");
  await shows(page, "Your prediction agrees.");
  // x is still 1.17, and a small slope alone does not make that a minimum.
  await expect(result(page)).not.toContainText("of a minimum");

  // The table and both pictures show every step of the kernel.
  await page.getByText("Values of every step").click();
  const rows = page.getByRole("table").locator("tbody tr");
  await expect(rows).toHaveCount(21);
  const reference = fixture.cases[0]?.rows ?? [];
  for (const step of [0, 1, 10, 20]) {
    const cells = await rows.nth(step).locator("td").allTextContents();
    const [, x, y, loss] = reference[step] as number[];
    [x, y, loss].forEach((want, i) => {
      expect(Number(cells[i])).toBeCloseTo(want as number, 5);
    });
  }
  for (const name of ["Path", "Loss by step"]) {
    const points = await page
      .locator("figure", { hasText: name })
      .locator("polyline")
      .getAttribute("points");
    expect(points?.split(" ").length).toBe(21);
  }
  expect(problems).toEqual([]);
});

test("steps, seeks, resets and runs again to the same result", async ({ page }) => {
  await open(page);
  await predict(page);
  await button(page, "Next step").click();
  await shows(page, "Paused");
  await expect(metric(page, "x")).toHaveText("4.65");
  await expect(metric(page, "Length of the last move")).not.toHaveText("not defined");
  await button(page, "Resume").click();
  await shows(page, "Completed");
  const end = await result(page).locator("dl").innerText();
  const slider = page.getByLabel("Step shown");
  await slider.fill("7");
  await expect(page.getByText("Step 7 of 20 computed")).toBeVisible();
  await shows(page, "Paused");
  await slider.fill("0");
  await expect(metric(page, "x")).toHaveText("5");
  await expect(metric(page, "Length of the last move")).toHaveText("not defined");
  await button(page, "Resume").click();
  await shows(page, "Completed");
  expect(await result(page).locator("dl").innerText()).toBe(end);
  await button(page, "Reset").click();
  await shows(page, "Ready");
  await expect(page.getByText("Step 0 of 0 computed")).toBeVisible();
  await expect(page.getByText("Recorded:")).toBeVisible(); // the prediction stays
});

test("pauses, resumes and cancels a run that takes seconds", async ({ page }) => {
  await open(page, "/?slow");
  await set(page, { Steps: "500" });
  await predict(page);
  await button(page, "Run").click();
  await shows(page, "Running");
  await button(page, "Pause").click();
  await shows(page, "Paused");
  const step = Number(await page.getByLabel("Step shown").inputValue());
  expect(step).toBeGreaterThan(0);
  expect(step).toBeLessThan(500);
  await button(page, "Resume").click();
  await shows(page, "Running");
  await button(page, "Cancel").click();
  await shows(page, "Stopped");
  await expect(button(page, "Resume")).toHaveAttribute("aria-disabled", "true");
  await expect(page.getByLabel("Step shown")).toBeEnabled();
  await button(page, "Reset").click();
  await shows(page, "Ready");
});

test("asks for a prediction once for each hypothesis", async ({ page }) => {
  await open(page);
  const asks = page.getByText("Record a prediction to run this experiment.");
  const explore = page.getByLabel("Explore without predictions");
  await expect(asks).toBeVisible();
  await expect(explore).toBeDisabled();
  await predict(page);
  await expect(asks).toBeHidden();
  await set(page, { Steps: "30", Seed: "7" });
  await expect(asks).toBeHidden();
  await set(page, { "Learning rate": "0.09" });
  await expect(asks).toBeVisible();
  await set(page, { "Learning rate": "0.07" });
  await expect(asks).toBeHidden();
  await button(page, "Run").click();
  await shows(page, "Completed");
  await explore.check();
  await expect(page.getByText("this run does not count as a prediction")).toBeVisible();
  await set(page, { Surface: "Saddle" });
  await expect(asks).toBeHidden();
  await button(page, "Run").click();
  await shows(page, "Completed");
  await explore.uncheck();
  await expect(asks).toBeVisible();
});

test("explains divergence, and does not call a saddle a minimum", async ({ page }) => {
  await open(page);
  await set(page, { Surface: "Two minima", "Start x": "10", "Learning rate": "0.1", Steps: "500" });
  await predict(page, "The steps get larger");
  await button(page, "Run").click();
  await shows(page, "Stopped by an error");
  await expect(result(page).getByRole("alert")).toContainText("too large for a float64");
  await expect(page.getByText("Step 4 of 4 computed")).toBeVisible();
  await shows(page, "Your prediction agrees.");
  await shows(page, "steps lie outside the picture");

  await set(page, { Surface: "Saddle", "Start x": "0", "Start y": "0", Steps: "5" });
  await shows(page, "the gradient has length 0"); // the new experiment, at step 0
  await expect(result(page)).not.toContainText("It does not move"); // not before the prediction
  await predict(page, "It does not move");
  await button(page, "Run").click();
  await shows(page, "within 0.1 of a saddle point, which is not a minimum");
});

test("says when small steps will not stay small, only after the run", async ({ page }) => {
  await open(page);
  const hidden = "one part of the movement does not shrink";
  await set(page, { Surface: "Saddle", "Start y": "0.001", Steps: "50" });
  await shows(page, "At the start the loss is 12.");
  await expect(result(page)).not.toContainText(hidden);
  await predict(page, "None of these is clear from these steps");
  await button(page, "Run").click();
  await shows(page, hidden);
  await shows(page, "Your prediction agrees.");
  await set(page, { Steps: "150" });
  await button(page, "Run").click();
  await shows(page, "The steps get larger");
  await expect(result(page)).not.toContainText(hidden);
});

test("an imported file does not answer a prediction that is still open", async ({ page }) => {
  await open(page);
  await predict(page);
  await button(page, "Run").click();
  await shows(page, "Completed");
  const download = page.waitForEvent("download");
  await button(page, "Export this experiment").click();
  const text = await readFile(await (await download).path(), "utf8");
  const record = JSON.parse(text);
  const choose = (content: string) =>
    page.getByLabel("Import an experiment").setInputFiles({
      name: "a.json",
      mimeType: "application/json",
      buffer: Buffer.from(content),
    });
  const files = page.getByRole("group", { name: "Files" });

  await page.reload();
  await shows(page, "Ready");
  await choose(JSON.stringify({ ...record, prediction: null, mode: "exploration" }));
  await expect(files).toContainText("Record your own prediction to see the imported values.");
  await expect(files).not.toContainText("oscillates-shrinks");
  await predict(page);
  await expect(files).toContainText("Behaviour: oscillates-shrinks");

  // The name of an inherited property is shown as it is, not as a piece of JavaScript.
  await page.reload();
  await shows(page, "Ready");
  await choose(
    JSON.stringify({ ...record, prediction: { ...record.prediction, value: "constructor" } }),
  );
  await expect(page.getByText("Recorded: constructor. Confidence 3.")).toBeVisible();

  await choose(text.replace('"seed": 42', '"seed": 42, "seed": 43'));
  await expect(page.getByText("The file was not imported. Invalid: seed.")).toBeVisible();
});

test("refuses invalid numbers, keeps nothing that does not belong to them", async ({ page }) => {
  await open(page);
  const rate = page.getByLabel("Learning rate");
  for (const bad of ["0", "0.2", ""]) {
    await rate.fill(bad);
    await expect(rate).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByText("Enter a number from 0.001 to 0.1.")).toBeVisible();
    await expect(result(page)).toBeHidden();
    await expect(button(page, "Run")).toHaveAttribute("aria-disabled", "true");
  }
  await page.getByLabel("Steps", { exact: true }).fill("1.5");
  await expect(page.getByText("Enter a number from 1 to 500.")).toBeVisible();
});

test("exports a record, and an import is verified by a new run", async ({ page }) => {
  await open(page);
  await predict(page);
  await expect(button(page, "Export this experiment")).toHaveAttribute("aria-disabled", "true");
  await button(page, "Run").click();
  await shows(page, "Completed");
  const download = page.waitForEvent("download");
  await button(page, "Export this experiment").click();
  const text = await readFile(await (await download).path(), "utf8");
  const record = JSON.parse(text);
  expect(record).toMatchObject({
    schema: "tf-experiment/1",
    lab: "PL-04",
    seed: 42,
    config: { surface: "quadratic", x0: 5, y0: 1, lr: 0.07, steps: 20 },
    prediction: { value: "oscillates-shrinks", confidence: 3 },
    mode: "prediction",
    result: { label: "computed", end: "completed", steps: 20 },
  });
  expect(text).not.toContain("Mozilla");

  await page.reload();
  await shows(page, "Ready");
  await set(page, { "Start x": "1" });
  const choose = (content: string) =>
    page.getByLabel("Import an experiment").setInputFiles({
      name: "a.json",
      mimeType: "application/json",
      buffer: Buffer.from(content),
    });
  await choose(text);
  await expect(page.getByText("They are not verified until you run")).toBeVisible();
  await expect(page.getByLabel("Start x")).toHaveValue("5");
  await button(page, "Run").click();
  await expect(page.getByText("gives the imported result")).toBeVisible();

  // The run on the screen is older than the next file, so it must not be compared with it, not even
  // for the moment until the new experiment is ready.
  const verdict = "gives another result than the file";
  await page.evaluate((early) => {
    new MutationObserver(() => {
      if (document.body.textContent?.includes(early)) document.body.dataset.early = "yes";
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  }, verdict);
  await choose(text.replace(/"loss": [\d.]+/, '"loss": 0.1'));
  await expect(page.getByText("They are not verified until you run")).toBeVisible();
  await shows(page, "Ready");
  await expect(page.locator("body")).not.toHaveAttribute("data-early");
  await button(page, "Run").click();
  await expect(page.getByText(verdict)).toBeVisible();

  await choose(text.replace('"lr": 0.07', '"lr": 7'));
  await expect(page.getByText("The file was not imported. Invalid: config.lr.")).toBeVisible();
  await expect(page.getByLabel("Learning rate")).toHaveValue("0.07"); // the work stays

  await choose(text.replace('"kernelVersion": "1.1.0"', '"kernelVersion": "9.0.0"'));
  await expect(page.getByText("The file can only be read: version 9.0.0")).toBeVisible();

  await choose("[".repeat(2_000_000));
  await expect(page.getByText("The file was not imported. Invalid: file.")).toBeVisible();
});

test("every control works with the keyboard alone", async ({ page, browserName }) => {
  await open(page, "/?slow");
  // Safari leaves out some controls on Tab unless the user turns that on; Option+Tab has them all.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  const go = async (target: ReturnType<typeof button>) => {
    for (let i = 0; i < 40; i++) {
      if (await target.evaluate((e) => e === document.activeElement)) return;
      await page.keyboard.press(tab);
    }
    expect(await target.evaluate((e) => e.outerHTML)).toBe("reached with Tab");
  };
  const type = async (name: string, value: string) => {
    await go(page.getByLabel(name, { exact: true }));
    await page.keyboard.press("ControlOrMeta+A");
    await page.keyboard.type(value);
  };
  await go(page.getByLabel("Surface"));
  await page.keyboard.type("Two");
  await expect(page.getByLabel("Surface")).toHaveValue("two-minima");
  await type("Start x", "2");
  await type("Start y", "1");
  await type("Learning rate", "0.1");
  await type("Steps", "400");
  await type("Seed", "1");
  await go(page.getByLabel("The steps get smaller, without swinging"));
  await page.keyboard.press("Space");
  await expect(page.getByLabel("The steps get smaller, without swinging")).toBeChecked();
  await go(page.getByLabel("Confidence"));
  await page.keyboard.type("5");
  await go(button(page, "Record prediction"));
  await page.keyboard.press("Enter");
  await expect(
    page.getByText("Recorded: The steps get smaller, without swinging. Confidence 5."),
  ).toBeVisible();

  await page.getByLabel("Surface").focus();
  await go(button(page, "Run"));
  await page.keyboard.press("Enter");
  await shows(page, "Running");
  await go(button(page, "Pause"));
  await page.keyboard.press("Space");
  await shows(page, "Paused");
  await go(button(page, "Next step"));
  const before = Number(await page.getByLabel("Step shown").inputValue());
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("Step shown")).toHaveValue(String(before + 1));
  await go(page.getByLabel("Step shown"));
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByLabel("Step shown")).toHaveValue(String(before));
  await page.keyboard.press("Home");
  await expect(page.getByLabel("Step shown")).toHaveValue("0");
  await page.getByLabel("Surface").focus();
  await go(button(page, "Cancel"));
  await page.keyboard.press("Enter");
  await shows(page, "Stopped");
  await go(button(page, "Reset"));
  await page.keyboard.press("Enter");
  await shows(page, "Ready");
});

test("has no accessibility violation that axe can detect, in three states", async ({ page }) => {
  const check = async () => {
    const { violations, passes } = await new AxeBuilder({ page }).analyze();
    expect(passes.length).toBeGreaterThan(10);
    expect(violations).toEqual([]);
  };
  await open(page);
  await check();
  await set(page, { "Start y": "99" });
  await check();
  await set(page, { "Start y": "1" });
  await predict(page);
  await button(page, "Run").click();
  await shows(page, "Completed");
  await page.getByText("Values of every step").click();
  await check();
});

test("moves nothing by itself, also without reduced motion", async ({ page }) => {
  for (const reducedMotion of ["reduce", "no-preference"] as const) {
    await page.emulateMedia({ reducedMotion });
    await open(page);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    const before = await result(page).innerHTML();
    await page.waitForTimeout(300);
    expect(await result(page).innerHTML()).toBe(before);
  }
});

test("says so when the computation cannot start", async ({ page }) => {
  await page.route(/worker.*\.js/, (route) => route.abort());
  await page.goto("/");
  await expect(page.getByText("The computation could not be started")).toBeVisible();
});
