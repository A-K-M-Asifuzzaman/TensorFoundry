# P04 Human Verification Procedures and Sign-Off Record

**Overall Status:** **PENDING HUMAN EXECUTION (NOT PASSED).**

All automated P04 technical checks (unit tests, full scientific references, `verify_lesson_examples.py`, three-browser Playwright E2E, HTTP security headers, font budgets, delayed-font CLS sweep (32 loads in Chromium in the browser suite: 16 widths from 325 to 1280 px × 2 languages, and 360 and 768 px in Firefox and WebKit; an earlier version of this sentence said 11 widths, P04-C02 had recorded a 56-load sweep, and a first draft said 84), dark/light contrast, and automated `axe-core` WCAG 2.2 AA scans) have been implemented and verified. However, the three human-verification gates below **cannot be substituted by automated scripts or desktop emulation** and remain **PENDING** until executed by the repository owner and human testers. **Never mark P04 finally accepted until these gates are executed and recorded honestly.**

> **Owner decision on deferred kernel benchmarks (P04-C01):** Measuring `PL-04` on a physical phone remains **mandatory for P04**. Because `PL-06`, `PL-22`, and `PL-24` do not yet exist in P04, the owner moved their physical-phone timing requirements to their respective implementation phases (`PL-06` → `P06`, `PL-22` → `P07`, `PL-24` → `P08`) while preserving the original `10 s` threshold unchanged (see [19-IMPLEMENTATION-ROADMAP.md](../planning/19-IMPLEMENTATION-ROADMAP.md)).

## Readiness after P04-C03 (2026-12-18)

Nothing below has been executed. No participant, device, VoiceOver or reviewer result exists, and none may be written here until a person has produced it.

| Gate | May it begin? | Why |
| --- | --- | --- |
| 1. Physical phone | Yes | The touch handling, the 44 px targets and the sideways layout it measures are in their final technical form. Browser emulation in this repository is not evidence for this gate |
| 2. Five usability sessions | After the Codex P04-R04 audit | The explanations were rewritten in P04-C03. If the audit finds a false sentence, participants would learn it |
| 3. VoiceOver, English and Bangla | Yes | Use the updated [checklist](../design-system/VOICEOVER-CHECKLIST.md); its lesson part was rewritten for the P04-C03 texts |
| Qualified review of the Bangla texts and of the mathematics | Yes | All mechanism sentences and their Bangla versions are new in P04-C03 (`apps/web/src/lib/explanation-engine.ts`, `apps/web/src/content/gradient-descent-lesson.ts`). Automated checks prove that the same answers are correct in both languages, not that the Bangla reads well |

## Preparation (Run Locally Before Any Session)

```bash
pnpm build
node scripts/preview_server.ts --host 0.0.0.0 --port 4173 --root apps/web/out
```

Find your Mac's local LAN IP (for example `192.168.x.x`) so physical phones on the same Wi-Fi network can open:
- `http://<LAN-IP>:4173/`
- `http://<LAN-IP>:4173/en/lessons/gradient-descent/`
- `http://<LAN-IP>:4173/bn/lessons/gradient-descent/`

> Note: On Android Chrome over USB, prefer `adb reverse tcp:4173 tcp:4173` and open `http://127.0.0.1:4173` on the phone so the browser treats the origin as a secure context identical to HTTPS, and Chrome DevTools Remote Inspection (`chrome://inspect/#devices`) can record exact Performance traces for `QR-02` and `QR-03`.

---

## Gate 1 — Physical-Phone Measurements (`PL-04`, Required by End of P04)

**Status:** **PENDING HUMAN EXECUTION — NOT PASSED**

Automated desktop throttling does not validate real mobile CPU thermal limits, real touch ergonomics, real Bengali font shaping on mobile OSes, or real-device MathML rendering.

