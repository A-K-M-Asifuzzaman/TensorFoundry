import { useState } from "react";
import { ChartFrame } from "../components/ChartFrame.tsx";
import { CodeView } from "../components/CodeView.tsx";
import { ComparisonTable } from "../components/ComparisonTable.tsx";
import { HintLadder } from "../components/HintLadder.tsx";
import { EmptyDashboardState, Notice, PythonLoadingNotice } from "../components/Notice.tsx";
import { ParameterControl } from "../components/ParameterControl.tsx";
import { PredictionGate, type PredictionSubmission } from "../components/PredictionGate.tsx";
import { RunBar } from "../components/RunBar.tsx";
import { StateInspector } from "../components/StateInspector.tsx";
import { formatNumber, type Locale, toLocaleDigits } from "../format/numbers.ts";
import { STRINGS } from "../i18n/strings.ts";
import { LinkedMathTerm, MathFormula, useLinkedTerm } from "../math/MathFormula.tsx";
import { auditThemeContrast } from "../tokens/contrast.ts";
import { DATA_CLASSES, DESIGN_TOKENS_VERSION, THEME_COLORS } from "../tokens/tokens.ts";
import { ThemeSwitcher, useTheme } from "../workspace/WorkspaceShell.tsx";
import { ILLUSTRATIVE_GD_PRESETS } from "./GradientDescentSpecimen.tsx";

export interface DesignSystemSpecimenProps {
  readonly locale: Locale;
  readonly siteName: string;
  readonly switchLanguageHref: string;
  readonly workspaceHref: string;
  readonly statusHref: string;
}

/** Validated Bangla conjunct clusters (F24: গঞ্জ for ঞ্জ; সঞ্চয় separately for ঞ্চ). */
const BANGLA_CONJUNCTS = [
  "ক্ষ (শিক্ষা)",
  "জ্ঞ (বিজ্ঞান)",
  "ঞ্জ (গঞ্জ)",
  "ঞ্চ (সঞ্চয়)",
  "ত্ত (উত্তম)",
  "ন্ত্র (যন্ত্র)",
  "শ্চ (নিশ্চয়)",
  "ষ্ক (পরিষ্কার)",
  "দ্ধ (সিদ্ধান্ত)",
  "স্ট্র (স্ট্রিং)",
  "হ্ম (ব্রহ্মপুত্র)",
] as const;

const SAMPLE_CODE = `def update_theta(theta: float, grad: float, eta: float) -> float:
    # Deterministic update without hidden state
    return theta - eta * grad`;

