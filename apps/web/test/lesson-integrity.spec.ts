import AxeBuilder from "@axe-core/playwright";
import { type BrowserContext, expect, type Locator, type Page, test } from "@playwright/test";
import { Lab, type Lang, points, type Settings, SURFACE, toNumber } from "./lesson.ts";

/**
 * The seven kinds of blockers of the two audits of P04-R03, tested on the built site. Expected
 * values come from formulas in this file or in lesson.ts, never from the code of the page.
 */
const LANGS: readonly Lang[] = ["en", "bn"];
const PHONE = { width: 360, height: 800 };
const LANDSCAPE = { width: 640, height: 360 };

/** Worked out by hand. `refused` was accepted, or `right` was refused, by the audited version. */
const JUDGED: readonly {
  readonly run: Settings;
  readonly right: string;
  readonly refused: readonly string[];
  readonly why: string;
}[] = [
  // 1 - 25 * 0.02 = 0.5
  { run: { lr: 0.02 }, right: "y-smooth", refused: ["y-flip-shrink"], why: "factor 0.5" },
  // 1 - 25 * 0.04 = 0
  { run: { lr: 0.04 }, right: "y-once", refused: ["y-smooth"], why: "factor 0" },
  // 1 - 25 * 0.07 = -0.75, also when the run is short
  { run: { steps: 5 }, right: "y-flip-shrink", refused: ["y-flip-keep"], why: "factor -0.75" },
  // 1 - 25 * 0.08 = -1
  { run: { lr: 0.08 }, right: "y-flip-keep", refused: ["y-flip-grow"], why: "factor -1" },
  // 1 - 25 * 0.09 = -1.25
  { run: { lr: 0.09 }, right: "y-flip-grow", refused: ["y-flip-keep"], why: "factor -1.25" },
  // y0 = 0: the steep direction has no slope
  { run: { y0: 0, lr: 0.09 }, right: "y-idle", refused: ["y-smooth"], why: "y stays 0" },
  // x0 = 0.05 is not 0: the path stays on the right side and leaves the ridge
  {
    run: { surface: "two-minima", x0: 0.05, y0: 0, steps: 5 },
    right: "same-side",
    refused: ["ridge"],
    why: "x0 is not 0",
  },
  {
    run: { surface: "two-minima", x0: 0, y0: 1 },
    right: "ridge",
    refused: ["same-side"],
    why: "x0 = 0",
  },
  {
    run: { surface: "saddle", x0: 5, y0: 0.001 },
    right: "away",
    refused: ["ridge-in"],
    why: "y0 is not 0",
  },
  { run: { surface: "saddle", x0: 5, y0: 0 }, right: "ridge-in", refused: ["away"], why: "y0 = 0" },
  // A slow walk along one side of the floor
  {
    run: { surface: "valley", x0: 1.05, y0: 1.05, lr: 0.001, steps: 5 },
    right: "one-side",
    refused: ["cross-shrink", "cross-some"],
    why: "no step crosses",
  },
  // 0.055 * 50.8 = 2.8 is far above 2 and the run keeps jumping across the floor
  {
    run: { surface: "valley", x0: 1.05, y0: 1.05, lr: 0.055, steps: 500 },
    right: "cross-keep",
    refused: ["one-side"],
    why: "the jumps do not shrink",
  },
  // 1 - 0.039 * 50.8 = -0.98: every step crosses and the jumps shrink
  {
    run: { surface: "valley", x0: 1.05, y0: 1.05, lr: 0.039, steps: 150 },
    right: "cross-shrink",
    refused: ["cross-keep", "one-side"],
    why: "factor -0.98",
  },
  { run: { x0: 0, y0: 0 }, right: "still", refused: ["y-idle"], why: "gradient 0" },
];

test.describe("1. Explanations and grading", () => {
  for (const lang of LANGS) {
    test(`${lang}: 14 runs worked out by hand accept the true sentence and refuse the false one`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      for (const { run, right, refused, why } of JUDGED) {
        await page.goto("about:blank");
        const lab = await new Lab(page).open(lang);
        await page.evaluate(() => localStorage.clear());
        await page.reload({ waitUntil: "networkidle" });
        await lab.set(run);
        await lab.predict("unsure");
        await lab.run();
        const where = `${JSON.stringify(run)}: ${why}`;
        const offered = await lab.explain
          .locator("input[type=radio]")
          .evaluateAll((all) => all.map((e) => (e as HTMLInputElement).value));
        expect(offered, where).toContain(right);
        const hints: string[] = [];
        for (const wrong of refused) {
          if (!offered.includes(wrong)) continue;
          await lab.answer(wrong);
          const warning = lab.explain.locator(".tf-notice--warning").last();
          await expect(warning, where).toBeVisible();
          hints.push(await warning.locator(".tf-notice__text").innerText());
          await expect(lab.exercises, `${where} must not open the exercises`).toHaveCount(0);
        }
        await lab.answer(right);
        const success = lab.explain.locator(".tf-notice--success").last();
        await expect(success, where).toBeVisible();
        await expect(lab.exercises, where).toHaveCount(2);
        // A wrong choice gets a way to find out, never the reason that the right one gets.
        const reason = await success.locator(".tf-notice__text").innerText();
        for (const hint of hints)
          expect(hint, `${where}: a wrong choice showed the reason`).not.toContain(reason);
      }
    });
  }

  test("a prediction is not called wrong if five steps do not settle it", async ({ page }) => {
    const lab = await new Lab(page).open();
    await lab.set({ steps: 5 });
    await lab.predict("oscillates-shrinks");
    await lab.run();
    await expect(lab.explain).toContainText("neither confirm nor refute");
    await expect(lab.explain).not.toContainText("You predicted");
  });

  test("texts, values and drawn points agree with the closed form at every step", async ({
    page,
  }) => {
    const lab = await new Lab(page).open();
    await lab.predict("grows");
    await lab.run();
    const at = (n: number) => {
      const x = 5 * 0.93 ** n;
      const y = (-0.75) ** n;
      return { x, y, loss: (x * x + 25 * y * y) / 2 };
    };
    // Screen readers hear the result once: steps and the final loss of the closed form.
    const said = page.locator('.tf-sr-only[aria-live="polite"]', { hasText: "Run finished" });
    await expect(said).toContainText("Run finished: 20 steps, final loss");
    const loss = toNumber(
      ((await said.innerText()).match(/final loss ([^.]+\.\d+)/) ?? [])[1] ?? "",
    );
    expect(loss, "announced final loss").toBeCloseTo(at(20).loss, 3);
    const seek = page.locator(".tf-seek-bar input");
    for (const n of [20, 13, 2, 1, 0]) {
      await seek.fill(String(n));
      const value = async (row: number) =>
        toNumber(
          (
            await page.locator(".tf-inspector tbody tr").nth(row).locator("td").nth(1).innerText()
          ).trim(),
        );
      const want = at(n);
      expect(await value(0), `x at step ${n}`).toBeCloseTo(want.x, 4);
      expect(await value(1), `y at step ${n}`).toBeCloseTo(want.y, 4);
      expect(await value(2), `loss at step ${n}`).toBeCloseTo(want.loss, 3);
      // Gradient (x, 25y) and the length of the step that led here: (−0.07 x, −1.75 y) of step n − 1.
      expect(await value(3), `∂f/∂x at step ${n}`).toBeCloseTo(want.x, 3);
      expect(await value(4), `∂f/∂y at step ${n}`).toBeCloseTo(25 * want.y, 3);
      if (n > 0) {
        const was = at(n - 1);
        expect(await value(5), `‖Δp‖ at step ${n}`).toBeCloseTo(
          Math.hypot(0.07 * was.x, 1.75 * was.y),
          3,
        );
      }
      await expect(page.locator(".tf-runbar__step")).toContainText(`${n} / 20`);
      await expect(page.locator(".tf-path-chart .tf-chart-legend")).toContainText(`Step ${n}`);
    }
    // The drawn path: pixel -> number at the axis -> closed form, within half a pixel.
    const { x, y } = await lab.scale();
    const drawn = points(await lab.svg.locator("path.tf-path-rest").getAttribute("d"));
    expect(drawn).toHaveLength(21);
    drawn.forEach((p, n) => {
      expect(Math.abs((x.at(p.x) - at(n).x) / x.per), `x at step ${n}`).toBeLessThan(0.5);
      expect(Math.abs((y.at(p.y) - at(n).y) / y.per), `y at step ${n}`).toBeLessThan(0.5);
    });
  });

  test("the chart and the feedback name the same largest gap to a drawing", async ({ page }) => {
    const lab = await new Lab(page).open();
    await lab.gate.locator(".tf-gate__modes button").nth(1).click();
    for (const [step, value] of [
      [0, 24],
      [10, 19],
      [20, 0],
    ] as const) {
      await page.getByRole("spinbutton", { name: `Step ${step}`, exact: true }).fill(String(value));
    }
    await lab.save();
    await lab.run();
    // Closed form at step 10: ((5 * 0.93^10)^2 + 25 * 0.75^20) / 2, 19 minus that is the gap.
    const gap = (19 - ((5 * 0.93 ** 10) ** 2 + 25 * 0.75 ** 20) / 2).toFixed(4);
    await expect(lab.explain).toContainText(`step 10: Δ = ${gap}`);
    for (const step of ["20", "3", "0"]) {
      await page.locator(".tf-seek-bar input").fill(step);
      await expect(lab.explain).toContainText(`step 10: Δ = ${gap}`);
    }
    const label = await page.locator(".tf-diff-label").allTextContents();
    for (const text of label) expect(text).toMatch(/Step 10|16\.0/);
  });
});