### Device & Network Profile
- **Target device:** Mid-range physical phone (for example, Nothing Phone (3a) Pro / mid-range Android Chrome primary; iOS Safari secondary if available).
- **Cold-load network condition (`R11`):** For cold-load LCP, CLS, and font transfer measurements, open Chrome DevTools (`chrome://inspect/#devices`) → **Network** panel → check **Disable cache** and select **Slow 4G** throttling before loading each route.
- **Compression note for `QR-04` (`R11`):** `scripts/preview_server.ts` serves uncompressed static bytes (no HTTP `gzip`/`br` content-encoding on the local LAN wire). Measure actual `QR-04` gzipped JS transfer (`<= 300 KB`) from `pnpm build` (`scripts/check_build.ts`, which measures exact gzip and brotli sizes of every asset), while recording cold-load LCP, CLS, and font transfer on the physical phone under Slow 4G.
- **Measurement method for `QR-02` and `QR-03`:** Attach Chrome DevTools (`chrome://inspect/#devices`) → **Performance** panel (without Slow 4G throttling during local compute interactions). Record while performing 20 repeated control changes (adjusting `η`, scrubbing the step slider, clicking `Next step`, and running `Valley · η = 0.039 (500)`).
  - For **`QR-02`**, measure the exact time from each input event (`pointerup` / `input` / `click`) to the next rendered paint frame (`Paint` / `Composite Layers`) and compute the 95th percentile (`p95`).
  - For **`QR-03`**, inspect the **Main** thread lane during the entire `PL-04` 500-step worker execution and verify that no main-thread Long Task exceeds `50 ms`.

### Measurements to Record

| Metric / Check | Authoritative Target | EN Lesson Measured | BN Lesson Measured | Pass / Fail |
| --- | --- | --- | --- | --- |
| **`QR-02`** Control change → first visual response (`p95`, 20 interactions) | **`p95 < 100 ms`** | *(pending)* | *(pending)* | *(pending)* |
| **`QR-03`** Longest main-thread task caused by running `PL-04` kernel | **`<= 50 ms`** (zero tasks `> 50 ms`) | *(pending)* | *(pending)* | *(pending)* |
| **`QR-04`** Initial JS transfer (gzip) | **`<= 300 KB`** | *(pending)* | *(pending)* | *(pending)* |
| `PL-04` 500-step `Valley · η = 0.039 (500)` total run time on phone | **`<= 10 s`** (completes cleanly, no UI freeze) | *(pending)* | *(pending)* | *(pending)* |
| Cold-load font transfer (EN / BN) | `<= 120 KB` EN / `<= 400 KB` BN | *(pending)* | *(pending)* | *(pending)* |
| Core Web Vital — Cold-load Largest Contentful Paint (LCP) *(separate from `QR-02`)* | `<= 2.5 s` | *(pending)* | *(pending)* | *(pending)* |
| Core Web Vital — Interaction to Next Paint (INP) *(separate from `QR-03`)* | `<= 200 ms` | *(pending)* | *(pending)* | *(pending)* |
| Real-phone Cumulative Layout Shift (CLS) during cold load | `<= 0.10` | *(pending)* | *(pending)* | *(pending)* |
| Primary touch target ergonomics (presets, surface buttons, parameter sliders, `Scrub`, `Run`, `Check`, `Export`) | `>= 44 × 44 px` for main touch controls on phones and tablets, upright and sideways (document 13; an earlier version of this plan asked only 34 px sideways without a decision, P04-R03 S5); no accidental mis-taps | *(pending)* | *(pending)* | *(pending)* |
| Horizontal scroll & 2D path visibility (`360 px` portrait & `640 × 360` landscape) | Zero page-level overflow; 2D path visible without nested scroll box; sideways, the chart is at least 300 × 280 px with the run bar visible | *(pending)* | *(pending)* | *(pending)* |
| Touch on the path chart after a finished run: tap, double tap, vertical swipe that starts inside the chart, two-finger pinch | Nothing is started, removed or changed; a vertical swipe scrolls the page (P04-C03; automated in Chromium with real touch input, simulated in Firefox and WebKit, never on a phone) | *(pending)* | *(pending)* | *(pending)* |
| *Move start point* by finger: drag the ring, lift, *Use this start* | The start moves only after *Use this start*; the finished run stays under *Your runs* | *(pending)* | *(pending)* | *(pending)* |
| MathML rendering (both surface formula and update rule) | Clear, legible, no clipping | *(pending)* | *(pending)* | *(pending)* |
| Bengali conjuncts & digits (`পৃষ্ঠের`, `গ্রেডিয়েন্ট`, `ভ্রান্ত ধারণা`, `০.৬৮৬০`) | Clean shaping, no tofu boxes | N/A | *(pending)* | *(pending)* |

