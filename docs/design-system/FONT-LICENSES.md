# Font License, Subsetting and Bangla Conjunct Record (P03)

**Scope:** Self-hosted typography adopted in P03 per [document 13](../planning/13-DESIGN-SYSTEM.md#typography).  
**Third-party network requests:** None. All five variable `.woff2` subsets are served directly from `apps/web/public/fonts/` on the same origin and verified by automated Playwright network tests.

> Note: This document records third-party font licenses only. It does not add a software or content license to the TensorFoundry repository itself.

## License Verification

Every adopted font family is published under the **SIL Open Font License 1.1 (`OFL-1.1`)**, verified directly from upstream `google/fonts` `METADATA.pb` records on 2026-12-16:

| Family | Role | Designer / Foundry | License | Upstream Metadata |
| --- | --- | --- | --- | --- |
| Anek Latin | English UI & headings (400–700) | Ek Type | SIL OFL 1.1 (`OFL-1.1`) | `google/fonts/ofl/aneklatin/METADATA.pb` |
| Anek Bangla | Bangla UI & headings (400–700) | Ek Type | SIL OFL 1.1 (`OFL-1.1`) | `google/fonts/ofl/anekbangla/METADATA.pb` |
| Noto Serif | English long reading (400–700) | Google | SIL OFL 1.1 (`OFL-1.1`) | `google/fonts/ofl/notoserif/METADATA.pb` |
| Noto Serif Bengali | Bangla long reading (400–700) | Google | SIL OFL 1.1 (`OFL-1.1`) | `google/fonts/ofl/notoserifbengali/METADATA.pb` |
| JetBrains Mono | Code & tabular numbers (400–600) | JetBrains | SIL OFL 1.1 (`OFL-1.1`) | `google/fonts/ofl/jetbrainsmono/METADATA.pb` |

## Self-Hosted Subset Files & Checksums

| File (`apps/web/public/fonts/`) | Script Subset | Exact Size | SHA-256 |
| --- | --- | --- | --- |
| `anek-latin-var-latin.woff2` | Latin (`U+0000–00FF`, punctuation, math minus) | 44,856 B (43.8 KB) | `92122f9be7cec14a2e0605f0bf982fa014cbb178b8bf2d9af644cccc421c585b` |
| `noto-serif-var-latin.woff2` | Latin (`U+0000–00FF`, punctuation, math minus) | 36,696 B (35.8 KB) | `9f36107f7918309d0ffcc7d12ba636a247af36ba337f91f836173dab66a3b27e` |
| `jetbrains-mono-var-latin.woff2` | Latin + math operators (`400–600`) | 31,340 B (30.6 KB) | `2c32b9b3ee358c119e210f6f5195f9bd34894d78a785ff2e95d60e718e400af4` |
| `anek-bangla-var-bengali.woff2` | Bengali (`U+0980–09FE`, `U+200C–200D` ZWJ/ZWNJ) | 149,936 B (146.4 KB) | `8d94bb7783eefe71c650c27997c056c906b6b35437410ca62bb286003d962f6c` |
| `noto-serif-bengali-var-bengali.woff2` | Bengali (`U+0980–09FE`, `U+200C–200D` ZWJ/ZWNJ) | 191,564 B (187.1 KB) | `dc86ce93003b6dd15ef002208a2a5df9072b37e59de81ea4842f140f6ae9db34` |

## Per-Script Transfer Budget

- **English workspace page (`/en/workspace/`):** imports `@tensorfoundry/ui/fonts-latin.css` only. Total Latin + Mono subsets: **112,892 bytes (110.2 KB)** (and only the faces actually rendered on the page are fetched). Verified by Playwright in Chromium, Firefox, and WebKit to download **0 bytes** of Bengali `.woff2` files.
- **Bangla workspace page (`/bn/workspace/`):** imports `fonts-latin.css` + `fonts-bengali.css`. Bengali variable subsets add **149,936 B** (`Anek Bangla`, UI/headings) and **191,564 B** (`Noto Serif Bengali`, fetched only when serif prose renders). Static `400 + 600` Bengali weights were benchmarked and found larger than the single variable `.woff2` files (`311.9 KB` vs `149.9 KB` for Anek Bangla; `383.1 KB` vs `191.6 KB` for Noto Serif Bengali), confirming variable subsets are the smallest option that preserves full OpenType conjunct shaping.
- **Status page (`/` and `/404.html`):** loads **0 font files** and **0 stylesheets**.

## Bangla Conjunct Rendering Verification

Rendered screenshots of `/bn/design-system/` and `/bn/workspace/` were visually inspected in Chromium after `document.fonts.ready`. All ten complex conjunct clusters (`ক্ষ` শিক্ষা, `জ্ঞ` বিজ্ঞান, `ঞ্জ` সঞ্চয়, `ত্ত` উত্তম, `ন্ত্র` যন্ত্র, `শ্চ` নিশ্চয়, `ষ্ক` পরিষ্কার, `দ্ধ` সিদ্ধান্ত, `স্ট্র` স্ট্রিং, `হ্ম` ব্রহ্মপুত্র) shaped cleanly with intact matra alignment, vowel signs (কার), and `18 / 33 px` Bangla reading line height. Human native-Bangla typographic review remains scheduled alongside P05 content review.