test.describe("2. Contours", () => {
  const VIEWS: readonly Settings[] = [
    {},
    { x0: 10, y0: 10, lr: 0.001 },
    { x0: -0.01, y0: 0.02 },
    { surface: "saddle", x0: 5, y0: 0.001, steps: 150 }, // the line "-40" was drawn at -440
    { surface: "saddle", x0: 2, y0: 10, lr: 0.1, steps: 60 },
    { surface: "two-minima", x0: -3, y0: 1 },
    { surface: "two-minima", x0: 0.001, y0: 5, lr: 0.1, steps: 60 },
    { surface: "valley", x0: 1.05, y0: 1.05, lr: 0.055, steps: 500 },
    { surface: "valley", x0: -2, y0: 3, lr: 0.005 },
  ];

  test("every drawn point of every line has the loss that is written on the line", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const lab = await new Lab(page).open();
    // One full cycle opens exploration, so that each view needs no prediction.
    await lab.cycle();
    await lab.exploring.check();
    for (const view of VIEWS) {
      const s = { surface: "quadratic" as const, ...view };
      await lab.set(s);
      if (await page.locator(".tf-run-next button").count()) await lab.runButton.click();
      else await lab.runButton.click();
      await expect(page.locator(".tf-run-next button, .tf-run-next p:not([id])")).toBeVisible({
        timeout: 15_000,
      });
      const { x, y } = await lab.scale();
      const surface = SURFACE[s.surface] as (typeof SURFACE)[string];
      const lines = await lab.svg.locator("path.tf-path-contour").evaluateAll((all) =>
        all.map((e) => ({
          level: Number((e as SVGElement).dataset.level),
          d: e.getAttribute("d"),
          label: e.parentElement?.querySelector("text")?.textContent ?? null,
        })),
      );
      expect(lines.length, JSON.stringify(s)).toBeGreaterThanOrEqual(4);
      let seen = 0;
      for (const { level, d, label } of lines) {
        if (label) expect(toNumber(label)).toBeCloseTo(level, 6);
        for (const p of points(d)) {
          const [a, b] = [x.at(p.x), y.at(p.y)];
          const [gx, gy] = surface.g(a, b);
          // Distance to the true line in pixels, to first order.
          const slope = Math.hypot(gx * x.per, gy * y.per);
          const miss = Math.abs(surface.f(a, b) - level);
          const off = miss === 0 ? 0 : miss / slope;
          // Where the gradient is nearly 0 (a saddle point) the second order counts as well.
          const bent = Math.abs(surface.f(a, b) - level) / (0.5 * Math.max(x.per ** 2, y.per ** 2));
          expect(
            Math.min(off, Math.sqrt(bent)),
            `${JSON.stringify(s)}: line ${level} at (${a}, ${b}) has the loss ${surface.f(a, b)}`,
          ).toBeLessThan(0.6);
          seen++;
        }
      }
      expect(seen).toBeGreaterThan(100);

      // The legend names the spacing that the levels have.
      const levels = lines.map((l) => l.level).sort((p, q) => p - q);
      const gaps = levels.slice(1).map((v, i) => v - (levels[i] as number));
      const even = gaps.every((g) => Math.abs(g - (gaps[0] as number)) <= 1e-6 * Math.abs(g));
      await expect(page.locator(".tf-path-chart .tf-chart-legend")).toContainText(
        even ? "Evenly spaced contours" : "Log-spaced contours",
      );

      // Each drawn minimum or saddle is one of the surface, worked out by hand, within half a pixel.
      const TRUE: Record<string, { min: number[][]; saddle: number[][] }> = {
        quadratic: { min: [[0, 0]], saddle: [] },
        valley: { min: [[1, 1]], saddle: [] },
        saddle: { min: [], saddle: [[0, 0]] },
        "two-minima": {
          min: [
            [-1, 0],
            [1, 0],
          ],
          saddle: [[0, 0]],
        },
      };
      const marks = await lab.svg.evaluate((svg) => ({
        min: [...svg.querySelectorAll("circle.tf-path-minimum")].map((c) => [
          Number(c.getAttribute("cx")),
          Number(c.getAttribute("cy")),
        ]),
        saddle: [...svg.querySelectorAll(".tf-path-saddle line:first-of-type")].map((l) => [
          (Number(l.getAttribute("x1")) + Number(l.getAttribute("x2"))) / 2,
          (Number(l.getAttribute("y1")) + Number(l.getAttribute("y2"))) / 2,
        ]),
      }));
      for (const kind of ["min", "saddle"] as const) {
        for (const [px, py] of marks[kind] as [number, number][]) {
          const near = (TRUE[s.surface] as { min: number[][]; saddle: number[][] })[kind].some(
            ([a, b]) =>
              Math.abs((x.at(px) - (a as number)) / x.per) < 0.5 &&
              Math.abs((y.at(py) - (b as number)) / y.per) < 0.5,
          );
          expect(near, `${JSON.stringify(s)}: a ${kind} drawn at (${x.at(px)}, ${y.at(py)})`).toBe(
            true,
          );
        }
      }
      if (s.surface === "two-minima") expect(marks.saddle, "the saddle at (0, 0)").toHaveLength(1);

      // The arrow of −∇f starts at the point of the step that is shown.
      const [dot, tail] = await Promise.all([
        lab.svg
          .locator("circle.tf-point-computed")
          .evaluate((c) => [c.getAttribute("cx"), c.getAttribute("cy")].map(Number)),
        lab.svg
          .locator(".tf-path-grad-arrow line")
          .evaluate((l) => [l.getAttribute("x1"), l.getAttribute("y1")].map(Number)),
      ]);
      expect(
        Math.hypot(
          (dot[0] as number) - (tail[0] as number),
          (dot[1] as number) - (tail[1] as number),
        ),
        `${JSON.stringify(s)}: arrow tail`,
      ).toBeLessThan(0.01);
    }
  });
});

const finish = async (lab: Lab) => {
  await lab.cycle();
  await expect(lab.exercises).toHaveCount(2);
};