export function DesignSystemSpecimen({
  locale,
  siteName,
  switchLanguageHref,
  workspaceHref,
  statusHref,
}: DesignSystemSpecimenProps) {
  const t = STRINGS[locale];
  const [theme, setTheme] = useTheme();
  const [paramVal, setParamVal] = useState(0.07);
  const [gateSubmission, setGateSubmission] = useState<PredictionSubmission | null>(null);
  const [greyscale, setGreyscale] = useState(false);
  const [pythonDismissed, setPythonDismissed] = useState(false);
  const [demoStep, setDemoStep] = useState(6);
  const linked = useLinkedTerm();

  const colors = THEME_COLORS[theme];
  const checks = auditThemeContrast(theme);
  const failing = checks.filter((c) => !c.pass);

  const ratioFor = (pair: string) => {
    const found = checks.find((c) => c.pair === pair);
    return found ? `${toLocaleDigits(found.ratio.toFixed(1), locale)}:1` : "—";
  };

  const loss20For04 = ILLUSTRATIVE_GD_PRESETS["0.04"][20]?.loss;
  const loss20For07 = ILLUSTRATIVE_GD_PRESETS["0.07"][20]?.loss;

  return (
    <div className="tf-page-shell">
      <a className="tf-skip-link" href="#specimen-main">
        {t.skipToMain}
      </a>

      <header className="tf-topbar">
        <div className="tf-topbar__brand">
          <a className="tf-topbar__name" href={statusHref}>
            {siteName}
          </a>
          <span className="tf-muted">
            {t.workingNameNote} · v{DESIGN_TOKENS_VERSION}
          </span>
          <span className="tf-badge tf-badge--precomputed">{t.devSpecimenBadge}</span>
        </div>
        <nav
          className="tf-topbar__nav"
          aria-label={locale === "bn" ? "নমুনা নেভিগেশন" : "Specimen navigation"}
        >
          <a className="tf-btn tf-btn--compact" href={statusHref}>
            {t.navStatus}
          </a>
          <a className="tf-btn tf-btn--compact tf-btn--primary" href={workspaceHref}>
            {t.navWorkspace}
          </a>
          <ThemeSwitcher locale={locale} theme={theme} onSelect={setTheme} />
          <a
            className="tf-btn tf-btn--compact"
            href={switchLanguageHref}
            hrefLang={t.switchLanguageHrefSuffix}
            lang={t.switchLanguageHrefSuffix}
          >
            {t.switchLanguageLabel}
          </a>
        </nav>
      </header>

      <main id="specimen-main" className="tf-specimen">
        {/* 1. Intro & Direction */}
        <section className="tf-section" aria-labelledby="sec-intro">
          <h1 className="tf-title" id="sec-intro">
            {locale === "bn"
              ? "ডিজাইন সিস্টেম: দাগ-আঁকা যন্ত্রের ভাষা"
              : "Design system: the marked-up instrument"}
          </h1>
          <p className="tf-prose">
            {locale === "bn"
              ? "এই ইন্টারফেসটি একটি নির্ভুল বৈজ্ঞানিক যন্ত্রের মতো শান্ত ও স্পষ্ট। শিক্ষার্থীর নিজের আঁকা অনুমান গেরুয়া ড্যাশ রেখায় দেখানো হয়, আর হিসাবকৃত বা চিত্রিত ফলাফল নীল অখণ্ড রেখায় দেখা যায়। রঙ ছাড়াও রেখার ধরন, চিহ্নের আকৃতি এবং পার্থক্যের বন্ধনী দিয়ে দুটোকে আলাদা করা যায়।"
              : "Every surface stays quiet like a calibrated laboratory instrument so the learner's own prediction ink stands out. Learner-drawn predictions appear in ochre with a dashed line; results appear in blue with a solid line and a thin difference bracket."}
          </p>
        </section>

        {/* 2. Colour & Interaction Tokens */}
        <section className="tf-section" aria-labelledby="sec-tokens">
          <h2 className="tf-heading" id="sec-tokens">
            {locale === "bn"
              ? "রঙের টোকেন ও WCAG ২.২ AA কনট্রাস্ট যাচাই"
              : "Colour tokens and WCAG 2.2 AA contrast audit"}
          </h2>
          <p className="tf-muted">
            {locale === "bn"
              ? `সক্রিয় থিমে ${toLocaleDigits(String(checks.length), locale)}টি জোড়া পরীক্ষিত, ব্যর্থ: ${toLocaleDigits(String(failing.length), locale)}।`
              : `${checks.length} token and interaction-state pairs verified in ${theme} theme; failures: ${failing.length}.`}
          </p>
          <div className="tf-swatch-table">
            {[
              { cls: "bg", name: "background", hex: colors.background, ratio: "—" },
              { cls: "panel", name: "panel", hex: colors.panel, ratio: "—" },
              { cls: "ink", name: "ink", hex: colors.ink, ratio: ratioFor("ink on panel") },
              {
                cls: "ink-muted",
                name: "ink-muted",
                hex: colors.inkMuted,
                ratio: ratioFor("ink-muted on panel"),
              },
              { cls: "rule", name: "rule", hex: colors.rule, ratio: ratioFor("rule on panel") },
              {
                cls: "computed",
                name: "computed",
                hex: colors.computed,
                ratio: ratioFor("computed on panel"),
              },
              {
                cls: "prediction",
                name: "prediction",
                hex: colors.prediction,
                ratio: ratioFor("prediction on panel"),
              },
              { cls: "error", name: "error", hex: colors.error, ratio: ratioFor("error on panel") },
              {
                cls: "success",
                name: "success",
                hex: colors.success,
                ratio: ratioFor("success on panel"),
              },
            ].map((s) => (
              <div key={s.name} className="tf-swatch">
                <span className={`tf-swatch__chip tf-swatch__chip--${s.cls}`} aria-hidden="true" />
                <div className="tf-swatch__meta">
                  <span className="tf-swatch__name">{s.name}</span>
                  <span className="tf-swatch__detail">
                    {s.hex} · {s.ratio}
                  </span>
                </div>
              </div>
            ))}
          </div>

          <h3 className="tf-subheading">
            {locale === "bn"
              ? "ওকাবে-ইতো বর্ণান্ধ-সহায়ক শ্রেণি (কেবল চিহ্ন ও রেখার জন্য, লেখার জন্য নয়)"
              : "Okabe-Ito colour-blind safe data classes (marks only; labels stay in ink)"}
          </h3>
          <div className="tf-swatch-table">
            {DATA_CLASSES.map((dc, idx) => (
              <div key={dc.id} className="tf-swatch">
                <span
                  className={`tf-swatch__chip tf-swatch__chip--class-${["a", "b", "c", "d"][idx]}`}
                  aria-hidden="true"
                />
                <div className="tf-swatch__meta">
                  <span className="tf-swatch__name">{locale === "bn" ? dc.nameBn : dc.nameEn}</span>
                  <span className="tf-swatch__detail">
                    {dc.hex} · {dc.shape} · {ratioFor(`data-class ${dc.id} mark on panel`)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* 3. Typography, Bangla Conjuncts, Extended Mathematics & Code Specimen (F12, F24, F30) */}
        <section className="tf-section" aria-labelledby="sec-type">
          <h2 className="tf-heading" id="sec-type">
            {locale === "bn"
              ? "টাইপোগ্রাফি, যুক্তাক্ষর, গণিত ও কোড নমুনা"
              : "Typography, Bangla conjuncts, mathematics and code specimen"}
          </h2>

          <div className="tf-specimen-grid">
            <div className="tf-type-sample" lang="en">
              <span className="tf-muted">English · Anek Latin + Noto Serif (18/30 px)</span>
              <p className="tf-title">Lesson title 32 / 40</p>
              <p className="tf-heading">Section heading 22 / 30</p>
              <p className="tf-prose">
                Gradient descent updates each parameter opposite the local slope. Because narrow
                valleys curve sharply along one axis, choosing a step size above two over the
                maximum curvature causes overshoot instead of convergence.
              </p>
              <p className="tf-mono">
                Tabular figures: 0.0700 · 1.171194 · 0.003171 · 0.685974 · undefined →{" "}
                {formatNumber(undefined, { locale: "en" })}
              </p>
            </div>

            <div className="tf-type-sample" lang="bn">
              <span className="tf-muted">বাংলা · Anek Bangla + Noto Serif Bengali (18/33 px)</span>
              <p className="tf-title">পাঠের শিরোনাম ৩২ / ৪০</p>
              <p className="tf-heading">অধ্যায়ের শিরোনাম ২২ / ৩০</p>
              <p className="tf-prose">
                গ্রেডিয়েন্ট ডিসেন্ট প্রতিটি ধাপে স্থানীয় ঢালের বিপরীত দিকে প্যারামিটার পরিবর্তন করে। সরু উপত্যকায়
                একটি অক্ষে বক্রতা বেশি হওয়ায় লার্নিং রেট স্থিতিশীলতার সীমা ছাড়িয়ে গেলে মানটি দ্রুত দুলতে দুলতে অনেক
                বড় হয়ে যায়।
              </p>
              <ul
                className="tf-conjunct-grid"
                aria-label={locale === "bn" ? "বাংলা যুক্তাক্ষর নমুনা" : "Bangla conjunct rendering check"}
              >
                {BANGLA_CONJUNCTS.map((item) => (
                  <li key={item} className="tf-conjunct-cell">
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="tf-specimen-grid">
            <MathFormula
              locale={locale}
              label={locale === "bn" ? "সমীকরণ ও কোড সংযোগ নমুনা" : "Linked update equation specimen"}
              latex="\theta_{t+1} = \theta_t - \eta \nabla L(\theta_t)"
              spokenText={
                locale === "bn"
                  ? "থিটা টি প্লাস ওয়ান সমান থিটা টি বিয়োগ ইটা গুণ নাবলা এল অব থিটা টি"
                  : "theta at t plus 1 equals theta at t minus eta times the gradient of L at theta t"
              }
              linkedTerms={[
                { id: "theta", symbol: "θ", meaning: locale === "bn" ? "প্যারামিটার" : "parameter" },
                {
                  id: "eta",
                  symbol: "η",
                  meaning: locale === "bn" ? "লার্নিং রেট" : "learning rate",
                },
                { id: "grad", symbol: "∇L", meaning: locale === "bn" ? "গ্রেডিয়েন্ট" : "gradient" },
              ]}
              activeTermId={linked.activeTermId}
              pinnedTermId={linked.pinnedTermId}
              onTermHover={linked.onHover}
              onTermPin={linked.onTogglePin}
              onTermClear={linked.onClear}
            >
              <mrow>
                <LinkedMathTerm
                  termId="theta"
                  activeTermId={linked.activeTermId}
                  onTermHover={linked.onHover}
                  onTermPin={linked.onTogglePin}
                >
                  <msub>
                    <mi>θ</mi>
                    <mrow>
                      <mi>t</mi>
                      <mo>+</mo>
                      <mn>1</mn>
                    </mrow>
                  </msub>
                </LinkedMathTerm>
                <mo>=</mo>
                <LinkedMathTerm
                  termId="theta"
                  activeTermId={linked.activeTermId}
                  onTermHover={linked.onHover}
                  onTermPin={linked.onTogglePin}
                >
                  <msub>
                    <mi>θ</mi>
                    <mi>t</mi>
                  </msub>
                </LinkedMathTerm>
                <mo>−</mo>
                <LinkedMathTerm
                  termId="eta"
                  activeTermId={linked.activeTermId}
                  onTermHover={linked.onHover}
                  onTermPin={linked.onTogglePin}
                >
                  <mi>η</mi>
                </LinkedMathTerm>
                <mo>·</mo>
                <LinkedMathTerm
                  termId="grad"
                  activeTermId={linked.activeTermId}
                  onTermHover={linked.onHover}
                  onTermPin={linked.onTogglePin}
                >
                  <mrow>
                    <mo>∇</mo>
                    <mi>L</mi>
                    <mo>(</mo>
                    <msub>
                      <mi>θ</mi>
                      <mi>t</mi>
                    </msub>
                    <mo>)</mo>
                  </mrow>
                </LinkedMathTerm>
              </mrow>
            </MathFormula>

            <CodeView
              title={locale === "bn" ? "CSP-নিরাপদ কোড প্রদর্শন" : "CSP-safe highlighted code"}
              code={SAMPLE_CODE}
              language="python"
              activeLine={3}
              termLinks={[
                { match: "theta", termId: "theta" },
                { match: "grad", termId: "grad" },
                { match: "eta", termId: "eta" },
              ]}
              activeTermId={linked.activeTermId}
              pinnedTermId={linked.pinnedTermId}
              onTermHover={linked.onHover}
              onTermPin={linked.onTogglePin}
              onTermClear={linked.onClear}
              locale={locale}
            />
          </div>

          {/* F30: Extended MathML structures — fractions, partial derivatives, superscripts, summations, matrix, wide scrolling equation */}
          <div className="tf-specimen-grid">
            <MathFormula
              locale={locale}
              label={
                locale === "bn" ? "ভগ্নাংশ ও আংশিক ডেরিভেটিভ" : "Fraction and partial derivative"
              }
              latex="\frac{\partial f}{\partial y} = \frac{\partial}{\partial y}\left(\frac{x^2 + 25y^2}{2}\right) = 25y"
              spokenText={
                locale === "bn"
                  ? "আংশিক ডেরিভেটিভ ডেল এফ বাই ডেল ওয়াই সমান এক্স স্কয়ার প্লাস ২৫ ওয়াই স্কয়ার ভাগ ২ এর ওয়াই সাপেক্ষে আংশিক ডেরিভেটিভ সমান ২৫ ওয়াই"
                  : "Partial derivative of f with respect to y equals the partial derivative with respect to y of the fraction x squared plus 25 y squared over 2, which equals 25 y"
              }
            >
              <mrow>
                <mfrac>
                  <mrow>
                    <mo>∂</mo>
                    <mi>f</mi>
                  </mrow>
                  <mrow>
                    <mo>∂</mo>
                    <mi>y</mi>
                  </mrow>
                </mfrac>
                <mo>=</mo>
                <mfrac>
                  <mo>∂</mo>
                  <mrow>
                    <mo>∂</mo>
                    <mi>y</mi>
                  </mrow>
                </mfrac>
                <mo>(</mo>
                <mfrac>
                  <mrow>
                    <msup>
                      <mi>x</mi>
                      <mn>2</mn>
                    </msup>
                    <mo>+</mo>
                    <mn>25</mn>
                    <msup>
                      <mi>y</mi>
                      <mn>2</mn>
                    </msup>
                  </mrow>
                  <mn>2</mn>
                </mfrac>
                <mo>)</mo>
                <mo>=</mo>
                <mn>25</mn>
                <mi>y</mi>
              </mrow>
            </MathFormula>

            <MathFormula
              locale={locale}
              label={locale === "bn" ? "সমষ্টি ও হেসিয়ান ম্যাট্রিক্স" : "Summation and Hessian matrix"}
              latex="L(\theta) = \frac{1}{n}\sum_{i=1}^{n} (y_i - \hat{y}_i)^2,\quad H = \begin{bmatrix} 1 & 0 \\ 0 & 25 \end{bmatrix}"
              spokenText={
                locale === "bn"
                  ? "এল অব থিটা সমান ১ ভাগ এন গুণ আই সমান ১ থেকে এন পর্যন্ত ওয়াই আই বিয়োগ ওয়াই হ্যাট আই হোল স্কয়ারের সমষ্টি, এবং ২ বাই ২ হেসিয়ান ম্যাট্রিক্স এইচ এর প্রথম সারি ১ শূন্য এবং দ্বিতীয় সারি শূন্য ২৫"
                  : "Loss L of theta equals one over n times the sum from i equals 1 to n of y sub i minus y hat sub i squared, and the 2 by 2 Hessian matrix H has rows 1, 0 and 0, 25"
              }
            >
              <mrow>
                <mi>L</mi>
                <mo>(</mo>
                <mi>θ</mi>
                <mo>)</mo>
                <mo>=</mo>
                <mfrac>
                  <mn>1</mn>
                  <mi>n</mi>
                </mfrac>
                <munderover>
                  <mo>∑</mo>
                  <mrow>
                    <mi>i</mi>
                    <mo>=</mo>
                    <mn>1</mn>
                  </mrow>
                  <mi>n</mi>
                </munderover>
                <msup>
                  <mrow>
                    <mo>(</mo>
                    <msub>
                      <mi>y</mi>
                      <mi>i</mi>
                    </msub>
                    <mo>−</mo>
                    <msub>
                      <mover>
                        <mi>y</mi>
                        <mo>^</mo>
                      </mover>
                      <mi>i</mi>
                    </msub>
                    <mo>)</mo>
                  </mrow>
                  <mn>2</mn>
                </msup>
                <mo>,</mo>
                <mspace width="1em" />
                <mi>H</mi>
                <mo>=</mo>
                <mo>[</mo>
                <mtable>
                  <mtr>
                    <mtd>
                      <mn>1</mn>
                    </mtd>
                    <mtd>
                      <mn>0</mn>
                    </mtd>
                  </mtr>
                  <mtr>
                    <mtd>
                      <mn>0</mn>
                    </mtd>
                    <mtd>
                      <mn>25</mn>
                    </mtd>
                  </mtr>
                </mtable>
                <mo>]</mo>
              </mrow>
            </MathFormula>
          </div>

          {/* Wide equation that scrolls inside its own box without scrolling the page (F30) */}
          <MathFormula
            locale={locale}
            label={
              locale === "bn"
                ? "প্রশস্ত সমীকরণ (নিজস্ব স্ক্রল বক্স)"
                : "Wide equation (scrolls inside its own box)"
            }
            latex="f(x + \Delta x, y + \Delta y) = f(x,y) + \frac{\partial f}{\partial x}\Delta x + \frac{\partial f}{\partial y}\Delta y + \frac{1}{2}\frac{\partial^2 f}{\partial x^2}(\Delta x)^2 + \frac{\partial^2 f}{\partial x \partial y}\Delta x \Delta y + \frac{1}{2}\frac{\partial^2 f}{\partial y^2}(\Delta y)^2"
            spokenText={
              locale === "bn"
                ? "দুই চলকের দ্বিতীয়-ক্রমের টেইলর সম্প্রসারণ সমীকরণ"
                : "Second-order Taylor expansion of f of x plus delta x, y plus delta y with first and second partial derivatives"
            }
          >
            <mrow>
              <mi>f</mi>
              <mo>(</mo>
              <mi>x</mi>
              <mo>+</mo>
              <mo>Δ</mo>
              <mi>x</mi>
              <mo>,</mo>
              <mi>y</mi>
              <mo>+</mo>
              <mo>Δ</mo>
              <mi>y</mi>
              <mo>)</mo>
              <mo>=</mo>
              <mi>f</mi>
              <mo>(</mo>
              <mi>x</mi>
              <mo>,</mo>
              <mi>y</mi>
              <mo>)</mo>
              <mo>+</mo>
              <mfrac>
                <mrow>
                  <mo>∂</mo>
                  <mi>f</mi>
                </mrow>
                <mrow>
                  <mo>∂</mo>
                  <mi>x</mi>
                </mrow>
              </mfrac>
              <mo>Δ</mo>
              <mi>x</mi>
              <mo>+</mo>
              <mfrac>
                <mrow>
                  <mo>∂</mo>
                  <mi>f</mi>
                </mrow>
                <mrow>
                  <mo>∂</mo>
                  <mi>y</mi>
                </mrow>
              </mfrac>
              <mo>Δ</mo>
              <mi>y</mi>
              <mo>+</mo>
              <mfrac>
                <mn>1</mn>
                <mn>2</mn>
              </mfrac>
              <mfrac>
                <mrow>
                  <msup>
                    <mo>∂</mo>
                    <mn>2</mn>
                  </msup>
                  <mi>f</mi>
                </mrow>
                <mrow>
                  <mo>∂</mo>
                  <msup>
                    <mi>x</mi>
                    <mn>2</mn>
                  </msup>
                </mrow>
              </mfrac>
              <msup>
                <mrow>
                  <mo>(</mo>
                  <mo>Δ</mo>
                  <mi>x</mi>
                  <mo>)</mo>
                </mrow>
                <mn>2</mn>
              </msup>
              <mo>+</mo>
              <mfrac>
                <mrow>
                  <msup>
                    <mo>∂</mo>
                    <mn>2</mn>
                  </msup>
                  <mi>f</mi>
                </mrow>
                <mrow>
                  <mo>∂</mo>
                  <mi>x</mi>
                  <mo>∂</mo>
                  <mi>y</mi>
                </mrow>
              </mfrac>
              <mo>Δ</mo>
              <mi>x</mi>
              <mo>Δ</mo>
              <mi>y</mi>
              <mo>+</mo>
              <mfrac>
                <mn>1</mn>
                <mn>2</mn>
              </mfrac>
              <mfrac>
                <mrow>
                  <msup>
                    <mo>∂</mo>
                    <mn>2</mn>
                  </msup>
                  <mi>f</mi>
                </mrow>
                <mrow>
                  <mo>∂</mo>
                  <msup>
                    <mi>y</mi>
                    <mn>2</mn>
                  </msup>
                </mrow>
              </mfrac>
              <msup>
                <mrow>
                  <mo>(</mo>
                  <mo>Δ</mo>
                  <mi>y</mi>
                  <mo>)</mo>
                </mrow>
                <mn>2</mn>
              </msup>
            </mrow>
          </MathFormula>
        </section>

        {/* 4. Component Gallery in All Required States */}
        <section className="tf-section" aria-labelledby="sec-components">
          <h2 className="tf-heading" id="sec-components">
            {locale === "bn"
              ? "সকল কম্পোনেন্ট ও অবস্থার নমুনা"
              : "All nine components across interaction and failure states"}
          </h2>

          <PredictionGate
            locale={locale}
            prompt={
              locale === "bn"
                ? "লার্নিং রেট দ্বিগুণ করলে ক্ষতির রেখা কেমন আচরণ করবে?"
                : "How will the loss curve behave if the learning rate doubles?"
            }
            allowedModes={["draw", "choose", "type"]}
            initialMode="draw"
            drawMaxY={28}
            drawSteps={[0, 5, 10, 15, 20]}
            initialDrawPoints={[25, null, null, null, null]}
            choices={[
              {
                id: "faster",
                label: locale === "bn" ? "দ্রুত কমবে" : "Decreases faster without oscillating",
              },
              {
                id: "osc",
                label: locale === "bn" ? "দুলতে দুলতে কমবে" : "Oscillates with shrinking amplitude",
              },
              {
                id: "div",
                label: locale === "bn" ? "অস্থিতিশীল হবে" : "Moves away from the minimum",
              },
            ]}
            submitted={gateSubmission}
            onSubmit={setGateSubmission}
          />

          <div className="tf-specimen-grid">
            <div>
              <ParameterControl
                label={locale === "bn" ? "সক্রিয় প্যারামিটার (η)" : "Active parameter (η)"}
                value={paramVal}
                defaultValue={0.07}
                min={0.01}
                max={0.12}
                step={0.01}
                locale={locale}
                onChange={setParamVal}
              />
              <button
                type="button"
                className="tf-btn tf-btn--compact"
                onClick={() => setParamVal(0.04)}
              >
                {locale === "bn" ? "বাইরে থেকে η = ০.০৪ প্রয়োগ করুন" : "Apply external η = 0.04"}
              </button>
            </div>
            <ParameterControl
              label={locale === "bn" ? "অবৈধ অবস্থার উদাহরণ" : "Invalid state example"}
              value={0.12}
              defaultValue={0.07}
              min={0.01}
              max={0.12}
              step={0.01}
              locale={locale}
              forcedInvalidMessage={
                locale === "bn"
                  ? "মান ০.০১ থেকে ০.১২-এর মধ্যে হতে হবে।"
                  : "Value exceeds the permitted maximum (0.12)."
              }
              onChange={() => undefined}
            />
            <ParameterControl
              label={locale === "bn" ? "নিষ্ক্রিয় প্যারামিটার" : "Disabled state example"}
              value={20}
              defaultValue={20}
              min={1}
              max={500}
              step={1}
              unit={locale === "bn" ? "ধাপ" : "steps"}
              locale={locale}
              disabled
              disabledReason={
                locale === "bn"
                  ? "রান চলাকালীন ধাপ সংখ্যা বদলানো যায় না। আগে থামান।"
                  : "Step count is locked while a run is active. Pause to edit."
              }
              onChange={() => undefined}
            />
          </div>

          <RunBar
            locale={locale}
            regionLabel={
              locale === "bn" ? "ইন্টারেক্টিভ নিয়ন্ত্রণ বার নমুনা" : "Interactive run controls example"
            }
            step={demoStep}
            totalSteps={20}
            seed={42}
            status="idle"
            onRun={() => setDemoStep(20)}
            onPause={() => undefined}
            onStep={() => setDemoStep((s) => Math.min(20, s + 1))}
            onBack={() => setDemoStep((s) => Math.max(0, s - 1))}
            onReset={() => setDemoStep(0)}
            onSeedChange={() => undefined}
          />
          <RunBar
            locale={locale}
            regionLabel={
              locale === "bn" ? "দীর্ঘ হিসাব চলাকালীন বার নমুনা" : "Computing over 300ms example"
            }
            step={1450}
            totalSteps={5000}
            seed={42}
            status="computing-slow"
            onRun={() => undefined}
            onPause={() => undefined}
            onStep={() => undefined}
            onBack={() => undefined}
            onReset={() => undefined}
          />
          <RunBar
            locale={locale}
            regionLabel={
              locale === "bn" ? "অসীম বা বিচ্যুত অবস্থার বার নমুনা" : "Non-finite divergence example"
            }
            step={9}
            totalSteps={20}
            seed={42}
            status="diverged"
            statusSummary={
              locale === "bn"
                ? "ধাপ ১০-এ অসীম মান এসেছে; ধাপ ৯-এর শেষ সসীম অবস্থা (x = ৩.১২, y = −৮.৪৫, ক্ষতি = ৮৯৭.৪) দেখানো হচ্ছে।"
                : "Non-finite overflow occurred at step 10. Showing the last finite state at step 9 (x = 3.12, y = −8.45, loss = 897.4)."
            }
            onRun={() => undefined}
            onPause={() => undefined}
            onStep={() => undefined}
            onBack={() => undefined}
            onReset={() => undefined}
          />

          <ChartFrame
            title={
              locale === "bn"
                ? "অনুমান বনাম গতিপথ (অনুপস্থিত মান কখনো শূন্য হিসেবে আঁকা হয় না)"
                : "Drawn prediction vs. trajectory (undefined gaps are never drawn as zero)"
            }
            provenance="illustrative"
            locale={locale}
            xLabel={locale === "bn" ? "ধাপ" : "Step"}
            yLabel={locale === "bn" ? "ক্ষতি" : "Loss"}
            xDomain={[0, 12]}
            predictionSeries={[
              { x: 0, y: 12 },
              { x: 4, y: 7.5 },
              { x: 8, y: 4.5 },
              { x: 12, y: 2.5 },
            ]}
            resultSeries={[
              { x: 0, y: 12.5 },
              { x: 4, y: 5.2 },
              { x: 6, y: undefined },
              { x: 8, y: 2.1 },
              { x: 12, y: 0.9 },
            ]}
            greyscale={greyscale}
            summary={
              locale === "bn"
                ? "ধাপ ৬-এ মান অসংজ্ঞায়িত (undefined), তাই রেখায় স্পষ্ট ফাঁক রয়েছে এবং সারণিতে শূন্যের বদলে ড্যাশ (—) দেখানো হয়েছে।"
                : "Step 6 is undefined, producing an explicit gap in the plotted curve and an em dash in the table instead of zero."
            }
            extraActions={
              <button
                type="button"
                className={`tf-btn tf-btn--compact ${greyscale ? "tf-btn--selected" : ""}`}
                aria-pressed={greyscale}
                onClick={() => setGreyscale((g) => !g)}
              >
                {t.greyscaleToggle}
              </button>
            }
          />

          <div className="tf-specimen-grid">
            <StateInspector
              title={locale === "bn" ? "স্টেট ইন্সপেক্টর" : "State inspector"}
              locale={locale}
              entries={[
                { key: "x", label: "x", value: 1.171194, previous: 1.259348 },
                { key: "y", label: "y", value: 0.003171, previous: -0.004228 },
                {
                  key: "missing",
                  label: locale === "bn" ? "ঐচ্ছিক পরিমাপ" : "optional_metric",
                  value: undefined,
                  previous: undefined,
                },
              ]}
            />
            <HintLadder
              locale={locale}
              title={locale === "bn" ? "ধাপে ধাপে ইঙ্গিত" : "Hint ladder"}
              initialRevealed={1}
              hints={[
                locale === "bn"
                  ? "বৃহত্তম বক্রতা নির্ণয় করুন।"
                  : "Check the largest curvature along either coordinate axis.",
                locale === "bn" ? "স্থিতিশীলতার জন্য η < 2/L প্রয়োজন।" : "Stability requires η < 2/L.",
              ]}
              fullSolution={
                locale === "bn"
                  ? "L = ২৫ হলে স্থিতিশীলতার সীমা ০.০৮।"
                  : "With L = 25, the stability limit is 0.08."
              }
            />
          </div>

          <ComparisonTable
            locale={locale}
            title={
              locale === "bn" ? "তুলনা সারণি (পার্থক্যগুলো আগে)" : "Comparison table (differences first)"
            }
            runALabel={locale === "bn" ? "রান ক" : "Run A"}
            runBLabel={locale === "bn" ? "রান খ" : "Run B"}
            rows={[
              {
                id: "eta",
                label: "η",
                runA: toLocaleDigits("0.04", locale),
                runB: toLocaleDigits("0.07", locale),
              },
              {
                id: "loss",
                label: locale === "bn" ? "ক্ষতি (ধাপ ২০)" : "Loss (step 20)",
                runA: formatNumber(loss20For04, { digits: 4, locale }),
                runB: formatNumber(loss20For07, { digits: 4, locale }),
              },
              {
                id: "seed",
                label: locale === "bn" ? "বীজ" : "Seed",
                runA: toLocaleDigits("42", locale),
                runB: toLocaleDigits("42", locale),
              },
              {
                id: "surface",
                label: locale === "bn" ? "তল" : "Surface",
                runA: locale === "bn" ? "দ্বিঘাত" : "Quadratic",
                runB: locale === "bn" ? "দ্বিঘাত" : "Quadratic",
              },
            ]}
          />
        </section>

        {/* 5. System & Platform States */}
        <section className="tf-section" aria-labelledby="sec-states">
          <h2 className="tf-heading" id="sec-states">
            {locale === "bn" ? "সিস্টেম নোটিশ ও বিশেষ অবস্থা" : "Notices and system states"}
          </h2>

          <Notice
            kind="info"
            title={locale === "bn" ? "তথ্য নোটিশ" : "Information notice"}
            message={
              locale === "bn"
                ? "আপনার অগ্রগতি এই ব্রাউজারে সংরক্ষিত আছে।"
                : "Your local experiment history stays in this browser."
            }
            actionLabel={locale === "bn" ? "ওয়ার্কস্পেস খুলুন" : "Open workspace"}
            actionHref={workspaceHref}
          />
          <Notice
            kind="error"
            title={locale === "bn" ? "আমদানি ব্যর্থ হয়েছে" : "Import failed"}
            message={
              locale === "bn"
                ? "ফাইলটির আকার ১ মেগাবাইটের বেশি অথবা JSON কাঠামো সঠিক নয়। একটি বৈধ tf-experiment/1 ফাইল নির্বাচন করুন।"
                : "File exceeds 1 MB or has invalid JSON structure. Choose a valid tf-experiment/1 record."
            }
            actionLabel={locale === "bn" ? "অন্য ফাইল বাছুন" : "Choose another file"}
            onAction={() => undefined}
          />
          <Notice
            kind="offline"
            title={locale === "bn" ? "আপনি অফলাইনে আছেন" : "You are offline"}
            message={
              locale === "bn"
                ? "কাজ চালিয়ে যান; সব ল্যাবরেটরি সরাসরি ব্রাউজারেই চলে।"
                : "Work continues without interruption; laboratories compute locally in the browser."
            }
          />

          {!pythonDismissed ? (
            <PythonLoadingNotice
              locale={locale}
              sizeLabel="11.4 MB"
              percent={42}
              onContinueWithoutPython={() => setPythonDismissed(true)}
            />
          ) : (
            <Notice
              kind="success"
              title={locale === "bn" ? "পাইথন ছাড়া চালু আছে" : "Continuing without Python"}
              message={
                locale === "bn"
                  ? "সব ভিজ্যুয়াল ল্যাবরেটরি সম্পূর্ণভাবে কার্যকর আছে।"
                  : "All visual laboratories remain available."
              }
              actionLabel={locale === "bn" ? "আবার লোড অবস্থা দেখুন" : "Show loader state again"}
              onAction={() => setPythonDismissed(false)}
            />
          )}

          <EmptyDashboardState
            title={
              locale === "bn" ? "শিক্ষক ড্যাশবোর্ড (খালি অবস্থা)" : "Instructor dashboard (empty state)"
            }
            description={
              locale === "bn"
                ? "কোনো শিক্ষার্থী যোগদান কোডের মাধ্যমে অনুশীলন সম্পন্ন করলে এখানে সমষ্টিগত অগ্রগতি দেখা যাবে। কোনো নমুনা সংখ্যা আগে থেকে দেখানো হয় না।"
                : "Aggregate cohort progress will appear here once learners submit exercises with a join code. No sample numbers are shown."
            }
          />
        </section>
      </main>
    </div>
  );
}
