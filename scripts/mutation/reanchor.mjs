// Mutations whose text the remediation P04-C04 rewrote. Each is the same fault, planted at the place
// where the code now makes that decision. The original find and replace are kept by the case lists;
// the runner reports a re-anchored case as such. An auditor can reject a re-anchoring and count the
// case as not detected.
const T = "apps/web/src/lib/truth-model.ts",
  X = "apps/web/src/lib/explanation-engine.ts",
  P = "apps/web/src/components/TrajectoryPathChart.tsx",
  S = "apps/web/src/lib/lesson-state.ts";
// id: [file, find, replace, why]
export const REANCHOR = {
  R8: [
    X,
    "const holds = snap.evidence.truth[choice as PredictionId];",
    'return "supported";\n  const holds = snap.evidence.truth[choice as PredictionId];',
    "the verdict is now read from the step evidence (740f753); an early return, as at the baseline, so that it compiles",
  ],
  H05: [
    T,
    'seen.crossings === 0\n            ? "one-side"',
    'seen.crossings !== 0\n            ? "one-side"',
    "the same lines, indented one level deeper under the new floor case (740f753)",
  ],
  H13: [
    P,
    "formatTick(v, locale, ticks.length > 1",
    "formatTick(Math.round(v), locale, ticks.length > 1",
    "the two-decimal formatter was replaced by formatTick for the axes (2e3c44c)",
  ],
  H14: [
    P,
    "{formatTick(lvl.level, locale)}",
    "{formatTick(lvl.level * 2, locale)}",
    "the contour label now uses formatTick (2e3c44c)",
  ],
  X2: [
    S,
    '  if (e.answer === "") return s;\n',
    "  return s;\n",
    "persistence version 3 restores an entry in redo() (c041b98)",
  ],
  N09: [
    T,
    "const grew = steps >= 2 && last > first * (1 + MARGIN);",
    "const grew = steps >= 2 && last > first * 0.01;",
    "growth is now decided on executed steps in stepEvidence (740f753)",
  ],
  N25: [
    S,
    "if (!result || result.finalStep !== e.seen) return null;",
    "if (!result || result.finalStep < e.seen) return null;",
    "the step count of a restored run is checked in redo() (c041b98)",
  ],
  N27: [
    S,
    "if (prediction && known?.seen && !same(known.submission, prediction)) return null;",
    "if (prediction && !known?.seen && known && !same(known.submission, prediction)) return null;",
    "a second prediction for a seen result is refused in redo() (c041b98)",
  ],
  N28: [
    S,
    "const current = view ? kept.get(view.current) : undefined;",
    "const current = view ? [...kept.values()][0] : undefined;",
    "the attempt shown after a reload is chosen in restoreDoc() (c041b98)",
  ],
  N29: [
    S,
    "recent.has(e.id) || e.id === cycle || shown.has(e.id)",
    "recent.has(e.id) || (e.id === cycle && recent.has(e.id)) || shown.has(e.id)",
    "retention moved to retain() (c041b98)",
  ],
};
