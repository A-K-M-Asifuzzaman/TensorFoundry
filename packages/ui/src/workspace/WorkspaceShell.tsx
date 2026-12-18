import { type ReactNode, useEffect, useRef, useState } from "react";
import type { Locale } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";
import type { ThemeName } from "../tokens/tokens.ts";

export interface ConceptStep {
  readonly id: string;
  readonly label: string;
  readonly status: "example-prior" | "current" | "example-next";
}

export interface WorkspaceShellProps {
  readonly locale: Locale;
  readonly title: string;
  readonly siteName: string;
  readonly switchLanguageHref: string;
  readonly designSystemHref?: string;
  readonly badgeLabel?: string;
  readonly badgeTone?: "precomputed" | "computed";
  readonly statusHref: string;
  readonly conceptSteps: readonly ConceptStep[];
  readonly preGrid?: ReactNode;
  readonly visual: ReactNode;
  readonly runBar: ReactNode;
  readonly prediction: ReactNode;
  readonly controls: ReactNode;
  readonly guidance: ReactNode;
  /** Lesson variant: what comes after the experiment, below the instrument. */
  readonly after?: ReactNode;
  /** Lesson variant: the short code of the lesson, beside the site name. */
  readonly code?: string;
  /** Optional layout variant ("lesson" removes mobile nested chart scroll and stabilizes tablet header wrapping). */
  readonly variant?: "specimen" | "lesson";
}

const STORAGE_KEY = "tf-ui-prefs/1";

interface StoredPrefs {
  readonly theme?: ThemeName;
  readonly pathCollapsed?: boolean;
  readonly guidanceCollapsed?: boolean;
}

function readPrefs(): StoredPrefs {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed !== "object" || parsed === null) return {};
    const obj = parsed as Record<string, unknown>;
    return {
      ...(obj.theme === "light" || obj.theme === "dark" ? { theme: obj.theme } : {}),
      ...(typeof obj.pathCollapsed === "boolean" ? { pathCollapsed: obj.pathCollapsed } : {}),
      ...(typeof obj.guidanceCollapsed === "boolean"
        ? { guidanceCollapsed: obj.guidanceCollapsed }
        : {}),
    };
  } catch {
    return {};
  }
}

function writePrefs(patch: Partial<StoredPrefs>): void {
  try {
    const current = readPrefs();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...current, ...patch }));
  } catch {
    // Storage may be blocked or full; keep working in memory.
  }
}