test.describe("2b. Labels at the edges of the domain (R04-07)", () => {
  /** Every label of both charts: its text, and how far it reaches past its chart, in px. */
  const labels = (page: Page) =>
    page.locator("svg text.tf-chart-label, svg text.tf-path-contour-label").evaluateAll((all) => {
      // The ink of the glyphs, from the baseline and the font of the text: its box is the em box,
      // which in Bangla fonts is twice as tall as the digits. Rotated text keeps its box.
      const ctx = document.createElement("canvas").getContext("2d") as CanvasRenderingContext2D;
      const ink = (e: SVGTextElement, r: DOMRect) => {
        const ctm = e.getScreenCTM();
        if (!ctm || e.hasAttribute("transform")) return [r.left, r.top, r.right, r.bottom];
        const cs = getComputedStyle(e);
        ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
        const m = ctx.measureText(e.textContent ?? "");
        const base = ctm.f + ctm.d * Number(e.getAttribute("y"));
        return [
          r.left,
          base - m.actualBoundingBoxAscent,
          r.right,
          base + m.actualBoundingBoxDescent,
        ];
      };
      return all.map((e) => {
        const svg = (e as SVGTextElement).ownerSVGElement as SVGSVGElement;
        const outer = svg.getBoundingClientRect();
        const r = e.getBoundingClientRect();
        return {
          text: e.textContent ?? "",
          axis: `${svg.classList}:${(e as SVGTextElement).dataset.axis ?? e.getAttribute("text-anchor")}`,
          contour: e.classList.contains("tf-path-contour-label"),
          box: ink(e as SVGTextElement, r),
          past: Math.max(
            outer.left - r.left,
            r.right - outer.right,
            outer.top - r.top,
            r.bottom - outer.bottom,
          ),
        };
      });
    });

  for (const lang of LANGS) {
    test(`${lang}: extreme values keep their sign and digits, and stay inside the chart`, async ({
      page,
    }) => {
      const lab = await new Lab(page).open(lang);
      await lab.cycle();
      await lab.exploring.check();
      for (const view of [
        { surface: "valley" as const, x0: -10, y0: -10, lr: 0.085, steps: 3 },
        { surface: "quadratic" as const, x0: 5, y0: 1, lr: 0.07, steps: 20 },
        { surface: "saddle" as const, x0: 5, y0: 0.001, lr: 0.1, steps: 60 },
      ]) {
        await lab.set(view);
        await lab.runButton.click();
        await expect(page.locator(".tf-run-next button, .tf-run-next p:not([id])")).toBeVisible({
          timeout: 15_000,
        });
        const all = await labels(page);
        expect(all.length, JSON.stringify(view)).toBeGreaterThan(8);
        // Tolerance 1 px: anti-aliasing of the glyph edge, not a clipped character.
        const out = all.filter((l) => l.past > 1);
        expect(out.map((l) => `${l.text} reaches ${l.past.toFixed(1)} px past its chart`)).toEqual(
          [],
        );
        for (const { text } of all) {
          if (/[0-9০-৯]/.test(text)) expect(Number.isFinite(toNumber(text)), text).toBe(true);
        }
        // No label covers another, so each stays readable (ink boxes; 1 px for anti-aliasing).
        for (const [i, p] of all.entries()) {
          for (const q of all.slice(i + 1)) {
            const [a, b] = [p.box, q.box];
            const w = Math.min(a[2] ?? 0, b[2] ?? 0) - Math.max(a[0] ?? 0, b[0] ?? 0);
            const h = Math.min(a[3] ?? 0, b[3] ?? 0) - Math.max(a[1] ?? 0, b[1] ?? 0);
            if (!p.contour && !q.contour) {
              expect(
                Math.min(w, h),
                `${p.text} ${p.axis} ${p.box} covers ${q.text} ${q.axis} ${q.box}`,
              ).toBeLessThanOrEqual(3);
            }
          }
        }
        const axes = Object.groupBy(
          all.filter((l) => !l.contour && /^[−\d০-৯.e]+$/.test(l.text)),
          (l) => l.axis,
        );
        for (const [axis, ticks = []] of Object.entries(axes)) {
          const values = ticks.map((l) => toNumber(l.text));
          expect(new Set(values).size, `${axis} ticks are distinct`).toBe(values.length);
        }
      }
    });
  }

  test("the draft start names the exact start that would be used", async ({ page }) => {
    const lab = await new Lab(page).open();
    await lab.cycle();
    await lab.exploring.check();
    await lab.set({ surface: "saddle", x0: 5, y0: 0.001, lr: 0.1, steps: 60 });
    await page.locator(".tf-move-start button").first().click();
    const ring = page.locator(".tf-start-ring");
    await expect(ring).toHaveAttribute("aria-label", /\(5, 0\.001\)/);
    await expect(page.locator(".tf-move-start")).toContainText("y₀ = 0.001");
    await lab.open("bn");
    await lab.exploring.check();
    await lab.set({ surface: "saddle", x0: 5, y0: 0.001, lr: 0.1, steps: 60 });
    await page.locator(".tf-move-start button").first().click();
    await expect(ring).toHaveAttribute("aria-label", /\(৫, ০\.০০১\)/);
  });
});

test.describe("2c. Names and states for assistive technology (N37, N38)", () => {
  for (const lang of LANGS) {
    test(`${lang}: the settings are a named region, and the chosen surface is the pressed one`, async ({
      page,
    }) => {
      await new Lab(page).open(lang);
      const name = lang === "en" ? "Set up the experiment" : "পরীক্ষা সাজান";
      const settings = page.getByRole("region", { name, exact: true });
      await expect(settings).toHaveCount(1);
      const surfaces = settings.locator(".tf-segmented").first().getByRole("button");
      await expect(surfaces).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        await surfaces.nth(i).click();
        for (let j = 0; j < 4; j++) {
          await expect(surfaces.nth(j)).toHaveAttribute("aria-pressed", String(i === j));
        }
      }
    });
  }
});

