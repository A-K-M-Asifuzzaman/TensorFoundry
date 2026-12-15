# 18. Infrastructure and cost

**Nothing has been bought or deployed.** Prices were read from provider pages on 2026-12-15, in US dollars before tax. Check them again before spending.

## Verified prices and limits

| Provider | Fact | Source |
| --- | --- | --- |
| Cloudflare static assets | Requests to static assets are free; 20,000 files on the free plan; 25 MiB for one file | [Pricing](https://developers.cloudflare.com/workers/platform/pricing/), [limits](https://developers.cloudflare.com/workers/platform/limits/) |
| Cloudflare R2 | No egress charge; storage $0.0185 per GB-month for new subscriptions from 2027-01-01 | [Pricing](https://developers.cloudflare.com/r2/pricing/) |
| Neon PostgreSQL | Free plan; first paid tier $0.106 per compute-unit hour and $0.35 per GB-month | [Pricing](https://neon.com/pricing) |
| Fly.io | Shared machine running all month: $3.69 with 512 MB, $6.70 with 1 GB | [Pricing](https://fly.io/docs/about/pricing/) |
| Qdrant Cloud | Free single node with 1 GB RAM, not needed now | [Pricing](https://qdrant.tech/pricing/) |

These providers show that the budget is realistic. They are not final choices. Data location and contract terms must be checked first (see [16](16-SECURITY-AND-PRIVACY.md)).

## Scenarios

| | A. Guest alpha | B. Pilot, 60 learners | C. Public, 1,000 learners a month |
| --- | --- | --- | --- |
| Static site | $0 | $0 | $0 |
| API | None | $3.69 to $6.70 | $13.40 (two 1 GB machines) |
| Database | None | $0 to $20 | $20 to $80 |
| Object storage | $0 | Under $1 | Under $1 |
| **Monthly total without a model** | **$0** | **about $4 to $28** | **about $34 to $95** |

Assumptions: database range B runs from the free plan to 0.25 compute units all month (0.25 × 730 h × $0.106 = $19.35) plus 1 GB of storage. Range C runs from the same size to one compute unit all month (730 × $0.106 = $77.38) plus 5 GB. Email, support plans, taxes, domain names, developer tools and people's time are not included. Domain prices were not checked.

## Language model cost

The mentor is optional. Cost depends on the price per million tokens, so the table shows price points and not providers.

Assumptions per mentor turn: 3,500 input tokens (instructions, passages, experiment state, history) and 350 output tokens.

| Use | Turns | Input / output tokens | At $0.10 / $0.40 | At $1 / $5 | At $3 / $15 |
| --- | --- | --- | --- | --- | --- |
| Whole pilot: 60 learners × 120 turns | 7,200 | 25.2M / 2.52M | $4 | $38 | $113 |
| Public month: 1,000 learners × 30 turns | 30,000 | 105M / 10.5M | $15 | $158 | $472 |

Evaluation runs and retries add to this. A consumer chat subscription does not include API access and must not be used as a backend. P14 sets a hard monthly limit in the gateway before any key is created.

## Environments

| Environment | Purpose | Data |
| --- | --- | --- |
| Local | Development | Generated |
| Preview | One per pull request, static only | None |
| Staging | API and migration rehearsal, from P11 | Generated |
| Production | Guests, later the pilot | Real |

## Delivery

Pull request checks, then merge to `dev`, then a staging deployment, then a release branch and owner approval, then production. Each deployment keeps the previous static build, so a rollback is a pointer change. Database migrations are additive first; removal waits one release.

## Backup and recovery

| | Pilot target |
| --- | --- |
| Maximum data loss | 24 hours; 1 hour on secure test days |
| Maximum downtime | 4 hours |
| Backup | Daily encrypted copy with a different provider, kept 35 days |
| Test | One full restore before the pilot |

## Cost controls

Budget alerts at 50% and 80%, a hard stop for model calls at 100%, no autoscaling without a ceiling, and a monthly review. **Every paid step needs the owner's approval.**

## Pyodide hosting

The full distribution is 337 MB compressed, so the runner hosts only the core and the packages the exercises need. P09 must confirm that each file is under the 25 MiB static limit. Any larger file goes to object storage.
