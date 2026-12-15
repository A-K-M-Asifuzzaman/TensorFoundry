# 16. Security and privacy

## What needs protection

Learner records and their link to a cohort, secure assessment items, instructor accounts, provider keys and budget, the integrity of teaching content, and learners' browsers.

## Threats and controls

| Threat | Control | Verified by |
| --- | --- | --- |
| Learner code attacks the platform | Browser-only execution on a separate site, no network beyond the runner's own files, no server execution ([12](12-CODING-SANDBOX.md)) | P09 escape tests |
| A learner reads another learner's or cohort's data | Server-side checks on each request; default deny; query filters by cohort | Cross-tenant tests for every endpoint |
| Join or recovery code guessing | At least 80 random bits, hashed at rest, limits on failed attempts, single use, expiry | P11 tests |
| Another site sends requests with a learner's session | Origin check, custom header, `SameSite` cookies, exact list of allowed origins | P11 tests |
| Shared computer in a laboratory or café | "This is a shared computer" ends the session when the browser closes and stores nothing on the device after sign-out | P11 tests |
| Instructor account takeover | Managed provider with multi-factor sign-in, short sessions, audit log | P11 and P17 review |
| Secure items leak | Kept out of the public repository and the client bundle; served one form at a time | Bundle and repository scan |
| Script injection through content, code output or model text | Text rendering, sanitized Markdown with no raw HTML, Content Security Policy | Automated payload tests |
| Prompt injection | Model has no tools or secrets, context limited to public lesson text and the learner's current work, output checks | Adversarial set in [17](17-EVALUATION-PROTOCOL.md) |
| Cost abuse of the mentor | Limits per learner and cohort, a hard daily budget, size caps | P14 load test |
| Malicious experiment import | Schema, size and range checks; no executable fields | Fuzz tests |
| Compromised dependency | Lockfiles, pinned CI actions, vulnerability and secret scans, few dependencies | Every pull request |
| CSV formula injection in exports | Escaping rule in [14](14-INSTRUCTOR-DASHBOARD.md#export) | P16 tests |
| Small-group identification, including by subtraction and by watching changes | [Small-group rules](14-INSTRUCTOR-DASHBOARD.md#small-group-protection): fixed snapshots, few filters, second suppression | P16 adversarial test |

OWASP states that it is unclear whether any [fool-proof prevention of prompt injection](https://genai.owasp.org/llmrisk/llm01-prompt-injection/) exists. The design therefore limits what a successful injection could do instead of relying on detection.

## Sessions, requests and codes (requirements for P11)

| Topic | Requirement |
| --- | --- |
| Session cookie | `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`, no `Domain`. A random server-side session ID, replaced at activation, recovery and sign-in. No token in browser storage |
| Sign-in state for instructors | A separate cookie with `SameSite=Lax` that lives 10 minutes, because the provider sends the browser back from another site. State, nonce and PKCE are checked |
| Session length | Students: 30 days without use, and never after the cohort closes. Instructors: 30 minutes without use, 8 hours in total |
| Allowed origins (CORS) | One exact application origin per environment. Never a wildcard, never `null`, never a copy of the request's `Origin`, never the sandbox. `Vary: Origin` is set |
| Cross-site requests (CSRF) | No change through GET. Every changing request needs an `Origin` equal to the application, JSON content and the header `X-TF-Request`. A missing `Origin` is refused. The header forces a preflight, so a plain form cannot send it |
| Join code | 80 or more random bits, single use, expires 14 days after issue, stored as a keyed hash |
| Recovery code | 80 or more random bits, shown once. Using it replaces it, ends all other sessions and is shown to the learner at the next visit. It expires with the cohort |
| Failed attempts | Counted for each network address and for the whole service. A campus may share one address, so successful sign-ins are never counted, and the limit for one address is 100 failures in 15 minutes. At 80 bits, guessing is not practical even without the limit; the limit protects the service from load |
| Lost recovery code | The instructor checks the person, then issues a new single-use code for the same handle. This ends old sessions, is logged, and is shown to the learner, because an instructor could otherwise use it to act as the student |

P11 tests each row with a request that must fail: foreign origin, missing origin, `null` origin, the sandbox origin, form post, missing header, reused join code, reused recovery code, old session after recovery, and 60 students joining from one address within five minutes, which must succeed.

## Data we hold

| Data | Purpose | Retention |
| --- | --- | --- |
| Random handle, cohort, year of study | Deliver and analyse the pilot | Until 90 days after the pilot ends |
| Attempts, predictions, hint use, run summaries | Feedback, mastery, analysis | Same |
| Consent events | Show what was agreed | As approved by the institution |
| Optional written feedback | Improve the product | 90 days; checked for names |
| Mentor messages | Safety and quality review, only with consent | 30 days |
| API logs | Security and operations | 30 days, with shortened IP addresses |
| Instructor identity from the provider | Access control | While the account is active |

**Not collected:** student names, email addresses, student numbers, phone numbers, precise location, contacts, national identifiers or advertising identifiers. The instructor keeps the list that links codes to people outside the platform. Guests have no server record.

Pseudonymous data is still personal data while that list exists. Aggregates with small groups removed are the only output treated as anonymous.

Retention periods are proposals. The institution and legal advice decide the final values.

## Law in Bangladesh

The Personal Data Protection Act, 2026 (Act No. 63 of 2026) replaced the 2025 ordinance in April 2026. According to a [Bangladeshi law chamber's summary](https://bdadvocacy.com/legal-updates/personal-data-protection-act-2026-in-force/):

- duties on consent, notice, rights, security, retention, records, breach notice and transfers abroad are already in force;
- complaints and fines start later, by government notification;
- detailed rules on consent, retention, breaches and transfers have not been issued.

The same chamber's [compliance guide](https://bdadvocacy.com/guides/personal-data-protection-act-2026-compliance-bangladesh/) lists exceptions to retention limits for research and statistics, a duty to keep a processing register, and written contracts with processors.

**This is a secondary source and not legal advice.** The Act itself was not read, by the author or by the auditor, so every statement above is unconfirmed. Before P11, the owner needs a qualified answer, based on the text of the Act, to four questions: who is responsible for the data (the owner or the university), whether hosting outside Bangladesh is allowed and on what notice, what the consent text must say, and how participants under 18 are treated (a first-year student can be 17). Until then the pilot is limited to adults.

## Learner rights in the product

Learners can see what is held, download it, correct feedback, withdraw and delete. Deletion removes live data within 7 days and backup copies within 35 days. If analysis has already been published as an aggregate, the consent form says that it cannot be withdrawn from that aggregate.

## Incident response

1. Contain: disable the affected feature or account and rotate keys.
2. Preserve logs and write down times.
3. Work out whose data was affected.
4. Notify the owner and institution at once, then the authorities and learners as the law requires.
5. Fix, test, and publish a review without personal data.

The owner must name an incident contact before P11.

## Release gates

No open critical or high finding, all cross-tenant tests passing, a restore from backup demonstrated, deletion demonstrated, secrets scan clean across history, and an independent security review before real learners are admitted.