test.describe("3. The chart changes nothing by accident", () => {
  test("clicks, double clicks and drags leave a finished run as it is", async ({ page }) => {
    const lab = await new Lab(page).open();
    await finish(lab);
    const before = await lab.evidence();
    await lab.svg.scrollIntoViewIfNeeded();
    const box = (await lab.svg.boundingBox()) as {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    for (const [fx, fy] of [
      [0.4, 0.4],
      [0.8, 0.3],
      [0.5, 0.6],
    ] as const) {
      const [x, y] = [box.x + fx * box.width, box.y + fy * box.height];
      await page.mouse.click(x, y);
      await page.mouse.dblclick(x, y);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + 60, y + 30, { steps: 5 });
      await page.mouse.up();
    }
    expect(await lab.settled()).toEqual(before);
  });

  test("a saved prediction and a half-finished run survive clicks on the chart", async ({
    page,
  }) => {
    const lab = await new Lab(page).open();
    await lab.predict("grows");
    await page.locator(".tf-runbar__controls button").nth(1).click();
    await expect(page.locator(".tf-runbar__step")).toContainText("1 / 20");
    const before = await lab.evidence();
    await lab.svg.click({ position: { x: 150, y: 90 } });
    expect(await lab.settled()).toEqual(before);
  });

  test("the start point moves on request: mouse, keyboard, cancel, and the old run stays", async ({
    page,
  }) => {
    const lab = await new Lab(page).open();
    await finish(lab);
    const before = await lab.evidence();
    const move = page.locator(".tf-move-start button").first();
    const ring = page.locator(".tf-start-ring");

    // Cancel and Escape change nothing.
    await move.click();
    await expect(ring).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Escape");
    await expect(ring).toHaveCount(0);
    await expect(move).toBeFocused();
    await move.click();
    await lab.svg.click({ position: { x: 150, y: 90 } });
    expect(await lab.settled()).toEqual(before);
    await page.locator(".tf-move-start button").last().click();
    expect(await lab.settled()).toEqual(before);

    // Drag the ring 60 px to the left and 40 px down, then use it.
    const { x, y } = await lab.scale();
    await move.click();
    const at = (await ring.boundingBox()) as {
      x: number;
      y: number;
      width: number;
      height: number;
    };
    const [cx, cy] = [at.x + at.width / 2, at.y + at.height / 2];
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - 60, cy + 40, { steps: 6 });
    await page.mouse.up();
    await page.locator(".tf-move-start button").first().click();
    const start = async (n: number) =>
      Number(await page.locator(".tf-settings .tf-param__number").nth(n).inputValue());
    expect(Math.abs((await start(1)) - (5 - 60 * Math.abs(x.per)))).toBeLessThan(0.06);
    expect(Math.abs((await start(2)) - (1 - 40 * Math.abs(y.per)))).toBeLessThan(0.06);

    // That is a new attempt. The finished one is in the list and unchanged.
    await expect(page.locator(".tf-gate input[type=radio]").first()).toBeVisible();
    await expect(page.locator(".tf-runs__list button")).toHaveCount(1);
    await page.locator(".tf-runs__list button").first().click();
    const again = await lab.settled();
    expect(again.explain).toEqual(before.explain);
    expect(again.prediction).toEqual(before.prediction);
    expect(again.exercises).toBe(2);
  });

  test("arrow keys move one coordinate and keep the exact value of the other", async ({ page }) => {
    const lab = await new Lab(page).open();
    await lab.set({ surface: "saddle", x0: 5, y0: 0.001 });
    await page.locator(".tf-move-start button").first().focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Shift+ArrowLeft");
    await page.keyboard.press("Enter");
    const inputs = page.locator(".tf-settings .tf-param__number");
    await expect(inputs.nth(1)).toHaveValue("4.45");
    await expect(inputs.nth(2)).toHaveValue("0.001");
  });

  test.describe("with touch", () => {
    test.use({ viewport: PHONE, hasTouch: true });

    test("a tap on a finished chart changes nothing; in move mode it only moves the ring", async ({
      page,
    }) => {
      const lab = await new Lab(page).open();
      await finish(lab);
      const before = await lab.evidence();
      await lab.svg.tap({ position: { x: 150, y: 90 } });
      expect(await lab.settled()).toEqual(before);
      await page.locator(".tf-move-start button").first().tap();
      const text = page.locator(".tf-move-start output");
      const was = await text.innerText();
      await lab.svg.tap({ position: { x: 150, y: 90 } });
      await expect(text).not.toHaveText(was);
      expect(await lab.settled()).toEqual(before);
    });

    test("a pointer that the browser takes away, or a second finger, puts the ring back", async ({
      page,
    }) => {
      const lab = await new Lab(page).open();
      await page.locator(".tf-move-start button").first().tap();
      const text = page.locator(".tf-move-start output");
      const was = await text.innerText();
      for (const end of ["pointercancel", "second finger"]) {
        await lab.svg.evaluate((svg, how) => {
          const ring = svg.querySelector(".tf-start-ring") as SVGGElement;
          ring.setPointerCapture = () => {}; // made-up pointers cannot be captured
          const at = ring.getBoundingClientRect();
          const send = (target: Element, type: string, dx: number, id = 7) =>
            target.dispatchEvent(
              new PointerEvent(type, {
                bubbles: true,
                pointerId: id,
                pointerType: "touch",
                isPrimary: id === 7,
                clientX: at.x + at.width / 2 + dx,
                clientY: at.y + at.height / 2,
              }),
            );
          send(ring, "pointerdown", 0);
          send(ring, "pointermove", -30);
          send(ring, "pointermove", -70);
          if (how === "pointercancel") send(ring, "pointercancel", -70);
          else send(svg, "pointerdown", -90, 8);
          send(ring, "pointermove", -120);
        }, end);
        await expect(text, end).toHaveText(was);
      }
    });
  });

  test("real swipes that begin in the chart scroll the page and change nothing", async ({
    browser,
    browserName,
    baseURL,
  }) => {
    // Only Chromium can send real touch gestures to a test. The other two engines get the pointer
    // and touch events that a swipe produces, which tests the page but not the browser's scrolling.
    if (browserName !== "chromium") {
      const context = await browser.newContext({
        viewport: PHONE,
        hasTouch: true,
        baseURL: baseURL as string,
      });
      const page = await context.newPage();
      const lab = await new Lab(page).open();
      await finish(lab);
      const before = await lab.evidence();
      await lab.svg.evaluate((svg) => {
        const box = svg.getBoundingClientRect();
        for (const [dx, dy, end] of [
          [0, -120, "pointerup"],
          [-120, 0, "pointercancel"],
          [0, 80, "pointerup"],
        ] as const) {
          const at = (i: number) => ({
            clientX: box.x + box.width / 2 + dx * i,
            clientY: box.y + box.height / 2 + dy * i,
            pointerId: 3,
            pointerType: "touch",
            isPrimary: true,
            bubbles: true,
          });
          svg.dispatchEvent(new PointerEvent("pointerdown", at(0)));
          for (let i = 1; i <= 10; i++)
            svg.dispatchEvent(new PointerEvent("pointermove", at(i / 10)));
          svg.dispatchEvent(new PointerEvent(end, at(1)));
          svg.dispatchEvent(new MouseEvent("click", { ...at(1) }));
        }
      });
      // A click after a swipe is what a buggy browser could send; a finished run must ignore it too.
      expect(await lab.settled()).toEqual(before);
      await context.close();
      return;
    }
    for (const [lang, viewport] of [
      ["en", PHONE],
      ["bn", { width: 390, height: 844 }],
      ["en", { width: 820, height: 1180 }],
    ] as const) {
      const context = await browser.newContext({
        viewport,
        hasTouch: true,
        isMobile: true,
        baseURL: baseURL as string,
      });
      const page = await context.newPage();
      const lab = await new Lab(page).open(lang);
      await finish(lab);
      await lab.svg.scrollIntoViewIfNeeded();
      const before = await lab.evidence();
      const cdp = await context.newCDPSession(page);
      const touch = (type: string, touchPoints: { x: number; y: number }[]) =>
        cdp.send("Input.dispatchTouchEvent", { type: type as "touchStart", touchPoints });
      const swipe = async (dx: number, dy: number, fingers = 1) => {
        const box = (await lab.svg.boundingBox()) as {
          x: number;
          y: number;
          width: number;
          height: number;
        };
        const from = {
          x: box.x + box.width / 2,
          y: Math.min(box.y + box.height * 0.7, viewport.height - 30),
        };
        const at = (i: number) =>
          Array.from({ length: fingers }, (_, f) => ({
            x: from.x + f * 40 + dx * i,
            y: from.y + dy * i,
          }));
        await touch("touchStart", at(0));
        for (let i = 1; i <= 10; i++) await touch("touchMove", at(i / 10));
        await touch("touchEnd", []);
        await page.waitForTimeout(350);
      };
      const top = () => page.evaluate(() => scrollY);
      const from = await top();
      await swipe(0, -120);
      expect(await top(), `${lang} ${viewport.width}: the swipe must scroll`).toBeGreaterThan(
        from + 60,
      );
      await swipe(0, 120);
      await swipe(-120, 0);
      await swipe(0, -80, 2);
      for (let i = 0; i < 4; i++) await swipe(10, i % 2 ? -50 : 50);
      expect(await lab.settled()).toEqual(before);
      // The scroll back must not throw the reader hundreds of pixels away.
      expect(Math.abs((await top()) - from)).toBeLessThan(400);
      await context.close();
    }
  });
});

