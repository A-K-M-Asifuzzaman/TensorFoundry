# ADR-0007: Identity

**Status:** Proposed, 2026-12-15

## Context
The pilot needs to link a learner's tests over several weeks but has no need to know who they are. Instructors can see cohort data and need stronger protection.

## Options
| Option | For | Against |
| --- | --- | --- |
| One-time join code and random handle for students | No email or name stored | A lost recovery code needs the instructor |
| Managed sign-in for everyone | Familiar recovery | Collects identity without need; adds a processor |
| Self-hosted passwords | Control | We would own password security |

## Decision
Each student receives a unique single-use code from the instructor. Activation creates a random handle, a secure session cookie and a recovery code. Cookie, cross-site request, expiry and recovery rules are in [document 16](../planning/16-SECURITY-AND-PRIVACY.md). The instructor keeps the link to real people outside the platform. Instructors sign in through a managed OpenID Connect provider with multi-factor authentication and an allowlist.

## Consequences
The provider for instructors is selected in P11 after checking data location and price. Session handling for students is our code and must be reviewed. An instructor who replaces a lost code could act as that student, so the replacement is logged and shown to the student.

## Revisit when
The university requires its own sign-in, or public accounts are introduced.
