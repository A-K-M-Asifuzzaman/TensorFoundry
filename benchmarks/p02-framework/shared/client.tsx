/** The interactive part of both lessons, and the learning state that they share. */
import { ENGLISH, GradientDescentLab, type LabText } from "@tensorfoundry/lab-ui";
import { EMPTY_GATE, type Gate } from "@tensorfoundry/runtime";
import type { WorkerLike } from "@tensorfoundry/runtime/client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { LESSONS } from "./lesson";

type Learning = { readonly language: "en" | "bn"; readonly gate: Gate };
const EMPTY: Learning = { language: "en", gate: EMPTY_GATE };
const KEY = "benchmark-learning";

// One store for all islands of a page. Session storage carries it over a full page load, which is
// how Astro changes the lesson. Next.js keeps the module alive, and uses the same code.
let learning: Learning | null = null;
const listeners = new Set<() => void>();

function read(): Learning {
  if (!learning) {
    const stored = sessionStorage.getItem(KEY);
    learning = stored ? (JSON.parse(stored) as Learning) : EMPTY;
  }
  return learning;
}

function change(next: (old: Learning) => Learning) {
  learning = next(read());
  sessionStorage.setItem(KEY, JSON.stringify(learning));
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const useLearning = () => useSyncExternalStore(subscribe, read, () => EMPTY);

// A draft for this comparison, not reviewed and never published. The rest stays English.
const BANGLA: LabText = {
  ...ENGLISH,
  title: "গ্রেডিয়েন্ট ডিসেন্ট",
  settings: "পরীক্ষা",
  surface: "পৃষ্ঠ",
  lr: "লার্নিং রেট",
  steps: "ধাপ",
  prediction: "পূর্বানুমান",
  record: "পূর্বানুমান লিখুন",
  controls: "চালানো",
  run: "চালান",
  resume: "আবার চালান",
  pause: "থামান",
  step: "পরের ধাপ",
  reset: "শুরু থেকে",
  cancel: "বাতিল",
  result: "ফলাফল",
};

export function LanguageToggle() {
  const { language } = useLearning();
  useEffect(() => {
    document.documentElement.dataset.language = language;
  }, [language]);
  const other = language === "en" ? "bn" : "en";
  return (
    <button type="button" lang={other} onClick={() => change((l) => ({ ...l, language: other }))}>
      {other === "bn" ? "বাংলা" : "English"}
    </button>
  );
}

export function Lab({ index, createWorker }: { index: 0 | 1; createWorker: () => WorkerLike }) {
  const { language, gate } = useLearning();
  const onGate = useCallback(
    (next: (gate: Gate) => Gate) => change((l) => ({ ...l, gate: next(l.gate) })),
    [],
  );
  return (
    <GradientDescentLab
      createWorker={createWorker}
      text={language === "bn" ? BANGLA : ENGLISH}
      initial={{ surface: LESSONS[index].surface }}
      gate={gate}
      onGate={onGate}
    />
  );
}
