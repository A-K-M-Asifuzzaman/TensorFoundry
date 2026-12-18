import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import type { GradientDescentConfig } from "@tensorfoundry/kernels";
import {
  buildMechanismChallenge,
  evaluatePrediction,
  runOf,
} from "../../src/lib/explanation-engine.ts";
import { judge, STATEMENTS } from "../../src/lib/truth-model.ts";
import { choice, finished } from "./helpers.ts";

/**
 * The reference is reference/tf_reference/statements.py. It reads each sentence literally and
 * checks it on a run with 60 digits. It shares no code and no rule with the website.
 */
const reference = JSON.parse(
  readFileSync(
    new URL("../../../../reference/fixtures/pl-04-sentences.json", import.meta.url),
    "utf8",
  ),
) as {
  leftOutBecauseChaotic: number;
  rows: [string, number, number, number, number, ...string[]][];
};

const cases = reference.rows.map(([surface, x0, y0, lr, steps, explanations, predictions]) => {
  const config = { surface, x0, y0, lr, steps } as GradientDescentConfig;
  return {
    config,
    name: JSON.stringify(config),
    explanations: (explanations as string).split(" "),
    predictions: (predictions as string).split(" "),
  };
});

describe("Every sentence that is graded, against the independent reference", () => {
  it("covers enough: every surface, every sentence that can be true, few runs left out", () => {
    assert.ok(cases.length > 1000);
    assert.ok(reference.leftOutBecauseChaotic < 0.01 * cases.length);
    for (const [surface, ids] of Object.entries(STATEMENTS)) {
      const here = cases.filter((c) => c.config.surface === surface);
      const missing = ids.filter((id) => !here.some((c) => c.explanations.includes(id)));
      // These two are wrong for every setting of the saddle. They are only offered as wrong.
      assert.deepEqual(missing, surface === "saddle" ? ["both-shrink", "x-flip"] : [], surface);
    }
  });

  it("the accepted explanation is true, and every other one on offer is false", () => {
    for (const { config, name, explanations } of cases) {
      const snap = finished(config);
      const { choices, correctId } = buildMechanismChallenge(snap, "en");
      assert.ok(explanations.includes(correctId), `${name}: ${correctId} is accepted but false`);
      const offered = choices.map((c) => c.id);
      assert.ok(offered.includes(correctId), name);
      assert.equal(new Set(offered).size, offered.length, name);
      assert.ok(offered.length >= 3, `${name}: only ${offered}`);
      for (const id of offered) {
        if (id === correctId) continue;
        assert.ok(!explanations.includes(id), `${name}: ${id} is refused but true`);
      }
      for (const id of judge(runOf(snap)).alsoTrue) assert.ok(!offered.includes(id), name);
    }
  });

  it("a prediction is only called fitting if it is true, and only called wrong if it is false", () => {
    const counts = { supported: 0, contradicted: 0, insufficient_evidence: 0 };
    for (const { config, name, predictions } of cases) {
      for (const id of ["shrinks", "oscillates-shrinks", "cycles", "grows", "stationary"]) {
        const { kind } = evaluatePrediction(finished(config, choice(id)), "", "en");
        const where = `${name}: "${id}" is ${predictions.includes(id)}, shown as ${kind}`;
        if (kind === "supported") assert.ok(predictions.includes(id), where);
        else if (kind === "contradicted") assert.ok(!predictions.includes(id), where);
        else assert.equal(kind, "insufficient_evidence", where);
        counts[kind as keyof typeof counts]++;
      }
    }
    // "Not enough steps" must stay the answer for runs that settle nothing, not a way out.
    assert.ok(counts.supported > 500 && counts.contradicted > 2000, JSON.stringify(counts));
  });

  it("English and Bangla offer the same sentences, in the same order, with the same answer", () => {
    for (const { config, name } of cases) {
      const snap = finished(config);
      const [en, bn] = (["en", "bn"] as const).map((l) => buildMechanismChallenge(snap, l));
      assert.equal(en?.correctId, bn?.correctId, name);
      assert.deepEqual(
        en?.choices.map((c) => c.id),
        bn?.choices.map((c) => c.id),
        name,
      );
      for (const text of [
        bn?.prompt,
        bn?.correctFeedback,
        ...(bn?.choices ?? []).map((c) => c.label),
      ]) {
        assert.match(text ?? "", /[ঀ-৿]/, name);
        assert.doesNotMatch(text ?? "", /[a-z]{4,}|undefined|NaN/, `${name}: ${text}`);
      }
      for (const text of [en?.prompt, en?.correctFeedback]) {
        assert.doesNotMatch(text ?? "", /undefined|NaN|[ঀ-৿]/, name);
      }
    }
  });
});
