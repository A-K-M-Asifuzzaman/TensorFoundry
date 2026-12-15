# ADR-0006: API and data store

**Status:** Proposed, 2026-12-15

## Options
| Need | Chosen | Alternatives and why not |
| --- | --- | --- |
| API | FastAPI | Next.js server routes would split Python evaluation from the service and need a Node server; Django brings features the pilot does not need |
| Database | PostgreSQL | SQLite is simpler but weaker for concurrent writes and managed backup; document stores give up constraints |
| Text retrieval | PostgreSQL full-text search, or BM25 in memory | A search server adds operations |
| Vector search | None at first; `pgvector` if tests show a need | Qdrant is strong at scale, but the corpus is a few thousand passages at most |

## Decision
One FastAPI service and one PostgreSQL database, introduced in P11. No vector database, cache or queue.

## Consequences
One thing to back up and secure. PostgreSQL's built-in search has no Bangla stemming configuration to rely on, so P14 must test Bangla retrieval before it is offered.

## Revisit when
Exact vector search misses its latency target on measured data, or the corpus passes about 100,000 passages.
