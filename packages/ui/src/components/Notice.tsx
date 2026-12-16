import type { ReactNode } from "react";
import { type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";

export type NoticeKind = "info" | "warning" | "error" | "success" | "offline";

export interface NoticeProps {
  readonly kind: NoticeKind;
  readonly title: string;
  readonly message: string;
  readonly actionLabel?: string;
  readonly onAction?: () => void;
  readonly actionHref?: string;
  readonly children?: ReactNode;
}

const KIND_SYMBOL: Record<NoticeKind, string> = {
  info: "i",
  warning: "!",
  error: "×",
  success: "✓",
  offline: "○",
};

export function Notice({
  kind,
  title,
  message,
  actionLabel,
  onAction,
  actionHref,
  children,
}: NoticeProps) {
  const role = kind === "error" || kind === "warning" ? "alert" : "status";
  return (
    <div className={`tf-notice tf-notice--${kind}`} role={role}>
      <div className="tf-notice__body">
        <p className="tf-notice__title">
          <span aria-hidden="true">[{KIND_SYMBOL[kind]}] </span>
          {title}
        </p>
        <p className="tf-notice__text">{message}</p>
        {children}
      </div>
      {actionLabel && actionHref ? (
        <a className="tf-btn tf-btn--compact" href={actionHref}>
          {actionLabel}
        </a>
      ) : actionLabel && onAction ? (
        <button type="button" className="tf-btn tf-btn--compact" onClick={onAction}>
          {actionLabel}
        </button>
      ) : null}
    </div>
  );
}

export interface PythonLoadingStateProps {
  readonly locale?: Locale;
  readonly sizeLabel: string;
  readonly percent: number;
  readonly onContinueWithoutPython: () => void;
}

/** Platform state: Loading Python (size, progress, and "continue without Python"). */
export function PythonLoadingNotice({
  locale = "en",
  sizeLabel,
  percent,
  onContinueWithoutPython,
}: PythonLoadingStateProps) {
  const t = STRINGS[locale];
  const clamped = Math.max(0, Math.min(100, Math.round(percent)));
  const pctText = toLocaleDigits(`${clamped}%`, locale);
  const localizedSize = toLocaleDigits(sizeLabel, locale);
  const title =
    locale === "bn"
      ? `পাইথন রানটাইম লোড হচ্ছে (${localizedSize})`
      : `Loading Python runtime (${sizeLabel})`;
  const message =
    locale === "bn"
      ? `${pctText} সম্পন্ন। ইন্টারেক্টিভ ল্যাবরেটরি পাইথন ছাড়াই কাজ করে।`
      : `${pctText} downloaded. Interactive laboratories continue working without Python.`;

  return (
    <Notice
      kind="info"
      title={title}
      message={message}
      actionLabel={t.continueWithoutPython}
      onAction={onContinueWithoutPython}
    >
      <progress className="tf-progress" max={100} value={clamped} aria-label={title} />
    </Notice>
  );
}

export interface EmptyDashboardStateProps {
  readonly title: string;
  readonly description: string;
}

/** Platform state: Empty dashboard — explains what will appear and when, with NO sample numbers. */
export function EmptyDashboardState({ title, description }: EmptyDashboardStateProps) {
  return (
    <section className="tf-empty" aria-label={title}>
      <h3 className="tf-subheading">{title}</h3>
      <p className="tf-muted">{description}</p>
    </section>
  );
}
