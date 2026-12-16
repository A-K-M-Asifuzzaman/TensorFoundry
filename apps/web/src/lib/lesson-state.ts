/**
 * Single shared browser-storage module for non-PII lesson learning state (docs/astro-integration.md).
 * Rules: versioned schema, treats all stored data as untrusted, works when storage is blocked or full,
 * and never stores names, emails, or personal identifiers.
 */

const STORAGE_KEY = "tf_lesson_state_v1";
const SCHEMA_VERSION = 1 as const;

export interface StoredLessonState {
  readonly version: typeof SCHEMA_VERSION;
  readonly theme?: "light" | "dark";
  readonly freeExploration?: boolean;
  readonly predictedHypotheses: readonly string[];
}

const DEFAULT_STATE: StoredLessonState = {
  version: SCHEMA_VERSION,
  predictedHypotheses: [],
};

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function loadLessonState(): StoredLessonState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw || raw.length > 16_384) return DEFAULT_STATE;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainRecord(parsed) || parsed.version !== SCHEMA_VERSION) return DEFAULT_STATE;
    const theme = parsed.theme === "light" || parsed.theme === "dark" ? parsed.theme : undefined;
    const freeExploration =
      typeof parsed.freeExploration === "boolean" ? parsed.freeExploration : undefined;
    const predictedHypotheses = Array.isArray(parsed.predictedHypotheses)
      ? parsed.predictedHypotheses
          .filter((item): item is string => typeof item === "string" && item.length <= 256)
          .slice(0, 64)
      : [];
    return {
      version: SCHEMA_VERSION,
      ...(theme ? { theme } : {}),
      ...(freeExploration !== undefined ? { freeExploration } : {}),
      predictedHypotheses,
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveLessonState(next: Partial<Omit<StoredLessonState, "version">>): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadLessonState();
    const merged: StoredLessonState = {
      version: SCHEMA_VERSION,
      ...(next.theme !== undefined
        ? { theme: next.theme }
        : current.theme !== undefined
          ? { theme: current.theme }
          : {}),
      ...(next.freeExploration !== undefined
        ? { freeExploration: next.freeExploration }
        : current.freeExploration !== undefined
          ? { freeExploration: current.freeExploration }
          : {}),
      predictedHypotheses: (next.predictedHypotheses ?? current.predictedHypotheses).slice(0, 64),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Storage blocked or quota exceeded — degrade silently without breaking the lesson.
  }
}
