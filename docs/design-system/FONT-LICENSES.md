# Font License, Subsetting, Coverage and Transfer Budget Record (P03)

**Scope:** Self-hosted typography adopted in P03 per [document 13](../planning/13-DESIGN-SYSTEM.md#typography), updated during P03-C01 (`F13`, `F24`, `F28`, `F33`, `F34`).  
**Third-party network requests:** None. All five variable `.woff2` subsets and their required SIL OFL 1.1 license files are served directly from `apps/web/public/fonts/` on the same origin and verified by automated Playwright and build-integrity checks.

> Note: This document records third-party font licenses only. It does not add a software or content license to the TensorFoundry repository itself.

## 1. License & Upstream Provenance Verification (`F13`, `F34`)

Every adopted font family is published under the **SIL Open Font License 1.1 (`OFL-1.1`)**. Per OFL 1.1 Condition 2, each distributed `.woff2` subset in `apps/web/public/fonts/` (and therefore in the static build output `apps/web/out/fonts/`) is accompanied by its complete upstream copyright notice and full SIL OFL 1.1 license text (`*-OFL.txt`). Every `.woff2` and `*-OFL.txt` file is SHA-256 verified on every build by `scripts/check_build.ts`.

| Family | Role | Designer / Foundry | License | Upstream Source & Metadata | Bundled License File |
| --- | --- | --- | --- | --- | --- |
| Anek Latin | English UI & headings (400–700) | Ek Type | `OFL-1.1` | `https://github.com/google/fonts/tree/main/ofl/aneklatin` (`google/fonts` CSS2 `latin` variable subset) | `apps/web/public/fonts/anek-latin-OFL.txt` |
| Anek Bangla | Bangla UI & headings (400–700) | Ek Type | `OFL-1.1` | `https://github.com/google/fonts/tree/main/ofl/anekbangla` (`google/fonts` CSS2 `bengali` variable subset) | `apps/web/public/fonts/anek-bangla-OFL.txt` |
| Noto Serif | English long reading (400–700) | Google | `OFL-1.1` | `https://github.com/google/fonts/tree/main/ofl/notoserif` (`google/fonts` CSS2 `latin` variable subset) | `apps/web/public/fonts/noto-serif-OFL.txt` |
| Noto Serif Bengali | Bangla long reading (400–700) | Google | `OFL-1.1` | `https://github.com/google/fonts/tree/main/ofl/notoserifbengali` (`google/fonts` CSS2 `bengali` variable subset) | `apps/web/public/fonts/noto-serif-bengali-OFL.txt` |
| JetBrains Mono | Code & tabular numbers (400–600) | JetBrains | `OFL-1.1` | `https://github.com/google/fonts/tree/main/ofl/jetbrainsmono` (`google/fonts` CSS2 `latin` variable subset) | `apps/web/public/fonts/jetbrains-mono-OFL.txt` |

## 2. Distributed Files, Exact Sizes & SHA-256 Checksums

| File (`apps/web/public/fonts/`) | Exact Size | SHA-256 |
| --- | --- | --- |
| `anek-latin-var-latin.woff2` | 44,856 B | `92122f9be7cec14a2e0605f0bf982fa014cbb178b8bf2d9af644cccc421c585b` |
| `noto-serif-var-latin.woff2` | 36,696 B | `9f36107f7918309d0ffcc7d12ba636a247af36ba337f91f836173dab66a3b27e` |
| `jetbrains-mono-var-latin.woff2` | 31,340 B | `2c32b9b3ee358c119e210f6f5195f9bd34894d78a785ff2e95d60e718e400af4` |
| `anek-bangla-var-bengali.woff2` | 149,936 B | `8d94bb7783eefe71c650c27997c056c906b6b35437410ca62bb286003d962f6c` |
| `noto-serif-bengali-var-bengali.woff2` | 191,564 B | `dc86ce93003b6dd15ef002208a2a5df9072b37e59de81ea4842f140f6ae9db34` |
| `anek-latin-OFL.txt` | 4,376 B | `bd2966aa52fbe4215f0836a98b4f5039e040ea9409360cff61a15ec4f1a1c6b4` |
| `anek-bangla-OFL.txt` | 4,376 B | `bd2966aa52fbe4215f0836a98b4f5039e040ea9409360cff61a15ec4f1a1c6b4` |
| `noto-serif-OFL.txt` | 4,396 B | `cee9892f9f0cc8fe882c9e9537ee6a89621d86ee7ceaf70b02e2b2b1c25c061a` |
| `noto-serif-bengali-OFL.txt` | 4,383 B | `754f0e221aa7d5a915489f3bf1f20fe53ddc35ab2834a4d91656d78f9622de70` |
| `jetbrains-mono-OFL.txt` | 4,399 B | `b2fe5e8987594e9ffd1d2ca52a2f5d73eb8335243893c5d6254b5ad69269591d` |

## 3. Verified `cmap` Glyph Coverage & Mathematical Fallback (`F34`)

Direct inspection of the binary `cmap`, `GSUB`, and `GPOS` tables of all five `.woff2` files using `fontTools` (`TTFont.getBestCmap()`) established the exact coverage below:

| Subset File | Mapped Codepoints | OpenType Tables | Verified Mathematical & Script Coverage |
| --- | --- | --- | --- |
| `anek-latin-var-latin.woff2` | 228 | `GSUB`, `GPOS` | Basic Latin + punctuation + `−` (`U+2212`), `×` (`U+00D7`), `±` (`U+00B1`), `—` (`U+2014`). **Does not contain** Greek letters (`η`, `θ`, `Δ`) or math operators (`∇`, `∂`, `√`, `∞`, `∑`, `≈`). |
| `noto-serif-var-latin.woff2` | 232 | `GSUB`, `GPOS` | Same Latin + `−`, `×`, `±`, `—`. **Does not contain** Greek or math operators. |
| `jetbrains-mono-var-latin.woff2` | 229 | `GSUB`, `GPOS` | Same Latin + `−`, `×`, `±`, `—` (tabular monospace). **Does not contain** Greek or math operators. |
| `anek-bangla-var-bengali.woff2` | 100 | `GSUB`, `GPOS` | Complete Bengali block (`U+0980–09FE`), virama (`্`), Bengali digits (`০–৯`), and full OpenType conjunct shaping. |
| `noto-serif-bengali-var-bengali.woff2` | 123 | `GSUB`, `GPOS` | Complete Bengali block (`U+0980–09FE`), virama (`্`), Bengali digits (`০–৯`), and full OpenType conjunct shaping. |

**Mathematical symbol fallback policy:** Because the compact Latin subsets intentionally omit Greek letters (`η`, `θ`, `Δ`) and higher mathematical operators (`∇`, `∂`, `√`, `∞`, `∑`, `≈`), native MathML elements apply `--tf-font-math: "STIX Two Math", "Cambria Math", "Apple Symbols", math, var(--tf-font-serif)`. System math fonts supply those glyphs cleanly without bloating every page with a multi-hundred-kilobyte math webfont. We do not claim those glyphs reside inside the self-hosted `.woff2` files.

## 4. Owner-Approved Provisional Cold-Load Font Budgets & Measured Transfer (`F28`, `F33`)

Actual cold-load font bytes and Cumulative Layout Shift (CLS, with metric-adjusted `@font-face` fallbacks in `fonts-latin.css` and `fonts-bengali.css`) were measured in clean Chromium contexts (`1280 × 800`, after `document.fonts.ready`):

| Page Class | Owner Provisional Budget | Measured Route | Actual Requested Fonts | Measured Bytes | Measured CLS (`<= 0.10`) | Status |
| --- | --- | --- | --- | --- | --- | --- |
| Development status page | `0 B` | `/` | *(none)* | **0 B** | `0.0000` | PASS |
| English workspace & reading | `<= 120,000 B` | `/en/workspace/` | `anek-latin`, `jetbrains-mono` (**0 B** Bengali) | **76,196 B** | `0.0314` | PASS |
| Bangla workspace | `<= 250,000 B` | `/bn/workspace/` | `anek-latin`, `jetbrains-mono`, `anek-bangla` | **226,132 B** | `0.0155` | PASS |
| Bangla long-reading lesson | `<= 400,000 B` | *(Deferred to P04 lesson route)* | `anek-latin`, `jetbrains-mono`, `anek-bangla`, `noto-serif-bengali` (`417,696 B` uncompressed max if mono also used; `341,500 B` for Bangla UI+reading without mono) | *Mandatory P04 check* | *Mandatory P04 check* | **Carried into P04** |
| Complete bilingual typography specimen | `<= 460,000 B` | `/en/design-system/` & `/bn/design-system/` | All 5 `.woff2` subsets | **454,392 B** | `0.0164` / `0.0344` | PASS |

The existing QR-04 laboratory JavaScript budget (`<= 300,000 B` gzip) remains unchanged (measured: **100,332 B** gzip on all four specimen routes).

## 5. Bangla Conjunct Verification (`F24`)

Rendered Chromium screenshots of `/bn/design-system/` and `/bn/workspace/` were visually inspected after `document.fonts.ready`. Eleven conjunct samples — including the corrected `ঞ্জ` example (`গঞ্জ`) and separate `ঞ্চ` example (`সঞ্চয়`) — shaped cleanly with intact matra alignment, vowel signs (কার), and `18 / 33 px` Bangla reading line height:

`ক্ষ (শিক্ষা)`, `জ্ঞ (বিজ্ঞান)`, `ঞ্জ (গঞ্জ)`, `ঞ্চ (সঞ্চয়)`, `ত্ত (উত্তম)`, `ন্ত্র (যন্ত্র)`, `শ্চ (নিশ্চয়)`, `ষ্ক (পরিষ্কার)`, `দ্ধ (সিদ্ধান্ত)`, `স্ট্র (স্ট্রিং)`, `হ্ম (ব্রহ্মপুত্র)`.

Qualified native-Bangla typographic and linguistic review has **not** yet occurred and remains scheduled alongside P05 content review.