export function useTheme(): readonly [ThemeName, (next: ThemeName) => void] {
  const [theme, setThemeState] = useState<ThemeName>("light");

  useEffect(() => {
    const prefs = readPrefs();
    const initial: ThemeName =
      prefs.theme ??
      (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setThemeState(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  const setTheme = (next: ThemeName) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    writePrefs({ theme: next });
  };

  return [theme, setTheme] as const;
}

/** Explicit two-option segmented theme switcher so label and aria-pressed never contradict (F29). */
export function ThemeSwitcher({
  locale,
  theme,
  onSelect,
}: {
  readonly locale: Locale;
  readonly theme: ThemeName;
  readonly onSelect: (next: ThemeName) => void;
}) {
  const t = STRINGS[locale];
  return (
    <fieldset className="tf-segmented tf-fieldset-reset">
      <legend className="tf-sr-only">{t.themeGroupLabel}</legend>
      <button
        type="button"
        className={`tf-btn tf-btn--compact tf-segmented__btn ${theme === "light" ? "tf-btn--selected" : ""}`}
        aria-pressed={theme === "light"}
        onClick={() => onSelect("light")}
      >
        {t.themeLight}
      </button>
      <button
        type="button"
        className={`tf-btn tf-btn--compact tf-segmented__btn ${theme === "dark" ? "tf-btn--selected" : ""}`}
        aria-pressed={theme === "dark"}
        onClick={() => onSelect("dark")}
      >
        {t.themeDark}
      </button>
    </fieldset>
  );
}

const STATUS_MARK: Record<ConceptStep["status"], string> = {
  "example-prior": "·",
  current: "▸",
  "example-next": "○",
};

export function WorkspaceShell({
  locale,
  title,
  siteName,
  switchLanguageHref,
  designSystemHref,
  badgeLabel,
  badgeTone = "precomputed",
  statusHref,
  conceptSteps,
  preGrid,
  visual,
  runBar,
  prediction,
  controls,
  guidance,
  after,
  code,
  variant = "specimen",
}: WorkspaceShellProps) {
  const t = STRINGS[locale];
  const [theme, setTheme] = useTheme();
  // In a lesson the instrument gets the width; the path is one press away.
  const [pathCollapsed, setPathCollapsed] = useState(variant === "lesson");
  const [guidanceCollapsed, setGuidanceCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const prefs = readPrefs();
    if (prefs.pathCollapsed !== undefined) setPathCollapsed(prefs.pathCollapsed);
    if (prefs.guidanceCollapsed !== undefined) setGuidanceCollapsed(prefs.guidanceCollapsed);
  }, []);

  // Native <dialog>.showModal() traps focus, blocks covered page, handles Escape, and restores focus (F08)
  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (drawerOpen) {
      if (!dlg.open) dlg.showModal();
      closeBtnRef.current?.focus();
    } else if (dlg.open) {
      dlg.close();
      triggerRef.current?.focus();
    }
  }, [drawerOpen]);

  const togglePath = () => {
    setPathCollapsed((v) => {
      const next = !v;
      writePrefs({ pathCollapsed: next });
      return next;
    });
  };

  const toggleGuidance = () => {
    setGuidanceCollapsed((v) => {
      const next = !v;
      writePrefs({ guidanceCollapsed: next });
      return next;
    });
  };

  const statusText = (s: ConceptStep["status"]) =>
    s === "example-prior"
      ? t.pathStatusExampleDone
      : s === "current"
        ? t.pathStatusCurrent
        : t.pathStatusUpcoming;

  const renderPathList = (showHeading: boolean) => (
    <>
      <div className="tf-path-header">
        {showHeading ? <h2 className="tf-subheading">{t.conceptPath}</h2> : null}
        <span className="tf-badge tf-badge--illustrative">{t.provenanceIllustrative}</span>
      </div>
      <ol className="tf-path-list">
        {conceptSteps.map((step) => (
          <li
            key={step.id}
            className="tf-path-item"
            data-status={step.status}
            aria-current={step.status === "current" ? "step" : undefined}
          >
            <span aria-hidden="true">{STATUS_MARK[step.status]}</span>
            <span>
              {step.label}
              <span className="tf-sr-only"> ({statusText(step.status)})</span>
            </span>
          </li>
        ))}
      </ol>
    </>
  );

  const renderPathNav = (showHeading: boolean) => (
    <nav aria-label={t.conceptPath}>{renderPathList(showHeading)}</nav>
  );

  return (
    <div
      className={`tf-workspace tf-workspace--lab ${variant === "lesson" ? "tf-workspace--lesson" : ""}`}
    >
      <a className="tf-skip-link" href="#workspace-main">
        {t.skipToMain}
      </a>
      <header className="tf-workspace__bar">
        <div className="tf-workspace__title-row">
          <button
            ref={triggerRef}
            type="button"
            className="tf-btn tf-btn--compact tf-workspace__drawer-trigger"
            aria-expanded={drawerOpen}
            aria-controls="concept-path-dialog"
            onClick={() => setDrawerOpen(true)}
          >
            {t.openConceptPath}
          </button>
          <a className="tf-topbar__name" href={statusHref}>
            {siteName}
          </a>
          <span className="tf-muted" aria-hidden="true">
            /
          </span>
          {code ? <span className="tf-workspace__code">{code}</span> : null}
          <h1 className="tf-workspace__heading">{title}</h1>
          {badgeLabel || variant === "specimen" ? (
            <span
              className={`tf-badge tf-badge--${badgeTone}`}
              data-provenance={badgeTone === "computed" ? "computed" : undefined}
            >
              {badgeLabel ?? t.devSpecimenBadge}
            </span>
          ) : null}
        </div>
        <div className="tf-topbar__nav">
          <fieldset className="tf-segmented tf-fieldset-reset tf-workspace__panel-toggles">
            <legend className="tf-sr-only">
              {locale === "bn" ? "প্যানেল দেখান বা লুকান" : "Toggle side panels"}
            </legend>
            <button
              type="button"
              className={`tf-btn tf-btn--compact tf-segmented__btn ${!pathCollapsed ? "tf-btn--selected" : ""}`}
              aria-pressed={!pathCollapsed}
              onClick={togglePath}
            >
              {t.toggleConceptPath}
            </button>
            <button
              type="button"
              className={`tf-btn tf-btn--compact tf-segmented__btn ${!guidanceCollapsed ? "tf-btn--selected" : ""}`}
              aria-pressed={!guidanceCollapsed}
              onClick={toggleGuidance}
            >
              {t.toggleGuidance}
            </button>
          </fieldset>
          {designSystemHref ? (
            <a className="tf-btn tf-btn--compact" href={designSystemHref}>
              {t.navSpecimen}
            </a>
          ) : null}
          <ThemeSwitcher locale={locale} theme={theme} onSelect={setTheme} />
          <a
            className="tf-btn tf-btn--compact"
            href={switchLanguageHref}
            hrefLang={t.switchLanguageHrefSuffix}
            lang={t.switchLanguageHrefSuffix}
          >
            {t.switchLanguageLabel}
          </a>
        </div>
      </header>

      {preGrid ? (
        <main id="workspace-main" className="tf-workspace__main">
          <div className="tf-lesson-reading-band">{preGrid}</div>
          <div
            className="tf-workspace__grid"
            data-path-collapsed={pathCollapsed ? "true" : "false"}
            data-guidance-collapsed={guidanceCollapsed ? "true" : "false"}
          >
            <aside className="tf-workspace__path">{renderPathNav(true)}</aside>
            {variant === "lesson" ? (
              <>
                <div className="tf-workspace__prediction-slot">{prediction}</div>
                <div className="tf-workspace__center-col">
                  <div className="tf-workspace__visual">{visual}</div>
                  <div className="tf-workspace__runbar-slot">{runBar}</div>
                  <div className="tf-workspace__controls">{controls}</div>
                </div>
                <aside className="tf-workspace__guidance" aria-label={t.guidance}>
                  {guidance}
                </aside>
                {after ? <div className="tf-workspace__after">{after}</div> : null}
              </>
            ) : (
              <>
                <div className="tf-workspace__center-col">
                  <div className="tf-workspace__visual">{visual}</div>
                  <div className="tf-workspace__runbar-slot">{runBar}</div>
                  <div className="tf-workspace__controls">{controls}</div>
                </div>
                <div className="tf-workspace__right-col">
                  <div className="tf-workspace__prediction-slot">{prediction}</div>
                  <aside className="tf-workspace__guidance" aria-label={t.guidance}>
                    {guidance}
                  </aside>
                </div>
              </>
            )}
          </div>
        </main>
      ) : (
        <main
          id="workspace-main"
          className="tf-workspace__grid"
          data-path-collapsed={pathCollapsed ? "true" : "false"}
          data-guidance-collapsed={guidanceCollapsed ? "true" : "false"}
        >
          <aside className="tf-workspace__path">{renderPathNav(true)}</aside>
          <div className="tf-workspace__center-col">
            <div className="tf-workspace__visual">{visual}</div>
            <div className="tf-workspace__runbar-slot">{runBar}</div>
            <div className="tf-workspace__controls">{controls}</div>
          </div>
          <div className="tf-workspace__right-col">
            <div className="tf-workspace__prediction-slot">{prediction}</div>
            <aside className="tf-workspace__guidance" aria-label={t.guidance}>
              {guidance}
            </aside>
          </div>
        </main>
      )}

      <dialog
        id="concept-path-dialog"
        ref={dialogRef}
        className="tf-drawer-dialog"
        aria-label={t.conceptPath}
        onCancel={(e) => {
          e.preventDefault();
          setDrawerOpen(false);
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) setDrawerOpen(false);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setDrawerOpen(false);
        }}
      >
        <div className="tf-drawer-dialog__inner">
          <div className="tf-drawer-dialog__head">
            <h2 className="tf-subheading">{t.conceptPath}</h2>
            <button
              ref={closeBtnRef}
              type="button"
              className="tf-btn tf-btn--touch"
              onClick={() => setDrawerOpen(false)}
            >
              {t.closeConceptPath}
            </button>
          </div>
          <div className="tf-path-nav">{renderPathList(false)}</div>
        </div>
      </dialog>
    </div>
  );
}
