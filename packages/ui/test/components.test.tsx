import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildChartCsv, ChartFrame, joinSeriesByStep } from "../src/components/ChartFrame.tsx";
import { CodeView } from "../src/components/CodeView.tsx";
import { ComparisonTable } from "../src/components/ComparisonTable.tsx";
import { HintLadder } from "../src/components/HintLadder.tsx";
import { EmptyDashboardState, Notice, PythonLoadingNotice } from "../src/components/Notice.tsx";
import { ParameterControl } from "../src/components/ParameterControl.tsx";
import {
  DRAW_PAD_BOT,
  DRAW_PAD_R,
  DRAW_PAD_TOP,
  DRAW_PAD_X,
  PredictionGate,
  pointerToDrawPoint,
} from "../src/components/PredictionGate.tsx";
import { RunBar } from "../src/components/RunBar.tsx";
import { StateInspector } from "../src/components/StateInspector.tsx";
import { MathFormula } from "../src/math/MathFormula.tsx";
import { DesignSystemSpecimen } from "../src/specimen/DesignSystemSpecimen.tsx";
import { GradientDescentSpecimen } from "../src/specimen/GradientDescentSpecimen.tsx";
import { WorkspaceShell } from "../src/workspace/WorkspaceShell.tsx";

describe("ChartFrame step-keyed join and truthful CSV export (F02, F03)", () => {
  const results = Array.from({ length: 11 }, (_, step) => ({ x: step, y: 25 - step * 2 }));
  const sparsePredictions = [
    { x: 0, y: 25 },
    { x: 5, y: 12 },
    { x: 10, y: 3 },
    { x: 15, y: 1 },
  ];

  it("joins prediction and result strictly by step key without shifting sparse predictions", () => {
    const rows = joinSeriesByStep(results, sparsePredictions);
    // 11 computed steps (0..10) + 1 future predicted step (15) = 12 rows
    expect(rows.map((r) => r.step)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15]);
    expect(rows[0]).toEqual({ step: 0, result: 25, prediction: 25 });
    expect(rows[1]).toEqual({ step: 1, result: 23, prediction: undefined });
    expect(rows[2]).toEqual({ step: 2, result: 21, prediction: undefined });
    expect(rows[5]).toEqual({ step: 5, result: 15, prediction: 12 });
    expect(rows[10]).toEqual({ step: 10, result: 5, prediction: 3 });
    expect(rows[11]).toEqual({ step: 15, result: undefined, prediction: 1 });
  });

  it("leaves missing predictions blank in CSV and includes truthful provenance header", () => {
    const rows = joinSeriesByStep(results, sparsePredictions);
    const csv = buildChartCsv(rows, {
      title: "Loss over step",
      includePrediction: true,
      provenance: "illustrative",
    });
    const lines = csv.split("\n");
    expect(lines[0]).toBe("# provenance: illustrative");
    expect(lines[1]).toBe("# title: Loss over step");
    expect(lines[2]).toBe("step,prediction,result");
    expect(lines[3]).toBe("0,25,25");
    expect(lines[4]).toBe("1,,23");
    expect(lines[5]).toBe("2,,21");
    expect(lines[8]).toBe("5,12,15");
    expect(lines[13]).toBe("10,3,5");
    expect(lines[14]).toBe("15,1,");
  });

  it("omits prediction column from CSV when learner made a text or choice prediction (F03)", () => {
    const rows = joinSeriesByStep(results, []);
    const csv = buildChartCsv(rows, {
      title: "Loss over step",
      includePrediction: false,
      provenance: "computed",
    });
    const lines = csv.split("\n");
    expect(lines[0]).toBe("# provenance: computed");
    expect(lines[2]).toBe("step,result");
    expect(lines[3]).toBe("0,25");
  });

  it("renders textual prediction note with zero prediction ink and zero delta bracket (F03)", () => {
    const html = renderToStaticMarkup(
      <ChartFrame
        locale="en"
        title="Loss"
        provenance="illustrative"
        xLabel="Step"
        yLabel="Loss"
        resultSeries={results}
        predictionTextNote="The loss explodes and goes above 1000"
        summary="Loss trajectory"
      />,
    );
    expect(html).toContain("The loss explodes and goes above 1000");
    expect(html).not.toContain("data-prediction-ink");
    expect(html).not.toContain("data-diff-bracket");
  });

  it("scales the difference-bracket threshold with ySpan rather than a fixed constant (F21)", () => {
    // Small domain [0, 0.01]: delta = 0.005 (50% of span, < 0.05 fixed) MUST show the bracket
    const smallHtml = renderToStaticMarkup(
      <ChartFrame
        locale="en"
        title="Small-scale loss"
        provenance="illustrative"
        xLabel="Step"
        yLabel="Loss"
        resultSeries={[
          { x: 0, y: 0.01 },
          { x: 5, y: 0.002 },
        ]}
        predictionSeries={[
          { x: 0, y: 0.01 },
          { x: 5, y: 0.007 },
        ]}
        summary="Small-scale test"
      />,
    );
    expect(smallHtml).toContain("data-diff-bracket");

    // Large domain [0, 10000]: delta = 10 (0.1% of span, > 0.05 fixed) MUST NOT show the bracket
    const largeHtml = renderToStaticMarkup(
      <ChartFrame
        locale="en"
        title="Large-scale loss"
        provenance="illustrative"
        xLabel="Step"
        yLabel="Loss"
        resultSeries={[
          { x: 0, y: 0 },
          { x: 5, y: 10_000 },
        ]}
        predictionSeries={[
          { x: 0, y: 0 },
          { x: 5, y: 9_990 },
        ]}
        summary="Large-scale test"
      />,
    );
    expect(largeHtml).not.toContain("data-diff-bracket");
  });

  it("renders extreme float64 domain (-1e308 to +1e308) with zero NaN coordinates in SVG", () => {
    const html = renderToStaticMarkup(
      <ChartFrame
        locale="en"
        title="Extreme domain"
        provenance="illustrative"
        xLabel="Step"
        yLabel="Value"
        resultSeries={[
          { x: 0, y: -1e308 },
          { x: 1, y: 1e308 },
        ]}
        summary="Extreme magnitude test"
      />,
    );
    expect(html).not.toContain("NaN");
  });
});

