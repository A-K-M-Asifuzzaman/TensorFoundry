# P04 Human Verification Procedures and Sign-Off Record

**Overall Status:** **PENDING HUMAN EXECUTION (NOT PASSED).**

All automated P04 technical checks (unit tests, full scientific references, three-browser Playwright E2E, HTTP security headers, font budgets, delayed-font desktop-emulated mobile CLS, and automated `axe-core` WCAG 2.2 AA scans) have been implemented and verified. However, the three human-verification gates below **cannot be substituted by automated scripts or desktop emulation** and remain **PENDING** until executed by the repository owner and human testers. **Never mark P04 finally accepted until these gates are executed and recorded honestly.**

## Preparation (Run Locally Before Any Session)

```bash
pnpm build
node scripts/preview_server.ts --host 0.0.0.0 --port 4173 --root apps/web/out
```

Find your Mac's local LAN IP (for example `192.168.x.x`) so physical phones on the same Wi-Fi network can open:
- `http://<LAN-IP>:4173/`
- `http://<LAN-IP>:4173/en/lessons/gradient-descent/`
- `http://<LAN-IP>:4173/bn/lessons/gradient-descent/`

> Note: Web Workers and `crypto.subtle` work cleanly over `localhost` and `127.0.0.1`. On Android Chrome over USB, prefer `adb reverse tcp:4173 tcp:4173` and open `http://127.0.0.1:4173` on the phone so the browser treats the origin as a secure context identical to HTTPS.

---

## Gate 1 — Physical-Phone Measurements (Required by End of P04)

**Status:** **PENDING HUMAN EXECUTION — NOT PASSED**

Automated desktop throttling does not validate real mobile CPU thermal limits, real touch ergonomics, real Bengali font shaping on mobile OSes, or real-device MathML rendering.

### Device & Network Profile
- **Target device:** Mid-range physical phone (Android Chrome primary; iOS Safari secondary if available).
- **Network conditions:** Measure both (a) local Wi-Fi cold cache (incognito / cleared site data) and (b) Chrome Remote Debugging `Slow 4G` / cellular network if testing over USB.

### Measurements to Record

| Metric / Check | Target | EN Lesson Measured | BN Lesson Measured | Pass / Fail |
| --- | --- | --- | --- | --- |
| Cold-load Largest Contentful Paint (`QR-02`) | `<= 2.5 s` | *(pending)* | *(pending)* | *(pending)* |
| Real interaction latency / INP (`QR-03`) on prediction + Run + Seek | `<= 200 ms` | *(pending)* | *(pending)* | *(pending)* |
| Initial JS transfer (`QR-04`, gzip) | `<= 300 KB` | *(pending)* | *(pending)* | *(pending)* |
| Cold-load font transfer (EN / BN) | `<= 120 KB` EN / `<= 400 KB` BN | *(pending)* | *(pending)* | *(pending)* |
| Real-phone CLS during cold load | `<= 0.10` | *(pending)* | *(pending)* | *(pending)* |
| `PL-04` 500-step `Valley · η = 0.039 (500)` total run time & UI responsiveness | Completes cleanly, no UI freeze | *(pending)* | *(pending)* | *(pending)* |
| Touch target comfort (sliders, radio choices, `Run`, `Scrub`) | `>= 44 × 44 px`, no accidental mis-taps | *(pending)* | *(pending)* | *(pending)* |
| Horizontal scroll check (`360 px` portrait & `640 × 360` landscape) | Zero page-level horizontal overflow | *(pending)* | *(pending)* | *(pending)* |
| MathML rendering (update equation, subscripts, symbols) | Clear, legible, no clipping | *(pending)* | *(pending)* | *(pending)* |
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
2. **Task 1 — Predict & Run Default Quadratic (5 min):** *"Read the objective and test what happens on the default Quadratic bowl with η = 0.07 over 20 steps."* Observe whether the learner understands why `Run 20 steps` is locked before saving a prediction, and whether they notice the oscillation in the 2D `(x, y)` path.
3. **Task 2 — Compare a Second Learning Rate (5 min):** *"Now test η = 0.04 on the same bowl and compare both completed runs."* Observe whether they find the preset, predict again, and read the side-by-side comparison table (`0.685974` vs `2.442077`).
4. **Task 3 — Scrub Back & Inspect Exact State (5 min):** *"Inspect the exact position and loss at step 10 without resetting."* Observe whether they use `Scrub computed step`, `Back`, or `Table view`.
5. **Task 4 — Explore Curvature or Instability (5 min):** *"Try either the 500-step Narrow curved valley or the Saddle surface and explain what happened."* Observe whether `Free exploration` unlocking after 3 predictions feels natural.
6. **Task 5 — Complete Both Transfer Exercises (5 min):** *"Answer the two transfer exercises at the bottom of the guidance column without re-running the experiment."* Record whether the wording and feedback make sense.
7. **Debrief (5 min):** Ask (a) what felt confusing or slow, (b) whether the math/code/chart link helped, and (c) what one change would improve clarity.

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

Execute the full checklist in [VOICEOVER-CHECKLIST.md](../design-system/VOICEOVER-CHECKLIST.md) (including Section 2.E covering the live `/en/lessons/gradient-descent/` and `/bn/lessons/gradient-descent/` routes) in Safari + VoiceOver on macOS, and record the completed sign-off table there.