test.describe("4. What a run says about its prediction", () => {
  test("the switch for exploration does not change a finished prediction run", async ({ page }) => {
    const lab = await new Lab(page).open();
    await lab.cycle("y-flip-shrink", "shrinks");
    const before = (await lab.exported()).text;
    expect(JSON.parse(before)).toMatchObject({
      mode: "prediction",
      prediction: { value: "shrinks" },
    });
    const panel = await lab.explain.innerText();
    await lab.exploring.check();
    expect((await lab.exported()).text).toBe(before);
    expect(await lab.explain.innerText()).toBe(panel);

    // The next one really is exploration, in every place that says so.
    await lab.set({ lr: 0.03 });
    await lab.run();
    const second = (await lab.exported()).record;
    expect(second).toMatchObject({ mode: "exploration", prediction: null, config: { lr: 0.03 } });
    await expect(lab.explain).toContainText("No prediction was made before this run");
    await expect(page.locator(".tf-runs__list button").last()).toContainText("Exploration");
    const row = page
      .locator(".tf-compare tr, .tf-comparison tr, table tr")
      .filter({ hasText: "Exploration" });
    await expect(row.first()).toContainText("With a prediction");
    await lab.exploring.uncheck();
    expect((await lab.exported()).record).toMatchObject({ mode: "exploration", prediction: null });

    // The first run again, from the list: still the same file.
    await page.locator(".tf-runs__list button").first().click();
    expect((await lab.exported()).text).toBe(before);
  });

  test("a prediction stays with its settings: seed, steps and a repeat keep it, a new rate asks again", async ({
    page,
  }) => {
    const lab = await new Lab(page).open();
    await lab.predict("shrinks");
    await lab.run();
    await page.locator(".tf-settings__seed summary").click();
    const seed = page.locator(".tf-settings__seed input");
    await seed.fill("43");
    await seed.press("Enter");
    await expect(lab.runButton).toBeEnabled();
    await expect(lab.gate).toContainText("without a zigzag");
    await lab.run();
    expect((await lab.exported()).record).toMatchObject({
      seed: 43,
      prediction: { value: "shrinks" },
    });
    await lab.set({ lr: 0.05 });
    await expect(lab.runButton).toBeDisabled();
    await expect(lab.gate.locator("input[type=radio]")).toHaveCount(5);
  });

  test("looking at a run from its start does not open its prediction", async ({ page }) => {
    const lab = await new Lab(page).open();
    await finish(lab);
    await page.locator(".tf-runbar__controls button").last().click();
    await expect(page.locator(".tf-runbar__step")).toContainText("0 / 20");
    await expect(lab.explain.locator("input[type=radio]")).not.toHaveCount(0);
    await expect(lab.gate.locator("input[type=radio]")).toHaveCount(0);
    await expect(lab.exercises).toHaveCount(2);
  });
});

test.describe("5. Reload", () => {
  const stageOf = (page: Page) =>
    page
      .locator(".tf-stage-pill")
      .evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.stageState));

  test("a step is saved as seen in the same frame in which it is shown", async ({ page }) => {
    const lab = await new Lab(page).open();
    await lab.predict("grows");
    // Read the saved work at the moment "1 / 20" enters the page: a reload then must not forget it.
    const savedWhenShown = page.evaluate(
      () =>
        new Promise<string | null>((resolve) => {
          new MutationObserver((_, observer) => {
            const shown = document.querySelector(".tf-runbar__step")?.textContent ?? "";
            if (!/(^|\D)1 \/ 20/.test(shown)) return;
            observer.disconnect();
            resolve(localStorage.getItem("tf-lesson/pl-04/3"));
          }).observe(document.body, { subtree: true, childList: true, characterData: true });
        }),
    );
    await page.locator(".tf-runbar__controls button").nth(1).click();
    const saved = JSON.parse((await savedWhenShown) ?? "{}");
    expect(saved.ledger, "the hypothesis is saved as seen, with its prediction").toHaveLength(1);
    expect(saved.ledger[0].prediction.choiceId).toBe("grows");
  });

  test("keeps each stage, twice, and opens nothing", async ({ page }) => {
    const lab = await new Lab(page).open();
    const same = async (name: string, exercises: number) => {
      const before = await stageOf(page);
      const { explain, prediction, runs } = await lab.evidence();
      for (let i = 0; i < 2; i++) {
        await page.reload({ waitUntil: "networkidle" });
        await expect(page.locator(".tf-workspace__grid")).toBeVisible();
        await expect(lab.exercises, name).toHaveCount(exercises);
        await expect.poll(() => stageOf(page), name).toEqual(before);
        const after = await lab.evidence();
        expect(after.prediction, name).toEqual(prediction);
        expect(after.runs, name).toEqual(runs);
        if (exercises === 0) expect(after.explain, name).toEqual(explain);
      }
    };
    await same("nothing done", 0);
    await lab.predict("shrinks");
    await same("predicted", 0);
    await lab.run();
    await same("run", 0);
    await lab.answer("y-smooth");
    await same("wrong answer", 0);
    await lab.answer("y-flip-shrink");
    await same("explained", 2);
  });

  test("a run of one step opens nothing, however often the page is loaded", async ({ page }) => {
    const lab = await new Lab(page).open();
    await lab.set({ steps: 1 });
    await lab.predict("unsure");
    await lab.run();
    for (let i = 0; i < 3; i++) {
      await expect(lab.exercises).toHaveCount(0);
      await expect(lab.exploring).toHaveCount(0);
      await expect(lab.explain.locator("input")).toHaveCount(0);
      await page.reload({ waitUntil: "networkidle" });
    }
  });

  test("an interrupted run keeps its prediction locked and starts again", async ({ page }) => {
    const lab = await new Lab(page).open();
    await lab.predict("shrinks");
    await page.locator(".tf-runbar__controls button").nth(1).click();
    await expect(page.locator(".tf-runbar__step")).toContainText("1 / 20");
    await page.reload({ waitUntil: "networkidle" });
    await expect(lab.gate).toContainText("without a zigzag");
    await expect(lab.gate.getByRole("button", { name: "Edit prediction" })).toHaveCount(0);
    await lab.run();
    await expect(lab.explain).toContainText("You predicted");
  });

  test("the other language shows the same work", async ({ page }) => {
    const lab = await new Lab(page).open("en");
    await lab.cycle("y-flip-shrink", "shrinks");
    await lab.open("bn");
    await expect(lab.exercises).toHaveCount(2);
    await expect(page.locator(".tf-runs__list button")).toHaveCount(1);
    await expect(lab.gate).toContainText("ধাপগুলো অনেক ছোট হয়ে আসবে");
    await expect(lab.explain.locator(".tf-notice--success")).toBeVisible();
  });

  test("two tabs never overwrite each other's prediction or finished cycle (R04-03)", async ({
    page,
  }) => {
    const a = await new Lab(page).open();
    const b = await new Lab(await page.context().newPage()).open();
    await b.predict("grows"); // saved in B before anything was run
    await a.cycle("y-flip-shrink", "oscillates-shrinks");
    // B learns of A's result: A's prediction is the one that stays, and B cannot change it.
    await expect(b.page.locator("body")).toContainText("Already run in another tab");
    await expect(b.gate).toContainText("The steps zigzag, and the zigzag dies down");
    await expect(b.gate.getByRole("button", { name: "Edit prediction" })).toHaveCount(0);
    await b.run();
    expect((await b.exported()).record.prediction.value).toBe("oscillates-shrinks");
    await page.reload({ waitUntil: "networkidle" });
    await expect(a.exercises).toHaveCount(2);
    await expect(a.gate).toContainText("The steps zigzag, and the zigzag dies down");
    await expect(
      a.explain.locator(".tf-notice--success", { hasText: "Yes, that explains it" }),
    ).toBeVisible();
  });

  test("saved runs are computed again in a worker; without one they are kept, not shown (R04-09)", async ({
    page,
  }) => {
    const lab = await new Lab(page).open();
    await lab.cycle();
    let requests = 0;
    let block = true;
    await page.route("**/pl04.worker*", (route) => {
      requests++;
      return block ? route.abort("failed") : route.continue();
    });
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("body")).toContainText("Some saved work is not shown");
    expect(requests, "the saved runs asked for a worker").toBeGreaterThan(0);
    await expect(lab.exercises).toHaveCount(0);
    await expect(page.locator(".tf-runs__list button")).toHaveCount(0);
    block = false;
    await page.reload({ waitUntil: "networkidle" });
    await expect(lab.exercises).toHaveCount(2);
    await expect(page.locator(".tf-runs__list button")).toHaveCount(1);
  });

  test("broken, old or contradictory saved work opens nothing and stops nothing", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const lab = await new Lab(page).open();
    await lab.set({ steps: 1 });
    await lab.predict("unsure");
    await lab.run();
    const key = "tf-lesson/pl-04/3";
    const good = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), key)) as string);
    const first = good.entries[0];
    const views = good.views.map((v: object) => ({ ...v, exploring: true }));
    const entry = (change: object) =>
      JSON.stringify({ ...good, views, entries: [{ ...first, ...change }] });
    const states = [
      "{broken",
      JSON.stringify({ ...good, views, unlocked: true, completedFullCycle: true }),
      JSON.stringify({ ...good, version: 2 }),
      JSON.stringify({ ...good, kernel: "1.0.0" }),
      entry({ seen: 20, answer: "y-flip-shrink" }),
      entry({ prediction: null, answer: "y-flip-shrink" }),
      entry({ config: { ...first.config, lr: 99 } }),
      entry({
        prediction: {
          ...first.prediction,
          mode: "draw",
          points: [
            [-10, -50],
            [1.5, 1e9],
          ],
        },
      }),
    ];
    for (const state of states) {
      await page.evaluate(([k, v]) => localStorage.setItem(k as string, v as string), [key, state]);
      await page.evaluate(() =>
        localStorage.setItem(
          "tf_lesson_state_v1",
          '{"completedFullCycle":true,"isExplorationMode":true}',
        ),
      );
      await page.reload({ waitUntil: "networkidle" });
      await expect(page.locator(".tf-workspace__grid"), state).toBeVisible();
      await expect(lab.exercises, state).toHaveCount(0);
      await expect(lab.exploring, state).toHaveCount(0);
      expect(await page.evaluate(() => localStorage.getItem("tf_lesson_state_v1"))).toBeNull();
    }
    expect(errors).toEqual([]);
  });
});

