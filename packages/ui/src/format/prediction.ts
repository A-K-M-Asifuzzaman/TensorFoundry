import type { PredictionChoice, PredictionSubmission } from "../components/PredictionGate.tsx";
import { STRINGS } from "../i18n/strings.ts";
import { type Locale, toLocaleDigits } from "./numbers.ts";

/** One line that says what was predicted, in the language of the page. */
export function describePrediction(
  prediction: Omit<PredictionSubmission, "summary">,
  choices: readonly PredictionChoice[],
  locale: Locale,
): string {
  const { mode, unknown, choiceId, drawnSeries, typedValue } = prediction;
  const t = STRINGS[locale];
  if (unknown) return t.predictionDontKnow;
  if (mode === "choose") return choices.find((c) => c.id === choiceId)?.label ?? choiceId ?? "";
  if (mode === "draw") {
    return (drawnSeries ?? [])
      .map(({ x, y }) => toLocaleDigits(`${x}: ${Number(y).toFixed(1)}`, locale))
      .join(" · ");
  }
  return typedValue || t.predictionTextNotKept;
}
