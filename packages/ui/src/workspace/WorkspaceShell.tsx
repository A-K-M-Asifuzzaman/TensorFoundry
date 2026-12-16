import { type ReactNode, useEffect, useState } from "react";
import type { Locale } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";
import type { ThemeName } from "../tokens/tokens.ts";

export interface ConceptStep {
  readonly id: string;
  readonly label: string;
  readonly status: "done" | "current" | "next";
}

export interface WorkspaceShellProps {
  readonly locale: Locale;
  readonly title: string;
  readonly siteName: string;
  readonly switchLanguageHref: string;
  readonly designSystemHref: string;
  readonly statusHref: string;
  readonly conceptSteps: readonly ConceptStep[];
  readonly visual: ReactNode;
  readonly controls: ReactNode;
  readonly guidance: ReactNode;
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

export function useTheme(): readonly [ThemeName, () => void] {
  const [theme, setTheme] = useState<ThemeName>("light");

  useEffect(() => {
    const prefs = readPrefs();
    const initial: ThemeName =
      prefs.theme ??
      (window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  const toggle = () => {
    setTheme((prev) => {
      const next: ThemeName = prev === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      writePrefs({ theme: next });
      return next;
    });
  };

  return [theme, toggle] as const;
}

const STATUS_MARK: Record<ConceptStep["status"], string> = {
  done: "✓",
  current: "▸",
  next: "○",
};

export function WorkspaceShell({
  locale,
  title,
  siteName,
  switchLanguageHref,
  designSystemHref,
  statusHref,
  conceptSteps,
  visual,
  controls,
  guidance,
}: WorkspaceShellProps) {
  const t = STRINGS[locale];
  const [theme, toggleTheme] = useTheme();
  const [pathCollapsed, setPathCollapsed] = useState(false);
  const [guidanceCollapsed, setGuidanceCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const prefs = readPrefs();
    if (prefs.pathCollapsed !== undefined) setPathCollapsed(prefs.pathCollapsed);
    if (prefs.guidanceCollapsed !== undefined) setGuidanceCollapsed(prefs.guidanceCollapsed);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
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

  const pathNav = (
    <nav aria-label={t.conceptPath}>
      <h2 className="tf-subheading">{t.conceptPath}</h2>
      <ol className="tf-path-list">
        {conceptSteps.map((step) => (
          <li
            key={step.id}
            className="tf-path-item"
            data-status={step.status}
            aria-current={step.status === "current" ? "step" : undefined}
          >
            <span aria-hidden="true">{STATUS_MARK[step.status]}</span>
            <span>{step.label}</span>
          </li>
        ))}
      </ol>
    </nav>
  );

  return (
    <div className="tf-workspace">
      <a className="tf-skip-link" href="#workspace-main">
        {t.skipToMain}
      </a>
      <header className="tf-workspace__bar">
        <div className="tf-workspace__title-row">
          <button
            type="button"
            className="tf-btn tf-btn--touch tf-workspace__drawer-trigger"
            aria-expanded={drawerOpen}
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
          <h1 className="tf-title">{title}</h1>
        </div>
        <div className="tf-topbar__nav">
          <button
            type="button"
            className="tf-btn tf-workspace__collapse-path"
            aria-pressed={pathCollapsed}
            onClick={togglePath}
          >
            {t.toggleConceptPath}
          </button>
          <button
            type="button"
            className="tf-btn tf-workspace__collapse-guidance"
            aria-pressed={guidanceCollapsed}
            onClick={toggleGuidance}
          >
            {t.toggleGuidance}
          </button>
          <a className="tf-btn" href={designSystemHref}>
            {t.navSpecimen}
          </a>
          <button
            type="button"
            className="tf-btn tf-btn--touch"
            aria-pressed={theme === "dark"}
            onClick={toggleTheme}
          >
            {theme === "light" ? t.themeDark : t.themeLight}
          </button>
          <a
            className="tf-btn tf-btn--touch"
            href={switchLanguageHref}
            hrefLang={t.switchLanguageHrefSuffix}
            lang={t.switchLanguageHrefSuffix}
          >
            {t.switchLanguageLabel}
          </a>
        </div>
      </header>

      <main
        id="workspace-main"
        className="tf-workspace__grid"
        data-path-collapsed={pathCollapsed ? "true" : "false"}
        data-guidance-collapsed={guidanceCollapsed ? "true" : "false"}
      >
        <aside className="tf-workspace__path">{pathNav}</aside>
        <div className="tf-workspace__center">
          <div className="tf-workspace__visual">{visual}</div>
          <div className="tf-workspace__right-scroll">
            <div className="tf-workspace__controls">{controls}</div>
            <aside
              className="tf-workspace__guidance tf-workspace__guidance--inline"
              aria-label={t.guidance}
            >
              {guidance}
            </aside>
          </div>
        </div>
      </main>

      {drawerOpen ? (
        <>
          <div
            className="tf-drawer-backdrop"
            aria-hidden="true"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="tf-drawer" role="dialog" aria-modal="true" aria-label={t.conceptPath}>
            <button
              type="button"
              className="tf-btn tf-btn--touch"
              onClick={() => setDrawerOpen(false)}
            >
              {t.closeConceptPath}
            </button>
            {pathNav}
          </div>
        </>
      ) : null}
    </div>
  );
}
