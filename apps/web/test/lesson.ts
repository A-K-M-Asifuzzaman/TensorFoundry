import { expect, type Locator, type Page } from "@playwright/test";

/** What the tests need to use the laboratory of lesson 5 in either language. */
export type Lang = "en" | "bn";
export const LESSON = {
  en: "/en/lessons/gradient-descent/",
  bn: "/bn/lessons/gradient-descent/",
} as const;

export const SURFACE_NAMES = {
  quadratic: 0,
  valley: 1,
  saddle: 2,
  "two-minima": 3,
} as const;

export interface Settings {
  readonly surface?: keyof typeof SURFACE_NAMES;
  readonly x0?: number;
  readonly y0?: number;
  readonly lr?: number;
  readonly steps?: number;
}

/** The formulas, written here again so that the page is not compared with its own code. */
export const SURFACE: Record<
  string,
  { f(x: number, y: number): number; g(x: number, y: number): [number, number] }
> = {
  quadratic: { f: (x, y) => (x * x + 25 * y * y) / 2, g: (x, y) => [x, 25 * y] },
  valley: {
    f: (x, y) => ((1 - x) ** 2 + 10 * (y - x * x) ** 2) / 2,
    g: (x, y) => [x - 1 - 20 * x * (y - x * x), 10 * (y - x * x)],
  },
  saddle: { f: (x, y) => (x * x - y * y) / 2, g: (x, y) => [x, -y] },
  "two-minima": {
    f: (x, y) => (x * x - 1) ** 2 / 4 + (y * y) / 2,
    g: (x, y) => [x * (x * x - 1), y],
  },
};

/** "−১.৫" and "−1.5" as a number. */
export const toNumber = (text: string) =>
  Number(
    text
      .replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))
      .replaceAll("−", "-")
      .replaceAll(",", ""),
  );

export class Lab {
  readonly page: Page;
  readonly gate: Locator;
  readonly explain: Locator;
  readonly exercises: Locator;
  readonly runButton: Locator;
  readonly svg: Locator;
  readonly exploring: Locator;

  constructor(page: Page) {
    this.page = page;
    this.gate = page.locator(".tf-gate");
    this.explain = page.locator(".tf-explain-panel");
    this.exercises = page.locator(".tf-transfer-card");
    this.runButton = page.locator(".tf-runbar__controls button").first();
    this.svg = page.locator(".tf-path-svg");
    this.exploring = page.locator(".tf-free-explore input");
  }

  async open(lang: Lang = "en") {
    await this.page.goto(LESSON[lang], { waitUntil: "networkidle" });
    return this;
  }

  async set({ surface, ...numbers }: Settings) {
    if (surface) {
      await this.page
        .locator(".tf-settings__choices .tf-segmented__btn")
        .nth(SURFACE_NAMES[surface])
        .click();
    }
    const at = { lr: 0, x0: 1, y0: 2, steps: 3 } as const;
    for (const [key, value] of Object.entries(numbers)) {
      const box = this.page
        .locator(".tf-settings .tf-param__number")
        .nth(at[key as keyof typeof at]);
      await box.fill(String(value));
      await box.press("Enter");
    }
  }

  /** A choice by its id, or "unsure". */
  async predict(choice: string) {
    const order = ["shrinks", "oscillates-shrinks", "cycles", "grows", "stationary"];
    if (choice === "unsure") await this.gate.locator("input[type=checkbox]").check();
    else await this.gate.locator("input[type=radio]").nth(order.indexOf(choice)).check();
    await this.save();
  }
  async save() {
    await this.gate.locator(".tf-gate__actions button").last().click();
    await expect(this.page.locator(".tf-gate__recorded")).toBeVisible();
  }

  async run() {
    await this.runButton.click();
    await expect(this.page.locator(".tf-run-next button, .tf-run-next p:not([id])")).toBeVisible({
      timeout: 15_000,
    });
  }

  async answer(id: string) {
    await this.explain.locator(`input[value="${id}"]`).check();
    await this.explain.locator(".tf-action-row button").first().click();
  }

  /** Predicts, runs and explains. */
  async cycle(answer = "y-flip-shrink", choice = "grows") {
    await this.predict(choice);
    await this.run();
    await this.answer(answer);
  }

  /** What "Export" really saves: the downloaded file. */
  async exported() {
    const [file] = await Promise.all([
      this.page.waitForEvent("download"),
      this.page.locator(".tf-record-panel__head button").click(),
    ]);
    const stream = await file.createReadStream();
    let text = "";
    for await (const chunk of stream) text += chunk;
    return { text, record: JSON.parse(text) };
  }

  async paste(text: string) {
    await this.page.locator(".tf-record-panel textarea").fill(text);
    await this.page.locator(".tf-record-panel__controls button").click();
  }

  /** Everything that a finished run shows. It must be the same before and after a gesture. */
  /** The evidence after an action, once two reads 300 ms apart agree (at most 5 s), so that a
   * change the action makes a little later is still seen. Not for the reading before the action:
   * the page saves a step in the frame that shows it, so that reading needs no wait. */
  async settled() {
    let last = JSON.stringify(await this.evidence());
    for (let i = 0; i < 16; i++) {
      await this.page.waitForTimeout(300);
      const now = JSON.stringify(await this.evidence());
      if (now === last) break;
      last = now;
    }
    return JSON.parse(last) as Awaited<ReturnType<Lab["evidence"]>>;
  }

  async evidence() {
    return this.page.evaluate(() => {
      const text = (s: string) =>
        [...document.querySelectorAll(s)].map((e) => e.textContent?.replace(/\s+/g, " ").trim());
      return {
        explain: text(".tf-explain-panel"),
        step: text(".tf-runbar__step"),
        values: text(".tf-inspector"),
        prediction: text(".tf-gate__recorded"),
        runs: text(".tf-runs__list button"),
        exercises: text(".tf-transfer-card").length,
        path: document.querySelector(".tf-path-svg path.tf-line-computed")?.getAttribute("d"),
        saved: localStorage.getItem("tf-lesson/pl-04/2"),
      };
    });
  }

  /** The scale of the path chart, read from the numbers at its axes. */
  async scale() {
    const ticks = await this.page.evaluate(() =>
      [
        ...document.querySelectorAll(".tf-path-svg text.tf-chart-label:not(.tf-chart-label--ink)"),
      ].map((t) => ({
        text: t.textContent ?? "",
        x: Number(t.getAttribute("x")),
        y: Number(t.getAttribute("y")) - 4, // the baseline is 4 px below the tick
        axis: (t as SVGTextElement).dataset.axis === "x" ? "x" : "y",
      })),
    );
    const line = (axis: "x" | "y") => {
      const own = ticks.filter((t) => t.axis === axis);
      const a = own[0];
      const b = own.at(-1);
      if (!a || !b || a === b) throw new Error("too few numbers at the axis");
      const per = (toNumber(b.text) - toNumber(a.text)) / (b[axis] - a[axis]);
      return { per, at: (px: number) => toNumber(a.text) + (px - a[axis]) * per };
    };
    return { x: line("x"), y: line("y") };
  }
}

/** The chart has to stay put until a run is drawn. */
export const points = (d: string | null | undefined) =>
  [...(d ?? "").matchAll(/([ML])(-?[\d.]+),(-?[\d.]+)/g)].map((m) => ({
    start: m[1] === "M",
    x: Number(m[2]),
    y: Number(m[3]),
  }));