test.describe("6. Records of earlier runs", () => {
  /** A record exported by someone else, in a browser of its own. */
  async function makeRecord(page: Page) {
    const other = await page
      .context()
      .browser()
      ?.newContext({ baseURL: test.info().project.use.baseURL as string });
    const theirs = new Lab((await other?.newPage()) as Page);
    await theirs.open();
    await theirs.cycle("y-flip-shrink", "oscillates-shrinks");
    const { text, record } = await theirs.exported();
    await other?.close();
    const lab = await new Lab(page).open();
    return { lab, text, record };
  }
  const TELLS = /0\.6859|0\.686|oscillates-shrinks|zigzagged|1\.1711/;

  for (const lang of LANGS) {
    test(`${lang}: reading a file shows no result, no prediction and changes nothing`, async ({
      page,
    }) => {
      const { lab, text } = await makeRecord(page);
      expect(text).toMatch(TELLS);
      await lab.open(lang);
      const before = await lab.evidence();
      for (const how of ["file", "text"]) {
        if (how === "text") await lab.paste(text);
        else {
          await page.locator(".tf-record-panel input[type=file]").setInputFiles({
            name: "run.json",
            mimeType: "application/json",
            buffer: Buffer.from(text),
          });
        }
        await expect(page.locator(".tf-record-panel .tf-notice")).toContainText("PL-04");
        const page_ = await page.evaluate(
          () =>
            // biome-ignore lint/performance/useDomNodeTextContent: what the learner can read, not what is hidden
            document.body.innerText +
            [
              ...document.querySelectorAll(
                "textarea, input:not([type=radio]):not([type=checkbox])",
              ),
            ].map((e) => (e as HTMLInputElement).value),
        );
        expect(page_).not.toMatch(TELLS);
        expect(await lab.settled()).toEqual(before);
        await page.locator(".tf-record-panel .tf-notice button").last().click();
      }
    });
  }

  test("its settings start an attempt that needs its own prediction and full cycle", async ({
    page,
  }) => {
    const { lab, text } = await makeRecord(page);
    await page.reload({ waitUntil: "networkidle" });
    await lab.set({ lr: 0.03 });
    await lab.paste(text);
    await page.locator(".tf-record-panel .tf-notice button").first().click();
    await expect(page.locator(".tf-settings .tf-param__number").first()).toHaveValue("0.07");
    await expect(lab.runButton).toBeDisabled();
    await expect(lab.exercises).toHaveCount(0);
    await expect(lab.explain.locator("input")).toHaveCount(0);
    await lab.predict("grows");
    await lab.run();
    await expect(lab.exercises).toHaveCount(0);
    await expect(lab.explain).toContainText("The record gives the same result as your run");
    expect((await lab.exported()).record.prediction.value).toBe("grows");
  });

  test("a record with a false result is noticed, and not believed", async ({ page }) => {
    const { lab, record } = await makeRecord(page);
    await page.reload({ waitUntil: "networkidle" });
    record.result.summary.loss = 123.456;
    await lab.paste(JSON.stringify(record));
    await page.locator(".tf-record-panel .tf-notice button").first().click();
    await lab.predict("grows");
    await lab.run();
    await expect(lab.explain).toContainText("gives a different result");
    // The false value is named once, as the record's, next to the value computed here (R04-04).
    const list = lab.explain.locator(".tf-claim-list");
    await expect(list).toContainText("record 123.456");
    await expect(list).toContainText("computed here 0.68597");
    const elsewhere = await page.evaluate(() => {
      const copy = document.body.cloneNode(true) as HTMLElement;
      copy.querySelector(".tf-claim-list")?.remove();
      return copy.textContent ?? "";
    });
    expect(elsewhere).not.toContain("123.456");
    // The comparison stays after a reload.
    await page.reload({ waitUntil: "networkidle" });
    await expect(lab.explain.locator(".tf-claim-list")).toContainText("record 123.456");
  });

  test("a record that claims another end or step count is not confirmed (R04-04)", async ({
    page,
  }) => {
    const { lab, record } = await makeRecord(page);
    await page.reload({ waitUntil: "networkidle" });
    record.result.end = "limited";
    record.result.steps = 3;
    await lab.paste(JSON.stringify(record));
    await page.locator(".tf-record-panel .tf-notice button").first().click();
    await lab.predict("grows");
    await lab.run();
    await expect(lab.explain).toContainText("gives a different result");
    await expect(lab.explain).not.toContainText("gives the same result");
    const list = lab.explain.locator(".tf-claim-list li");
    await expect(list).toHaveCount(2);
  });

  test("does not touch a running attempt or a finished one", async ({ page }) => {
    const { lab, text } = await makeRecord(page);
    await page.reload({ waitUntil: "networkidle" });
    await lab.set({ lr: 0.03 });
    await lab.predict("shrinks");
    await page.locator(".tf-runbar__controls button").nth(1).click();
    await expect(page.locator(".tf-runbar__step")).toContainText("1 / 20");
    const before = await lab.evidence();
    await lab.paste(text);
    expect(await lab.settled()).toEqual(before);
    await page.locator(".tf-record-panel .tf-notice button").last().click();
    await lab.run();
    expect((await lab.exported()).record).toMatchObject({
      config: { lr: 0.03 },
      prediction: { value: "shrinks" },
    });
  });
});