### Sign-Off (Gate 1)
- Device model & OS version: *(pending)*
- Browser version: *(pending)*
- Date & operator: *(pending)*
- Blocking defects found: *(pending)*

---

## Gate 2 — Five Informal Usability Sessions (P04 Roadmap Requirement)

**Status:** **PENDING HUMAN EXECUTION — NOT PASSED**

### Privacy & Ethics Boundary
- These are **informal usability feedback sessions**, not formal human-participant research for external publication (see [17-EVALUATION-PROTOCOL.md](../planning/17-EVALUATION-PROTOCOL.md)).
- **Do not record or commit** participant names, email addresses, student IDs, recordings, or raw personal identifiers anywhere in this repository, pull requests, or commit history. Identify sessions strictly as `S1` through `S5`.

### 30–45 Minute Session Protocol (Think-Aloud, Zero Coaching)
1. **Setup (3 min):** Explain that you are testing the tool, not the learner. Ask the participant to think aloud and choose English (`/en/lessons/gradient-descent/`) or Bangla (`/bn/lessons/gradient-descent/`). Include at least two Bangla-reading sessions if possible.
2. **Task 1 — Predict, Run, Observe & Explain Default Quadratic (6 min):** *"Read the objective and test what happens on the default Quadratic bowl with η = 0.07 over 20 steps, then complete the Compare and explain step."* Observe whether the learner understands why the run button is unavailable before saving a prediction, notices the 2D `(x, y)` oscillation against the level contours, and connects the feedback to `1 < ηL < 2`.
3. **Task 2 — Compare a Second Learning Rate (5 min):** *"Now test η = 0.04 on the same bowl and compare both completed runs."* Observe whether they find the preset, predict again, and read the side-by-side comparison table (`0.685974` vs `2.442077`, including original prediction and observed behaviour).
4. **Task 3 — Scrub Back & Inspect Exact State (5 min):** *"Inspect the exact position and loss at step 10 without resetting."* Observe whether they use `Look at step`, `Back`, or `Table view`, and whether keeping the Compare and explain panel visible while looking back helps.
5. **Task 4 — Explore Curvature or Instability (5 min):** *"Try either the 500-step Narrow curved valley or the Saddle surface and explain what happened."* Observe whether `Free exploration` unlocking after completing a full predicted cycle (`Predict → Run → Explain`) feels natural.
6. **Task 5 — Complete Both Transfer Exercises (5 min):** *"Answer the two transfer exercises at the bottom of the guidance column without re-running the experiment."* Record whether the wording, precomputed log, and feedback make sense.
7. **Debrief (5 min):** Ask (a) what felt confusing or slow, (b) whether the math/code/chart link and contours helped, and (c) what one change would improve clarity.

### Session Summary Table

| Session | Language | Device | Tasks Completed (of 5) | Major Confusion / Friction Points | Usability Rating (1–5) |
| --- | --- | --- | --- | --- | --- |
| `S1` | *(pending)* | *(pending)* | *(pending)* | *(pending)* | *(pending)* |
| `S2` | *(pending)* | *(pending)* | *(pending)* | *(pending)* | *(pending)* |
| `S3` | *(pending)* | *(pending)* | *(pending)* | *(pending)* | *(pending)* |
| `S4` | *(pending)* | *(pending)* | *(pending)* | *(pending)* | *(pending)* |
| `S5` | *(pending)* | *(pending)* | *(pending)* | *(pending)* | *(pending)* |

### Sign-Off (Gate 2)
- Facilitator & dates: *(pending)*
- Summary of changes required before P05: *(pending)*

---

## Gate 3 — Manual macOS VoiceOver Screen-Reader Testing (Deferred from P03 to P04)

**Status:** **PENDING HUMAN EXECUTION — NOT PASSED**

Execute the full checklist in [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) in Safari + VoiceOver on macOS, covering `/`, `/en/lessons/gradient-descent/`, and `/bn/lessons/gradient-descent/` on port `4173` (and optional internal specimens on port `4175`), and record the completed sign-off table there.
