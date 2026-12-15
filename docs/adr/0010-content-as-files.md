# ADR-0010: Content as files

**Status:** Proposed, 2026-12-15

## Options
| Option | For | Against |
| --- | --- | --- |
| MDX and structured data in Git | Review, history, schema checks, free | Authors need Git or help |
| Headless CMS | Friendly editor | Another service, weaker link between content and kernel versions |
| Database | Runtime editing | Unreviewed changes can reach learners |

## Decision
Lessons, formative items, glossary and concept graph are files in the repository, validated in CI. Secure assessment items are kept in the database and a private backup because the repository is public.

## Consequences
Every content change has an author, a reviewer and a date. Non-technical reviewers get a rendered preview and comment on the pull request or in a document that an editor transfers.

## Revisit when
Several regular authors cannot work through pull requests.