describe("PredictionGate pointer-to-data plot coordinate mapping (F15, C8)", () => {
  it("maps the top reference line to 28 and the zero axis to 0 across multiple pixel-true widths", () => {
    const rects = [
      { left: 0, top: 0, width: 240, height: 180 },
      { left: 40, top: 120, width: 320, height: 180 },
      { left: 16, top: 80, width: 480, height: 180 },
    ];
    for (const rect of rects) {
      const plotW = rect.width - DRAW_PAD_X - DRAW_PAD_R;
      const topY = rect.top + DRAW_PAD_TOP;
      const bottomY = rect.top + (rect.height - DRAW_PAD_BOT);
      const midX = rect.left + DRAW_PAD_X + plotW / 2;

      const topMapped = pointerToDrawPoint(midX, topY, rect, 5, 28, {
        width: rect.width,
        height: rect.height,
      });
      expect(topMapped.index).toBe(2);
      expect(topMapped.value).toBe(28);

      const bottomMapped = pointerToDrawPoint(midX, bottomY, rect, 5, 28, {
        width: rect.width,
        height: rect.height,
      });
      expect(bottomMapped.index).toBe(2);
      expect(bottomMapped.value).toBe(0);
    }
  });
});

describe("Rendered component markup coverage for all nine design-system components (F19)", () => {
  it("renders ParameterControl with unambiguous reset label and localized Bangla slider", () => {
    const en = renderToStaticMarkup(
      <ParameterControl
        locale="en"
        label="Learning rate"
        value={0.07}
        min={0.01}
        max={0.12}
        step={0.01}
        defaultValue={0.07}
        onChange={() => {}}
      />,
    );
    expect(en).toContain('aria-label="Reset: Learning rate"');
    expect(en).toContain('aria-label="Learning rate slider"');

    const bn = renderToStaticMarkup(
      <ParameterControl
        locale="bn"
        label="শেখার হার"
        value={0.07}
        min={0.01}
        max={0.12}
        step={0.01}
        defaultValue={0.07}
        onChange={() => {}}
      />,
    );
    expect(bn).toContain('aria-label="আগের মান: শেখার হার"');
    expect(bn).toContain('aria-label="শেখার হার স্লাইডার"');
  });

  it("renders RunBar with distinct display-limit state and unambiguous reset button (F05, F29)", () => {
    const html = renderToStaticMarkup(
      <RunBar
        locale="en"
        step={14}
        totalSteps={20}
        seed={42}
        status="display-limit"
        statusSummary="Stopped at the visualization display limit (10,000) after step 14."
        onRun={() => {}}
        onPause={() => {}}
        onStep={() => {}}
        onBack={() => {}}
        onReset={() => {}}
      />,
    );
    expect(html).toContain("Reset experiment");
    expect(html).toContain("tf-runbar__status--limit");
    expect(html).toContain("Stopped at the visualization display limit");
  });

  it("renders PredictionGate, StateInspector, ComparisonTable, HintLadder, CodeView, Notice, MathFormula, and WorkspaceShell", () => {
    const gate = renderToStaticMarkup(
      <PredictionGate
        locale="en"
        prompt="What will happen?"
        choices={[{ id: "a", label: "Drops smoothly" }]}
        onSubmit={() => {}}
      />,
    );
    expect(gate).toContain("Save prediction");

    const inspector = renderToStaticMarkup(
      <StateInspector
        locale="en"
        title="Current state"
        entries={[{ key: "loss", label: "Loss", value: 6463.24 }]}
      />,
    );
    expect(inspector).toContain("6463.2400");
    expect(inspector).toContain("Copy JSON");

    const table = renderToStaticMarkup(
      <ComparisonTable
        locale="en"
        title="Comparison"
        runALabel="Run A"
        runBLabel="Run B"
        rows={[
          { id: "loss", label: "Loss at step 20", runA: "2.4421", runB: "0.6860" },
          { id: "start", label: "Start position", runA: "(5, 1)", runB: "(5, 1)" },
        ]}
      />,
    );
    expect(table).toContain("2.4421");
    expect(table).toContain("Show 1 equal settings");

    const hints = renderToStaticMarkup(
      <HintLadder
        locale="en"
        title="Hints"
        hints={["Check the Hessian eigenvalue."]}
        fullSolution="Step size exceeds 2/L."
        allowSolution={false}
      />,
    );
    expect(hints).not.toContain("Show full solution");

    const code = renderToStaticMarkup(
      <CodeView
        locale="en"
        title="Update step"
        code="x = x - eta * gx"
        language="python"
        activeLine={1}
        termLinks={[{ match: "eta", termId: "eta" }]}
      />,
    );
    expect(code).toContain('data-term-id="eta"');

    const notice = renderToStaticMarkup(
      <PythonLoadingNotice
        locale="bn"
        sizeLabel="11.4 MB"
        percent={60}
        onContinueWithoutPython={() => {}}
      />,
    );
    expect(notice).toContain("৬০%");
    expect(notice).toContain("১১.৪ MB");
    expect(notice).not.toContain("60%");

    const plainNotice = renderToStaticMarkup(
      <Notice kind="error" title="Import failed" message="Invalid record." />,
    );
    expect(plainNotice).toContain('role="alert"');

    const emptyDash = renderToStaticMarkup(
      <EmptyDashboardState title="Empty cohort" description="No fake numbers." />,
    );
    expect(emptyDash).toContain("Empty cohort");

    const formula = renderToStaticMarkup(
      <MathFormula
        locale="en"
        spokenText="Hessian matrix"
        latex="H = \begin{bmatrix} 1 & 0 \\ 0 & 25 \end{bmatrix}"
      >
        <mtable>
          <mtr>
            <mtd>
              <mn>1</mn>
            </mtd>
          </mtr>
        </mtable>
      </MathFormula>,
    );
    expect(formula).toContain("<mtable>");
    expect(formula).toContain("Hessian matrix");

    const shell = renderToStaticMarkup(
      <WorkspaceShell
        locale="en"
        title="Gradient descent"
        siteName="TensorFoundry"
        switchLanguageHref="/bn/workspace/"
        designSystemHref="/en/design-system/"
        statusHref="/"
        conceptSteps={[{ id: "c1", label: "Gradient descent", status: "current" }]}
        visual={<div>Chart</div>}
        runBar={<div>RunBar</div>}
        prediction={<div>Prediction</div>}
        controls={<div>Controls</div>}
        guidance={<div>Guidance</div>}
      />,
    );
    expect(shell).toContain("<dialog");
    expect(shell).toContain("Development specimen");
  });

  it("renders initial workspace without leaking final loss, behavior labels, or solution (F04)", () => {
    const html = renderToStaticMarkup(
      <GradientDescentSpecimen
        locale="en"
        siteName="TensorFoundry"
        switchLanguageHref="/bn/workspace/"
        designSystemHref="/en/design-system/"
        statusHref="/"
      />,
    );
    expect(html).not.toContain("2.4421");
    expect(html).not.toContain("0.6860");
    expect(html).not.toContain("Damped");
    expect(html).not.toContain("Divergent");
    expect(html).not.toContain("Show full solution");
    expect(html).toContain("Run 20 steps");
    expect(html).toContain("η = 0.04");
    expect(html).toContain("η = 0.07");
    expect(html).toContain("η = 0.09");
  });

  it("renders DesignSystemSpecimen with corrected 2.4421, valid Bangla conjuncts, and extended MathML (F11, F24, F30)", () => {
    const en = renderToStaticMarkup(
      <DesignSystemSpecimen
        locale="en"
        siteName="TensorFoundry"
        switchLanguageHref="/bn/design-system/"
        workspaceHref="/en/workspace/"
        statusHref="/"
      />,
    );
    expect(en).toContain("2.4421");
    expect(en).not.toContain("2.4414");

    const bn = renderToStaticMarkup(
      <DesignSystemSpecimen
        locale="bn"
        siteName="TensorFoundry"
        switchLanguageHref="/en/design-system/"
        workspaceHref="/bn/workspace/"
        statusHref="/"
      />,
    );
    expect(bn).toContain("২.৪৪২১");
    expect(bn).not.toContain("২.৪৪১৪");
    expect(bn).toContain("গঞ্জ");
    expect(bn).toContain("সঞ্চয়");
    expect(bn).not.toContain("সঞ্জয়");
    expect(bn).toContain("<mtable>");
    expect(bn).toContain("<munderover>");
    expect(bn).toContain("<mfrac>");
  });

  it("renders separate SVG path segments across gaps and retains spikes on 5,001+ point charts (P04 gate)", () => {
    const longWithGap = Array.from({ length: 5_500 }, (_, i) => ({
      x: i,
      y: i === 1 ? 900 : i === 2_750 ? Number.NaN : 5,
    }));
    const html = renderToStaticMarkup(
      <ChartFrame
        title="Long run"
        provenance="computed"
        xLabel="Step"
        yLabel="Loss"
        resultSeries={longWithGap}
        summary="Long run with spike and gap"
      />,
    );
    expect(html).not.toContain("NaN");
    // Two separate trajectory <path> elements prove the gap at step 2,750 was not bridged
    const pathMatches = html.match(/<path class="tf-line-computed"/g) ?? [];
    expect(pathMatches.length).toBe(2);
    // Axis scale includes the 900 spike at step 1 (not cropped to ~5)
    expect(html).toContain("1000");
    // A9i: Explicit missing/non-finite loss point renders an em dash in the table and never draws y = 0
    const gapHtml = renderToStaticMarkup(
      <ChartFrame
        title="Gap check"
        provenance="computed"
        xLabel="Step"
        yLabel="Loss"
        resultSeries={[
          { x: 0, y: 25 },
          { x: 1, y: null },
          { x: 2, y: 12 },
        ]}
        summary="Gap at step 1"
      />,
    );
    const gapPaths = gapHtml.match(/<path class="tf-line-computed"[^>]*>/g) ?? [];
    expect(gapPaths.length).toBe(2); // Two separate segments around the null gap — never bridged through 0
    for (const p of gapPaths) {
      expect(p).not.toContain("L");
    }
    expect(gapHtml).not.toContain("NaN");
  });
});