test.describe("7. The stages by keyboard", () => {
  test("on a phone the chart choice works by keyboard and names the chart shown", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE);
    await new Lab(page).open();
    const [path, loss] = [0, 1].map((i) => page.locator(".tf-chart-choice button").nth(i)) as [
      Locator,
      Locator,
    ];
    const shows = async (chart: "path" | "loss") => {
      const other = chart === "path" ? "loss" : "path";
      await expect(chart === "path" ? path : loss).toHaveAttribute("aria-pressed", "true");
      await expect(chart === "path" ? loss : path).toHaveAttribute("aria-pressed", "false");
      await expect(page.locator(`.tf-chart-slot--${chart}`)).toBeVisible();
      await expect(page.locator(`.tf-chart-slot--${other}`)).toBeHidden();
    };
    await shows("path");
    await loss.focus();
    await page.keyboard.press("Enter");
    await shows("loss");
    await path.focus();
    await page.keyboard.press("Space");
    await shows("path");
  });

  const SIZES = [
    PHONE,
    LANDSCAPE,
    { width: 390, height: 844 },
    { width: 820, height: 1180 },
    { width: 1280, height: 800 },
  ];
  const TARGETS = [
    "stage-predict",
    "stage-run",
    "stage-observe",
    "stage-explain",
    "stage-transfer",
  ];

  for (const viewport of SIZES) {
    test(`${viewport.width} x ${viewport.height}: every stage is reached with Tab, visible and works`, async ({
      browser,
      browserName,
      baseURL,
    }) => {
      const context: BrowserContext = await browser.newContext({
        viewport,
        baseURL: baseURL as string,
        hasTouch: viewport.width < 1000,
        ...(browserName !== "firefox" && viewport.width < 1000 ? { isMobile: true } : {}),
      });
      const page = await context.newPage();
      for (const lang of LANGS) {
        const lab = await new Lab(page).open(lang);
        if (lang === "en") await finish(lab);
        await expect(page.locator('.tf-stage-pill[aria-current="step"]')).toHaveCount(1);
        const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
        await page.evaluate(() => scrollTo(0, 0));
        await page.locator(".tf-skip-link").focus();
        const reached: number[] = [];
        for (let i = 0; i < 25 && reached.length < 5; i++) {
          await page.keyboard.press(tab);
          const state = await page.evaluate(() => {
            const e = document.activeElement as HTMLElement;
            const r = e.getBoundingClientRect();
            const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
            return {
              stage: [...document.querySelectorAll(".tf-stage-pill")].indexOf(e),
              whole:
                r.left >= 0 && r.right <= innerWidth + 0.5 && r.top >= 0 && r.bottom <= innerHeight,
              onTop: e.contains(top),
              outline: getComputedStyle(e).outlineStyle,
            };
          });
          if (state.stage < 0) continue;
          expect(state, `${lang} stage ${state.stage + 1}`).toMatchObject({
            whole: true,
            onTop: true,
          });
          expect(state.outline).not.toBe("none");
          reached.push(state.stage);
        }
        expect(reached, lang).toEqual([0, 1, 2, 3, 4]);
        for (const [i, id] of TARGETS.entries()) {
          await page.locator(".tf-stage-pill").nth(i).focus();
          await page.keyboard.press(i % 2 ? "Enter" : "Space");
          await expect(page.locator(`#${id}`)).toBeFocused();
          await expect(page.locator(`#${id}`)).toBeInViewport();
        }
      }
      await context.close();
    });
  }

  test("a whole cycle with the keyboard alone, on a phone", async ({
    browser,
    browserName,
    baseURL,
  }) => {
    const context = await browser.newContext({ viewport: PHONE, baseURL: baseURL as string });
    const page = await context.newPage();
    const lab = await new Lab(page).open();
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    const to = async (what: string) => {
      for (let i = 0; i < 60; i++) {
        if (await page.evaluate((s) => !!document.activeElement?.matches(s), what)) return;
        await page.keyboard.press(tab);
      }
      throw new Error(`Tab never reaches ${what}`);
    };
    await to(".tf-gate input[type=radio]");
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await to(".tf-gate__actions .tf-btn--primary");
    await page.keyboard.press("Enter");
    await to(".tf-runbar__controls .tf-btn--primary");
    await page.keyboard.press("Enter");
    await expect(page.locator(".tf-run-next button")).toBeVisible();
    await to(".tf-run-next button");
    await page.keyboard.press("Enter");
    await expect(lab.explain).toBeFocused();
    await to('.tf-explain-panel input[type="radio"]');
    const ids = await lab.explain
      .locator("input")
      .evaluateAll((a) => a.map((e) => (e as HTMLInputElement).value));
    await page.keyboard.press("Space");
    for (let i = 0; i < ids.indexOf("y-flip-shrink"); i++) await page.keyboard.press("ArrowDown");
    await to(".tf-explain-panel .tf-btn--primary");
    await page.keyboard.press("Enter");
    await expect(lab.exercises).toHaveCount(2);
    await context.close();
  });
});

test.describe("The page at every size, also after the run", () => {
  test.use({ bypassCSP: true });

  for (const [name, viewport] of Object.entries({
    phone: PHONE,
    landscape: LANDSCAPE,
    tablet: { width: 820, height: 1180 },
    desktop: { width: 1440, height: 900 },
  })) {
    test(`${name}: no axe violation, no overflow, large enough targets and labels`, async ({
      page,
    }) => {
      test.setTimeout(90_000);
      await page.setViewportSize(viewport);
      for (const [lang, theme] of [
        ["en", "light"],
        ["bn", "dark"],
      ] as const) {
        await page.emulateMedia({ colorScheme: theme });
        const lab = await new Lab(page).open(lang);
        await page.evaluate(() => localStorage.clear());
        await page.reload({ waitUntil: "networkidle" });
        const check = async (when: string) => {
          // Buttons change colour in 100 ms. Axe must see the colours that stay.
          await page.waitForTimeout(300);
          // The run bar is pinned over the page on a phone held sideways. Axe counts a button under it
          // as too small; whether pinned parts hide focused controls is tested in "N1" instead.
          // Which control is under the pinned bar depends only on how far the page is scrolled, so
          // the page is checked with the pinned bar hidden and then the bar on its own.
          await page.evaluate(() => scrollTo(0, 0));
          const axe = () =>
            new AxeBuilder({ page }).withTags([
              "wcag2a",
              "wcag2aa",
              "wcag21a",
              "wcag21aa",
              "wcag22aa",
              "best-practice",
            ]);
          const bar = page.locator(".tf-workspace__runbar-slot");
          const pinned = await bar.evaluate((e) =>
            ["sticky", "fixed"].includes(getComputedStyle(e).position),
          );
          if (pinned) await bar.evaluate((e) => ((e as HTMLElement).style.visibility = "hidden"));
          const { violations } = await axe().analyze();
          if (pinned) await bar.evaluate((e) => ((e as HTMLElement).style.visibility = ""));
          const onBar = pinned
            ? (await axe().include(".tf-workspace__runbar-slot").analyze()).violations
            : [];
          expect(
            [...violations, ...onBar].map((v) => `${v.id}: ${v.nodes[0]?.html}`),
            `${lang} ${when}`,
          ).toEqual([]);
          const bad = await page.evaluate(
            (small) => {
              const out: string[] = [];
              const root = document.documentElement;
              if (root.scrollWidth > root.clientWidth + 1)
                out.push(`page is ${root.scrollWidth} wide`);
              for (const e of document.querySelectorAll<HTMLElement>(
                ".tf-workspace button, .tf-workspace select, .tf-workspace input:not([type=radio]):not([type=checkbox])",
              )) {
                const r = e.getBoundingClientRect();
                if (!r.width) continue;
                const main = e.matches(
                  ".tf-btn--touch, .tf-stage-pill, .tf-param__slider, .tf-seek-bar input, .tf-chart-choice button",
                );
                const need = small && main ? 44 : 24;
                if (r.height < need - 0.5)
                  out.push(`${r.height} px: ${e.className} ${e.textContent}`);
              }
              for (const e of document.querySelectorAll(".tf-chart-svg text")) {
                const size = Number.parseFloat(getComputedStyle(e).fontSize);
                if (e.getBoundingClientRect().width && size < 13)
                  out.push(`text of ${size} px: ${e.textContent}`);
              }
              return out;
            },
            // Every size below 1000 px, sideways too (R04-12): main controls have 44 px.
            viewport.width < 1000,
          );
          expect(bad, `${lang} ${when}`).toEqual([]);
        };
        await check("before");
        await lab.predict("shrinks");
        await lab.run();
        await check("after the run");
        await lab.answer("y-flip-shrink");
        await lab.set({ lr: 0.03 });
        await lab.predict("shrinks");
        await lab.run();
        await page.locator(".tf-move-start button").first().click();
        await check("with two runs, while moving the start");
      }
    });
  }

  test("a phone held sideways shows the whole chart and the run bar together", async ({ page }) => {
    await page.setViewportSize(LANDSCAPE);
    for (const lang of LANGS) {
      const lab = await new Lab(page).open(lang);
      await page.locator(".tf-stage-pill").nth(2).click(); // "Observe"
      const g = await page.evaluate(() => {
        const box = (s: string) => (document.querySelector(s) as Element).getBoundingClientRect();
        const chart = box(".tf-path-svg");
        const bar = box(".tf-runbar");
        return {
          width: chart.width,
          height: chart.height,
          top: chart.top,
          bottom: chart.bottom,
          right: chart.right,
          barLeft: bar.left,
          barBottom: bar.bottom,
        };
      });
      expect(g.width).toBeGreaterThanOrEqual(300);
      expect(g.height).toBeGreaterThanOrEqual(280);
      expect(g.top).toBeGreaterThanOrEqual(-1);
      expect(g.bottom).toBeLessThanOrEqual(361);
      expect(g.barBottom).toBeLessThanOrEqual(361);
      // The bar is in the right half, beside the chart and never over it (document 13).
      expect(g.barLeft).toBeGreaterThanOrEqual(g.right - 1);
      await expect(lab.runButton).toBeInViewport();
    }
  });

  for (const lang of LANGS) {
    test(`${lang}: sideways, after a full cycle every control is in view and nothing covers it (R04-05)`, async ({
      page,
      browserName,
    }) => {
      test.setTimeout(180_000);
      await page.setViewportSize(LANDSCAPE);
      const lab = await new Lab(page).open(lang);
      await lab.cycle("y-flip-shrink", "shrinks");
      await expect(lab.exercises).toHaveCount(2);
      /** Is the focused control inside the view, with nothing drawn over it at 9 points? */
      const covered = () =>
        page.evaluate(async () => {
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          const el = document.activeElement as HTMLElement | null;
          if (!el || el === document.body || el.classList.contains("tf-skip-link")) return null;
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) return null;
          const name = `${el.tagName}.${el.className} "${(el.textContent ?? el.getAttribute("aria-label") ?? "").slice(0, 30)}"`;
          if (r.height <= innerHeight && (r.top < -1 || r.bottom > innerHeight + 1))
            return `${name} is outside the view (${Math.round(r.top)}..${Math.round(r.bottom)})`;
          for (const fx of [0.15, 0.5, 0.85]) {
            for (const fy of [0.15, 0.5, 0.85]) {
              const x = r.left + r.width * fx;
              const y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height * fy));
              const hit = document.elementFromPoint(x, y);
              const own =
                hit &&
                (hit === el ||
                  el.contains(hit) ||
                  hit.contains(el) ||
                  (hit.closest("label") as HTMLLabelElement | null)?.control === el);
              if (!own)
                return `${name} is covered at (${Math.round(x)}, ${Math.round(y)}) by ${hit?.getAttribute("class")}`;
            }
          }
          return null;
        });
      const forward = browserName === "webkit" ? "Alt+Tab" : "Tab";
      const back = browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab";
      for (const chart of [0, 1]) {
        await page.locator(".tf-chart-choice button").nth(chart).click();
        await page.evaluate(() => scrollTo(0, 0));
        await page.locator("body").focus();
        const seen = new Set<string>();
        let last = "";
        for (let i = 0; i < 220; i++) {
          await page.keyboard.press(forward);
          const problem = await covered();
          expect(problem, `forward, chart ${chart}, Tab ${i + 1}`).toBeNull();
          last = await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 80) ?? "");
          if (seen.has(last)) continue;
          seen.add(last);
        }
        expect(seen.size, "the walk reached the exercises").toBeGreaterThan(40);
        for (let i = 0; i < 120; i++) {
          await page.keyboard.press(back);
          expect(await covered(), `back, chart ${chart}, Shift+Tab ${i + 1}`).toBeNull();
        }
        // A pointer reaches every answer of the exercises, after a jump to their stage too.
        await page.locator(".tf-stage-pill").nth(4).click();
        for (const radio of await lab.exercises.locator("input[type=radio]").all()) {
          await radio.scrollIntoViewIfNeeded();
          await radio.click({ trial: true, timeout: 2000 });
          await radio.focus();
          expect(await covered(), "an answer of the exercises").toBeNull();
        }
      }
    });
  }

  test("sideways, a focused control comes back into view inside the chart's own scroll box (R04-05)", async ({
    page,
  }) => {
    await page.setViewportSize(LANDSCAPE);
    await new Lab(page).open();
    // Without the browser's own scrolling, which came too late in WebKit on a slow Linux machine.
    for (const scrolled of [0, 300]) {
      const hidden = await page.evaluate(async (y) => {
        const frames = () =>
          new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const box = document.querySelector(".tf-workspace__visual") as HTMLElement;
        const button = document.querySelector(".tf-chart-choice button") as HTMLElement;
        /** How far the button reaches past the upper edge of what can be seen of its box, in px. */
        const past = () =>
          Math.max(0, box.getBoundingClientRect().top) - button.getBoundingClientRect().top;
        button.blur();
        scrollTo(0, y);
        box.scrollTop = box.scrollHeight;
        await frames();
        const before = past();
        button.focus({ preventScroll: true });
        await frames();
        return { before, after: past() };
      }, scrolled);
      expect(hidden.before, `page at ${scrolled}: the button starts out of view`).toBeGreaterThan(
        44,
      );
      expect(hidden.after, `page at ${scrolled}: the button is shown`).toBeLessThanOrEqual(1);
    }
  });

  test("contours and labels have enough contrast as they are drawn", async ({ page }) => {
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: theme });
      await new Lab(page).open();
      const found = await page.evaluate(() => {
        const canvas = document
          .createElement("canvas")
          .getContext("2d") as CanvasRenderingContext2D;
        const rgb = (css: string) => {
          canvas.clearRect(0, 0, 1, 1);
          canvas.fillStyle = css;
          canvas.fillRect(0, 0, 1, 1);
          return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const light = (c: number[]) =>
          c
            .map((v) => v / 255)
            .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
            .reduce((sum, v, i) => sum + v * ([0.2126, 0.7152, 0.0722][i] as number), 0);
        const ground = rgb(
          getComputedStyle(document.querySelector(".tf-path-surface-bg") as Element).fill,
        );
        const ratio = (e: Element, key: "stroke" | "fill") => {
          const s = getComputedStyle(e);
          let alpha =
            Number(s.opacity) * Number(key === "stroke" ? s.strokeOpacity : s.fillOpacity);
          for (let p = e.parentElement; p; p = p.parentElement)
            alpha *= Number(getComputedStyle(p).opacity);
          const mixed = rgb(s[key]).map((v, i) => v * alpha + (ground[i] as number) * (1 - alpha));
          const [a, b] = [light(mixed), light(ground)];
          return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        };
        const all = (s: string, key: "stroke" | "fill") =>
          Math.min(...[...document.querySelectorAll(s)].map((e) => ratio(e, key)));
        return {
          lines: all(".tf-path-contour", "stroke"),
          numbers: all(".tf-path-contour-label", "fill"),
          axes: all(".tf-path-svg text.tf-chart-label", "fill"),
        };
      });
      expect(found.lines, theme).toBeGreaterThanOrEqual(3);
      expect(found.numbers, theme).toBeGreaterThanOrEqual(4.5);
      expect(found.axes, theme).toBeGreaterThanOrEqual(4.5);
    }
  });
});
