# TensorFoundry

**Learn AI by building intuition.**

TensorFoundry is a greenfield, web-first interactive AI engineering education project for undergraduate students. Its planned learning experience combines mathematical intuition, executable algorithms, reproducible experiments and evidence-grounded mentoring.

## Project status

**P00, the research and specification, P01, the engineering foundation, P02, the numerical runtime, P02-M01, the move of the site from Next.js to Astro, and P03, the design system, are accepted.** Next is P04, the first complete lesson. The test of the design system with a screen reader by a person has not been done; it is part of P04.

What exists today: one static status page; a design system in English and Bangla, with specimen pages that show stored example data; an engine that runs, replays and records experiments in the browser; one algorithm on it, gradient descent, with a plain test page; and the checks that guard them. The site has no laboratories, lessons, accounts or mentor yet, and no learning outcome has been measured.

## Learning scope

- Python, scientific computing, mathematics and data science
- Classical AI, machine learning, deep learning and computer vision
- NLP, transformers, large language models and generative AI
- Retrieval-augmented generation, agentic AI and context engineering
- Reinforcement learning, responsible AI, MLOps and research methodology

## Engineering principles

- Compute real experimental results; label illustrative simulations explicitly.
- Prioritize mathematical correctness, accessibility and reproducibility.
- Keep untrusted code execution isolated and protect learner data.
- Review educational content and respect source licensing.
- Validate each implementation phase with automated tests and independent review.
- Measure learning outcomes only with appropriate authorization and consent.

## Development workflow

To build and test the code, follow the [development guide](docs/development.md).

`main` is the stable release branch and `dev` is the integration branch. Use scoped feature, fix or documentation branches and reviewed pull requests. Use Conventional Commits, keep secrets and local artifacts out of version control, and record evidence for each phase's acceptance gates.

Three [architecture decisions](docs/adr/README.md) are accepted and in force, one is superseded, and the other seven are proposals. Nothing is deployed. No license has been chosen. No production or educational effectiveness claims are made at this stage.

"TensorFoundry" is a working title. An unrelated company uses the same name, so the public name may change before release. See the [product vision](docs/planning/00-PRODUCT-VISION.md#brand).

## Documentation

| Topic | Documents |
| --- | --- |
| Product | [Vision](docs/planning/00-PRODUCT-VISION.md), [competitive research](docs/planning/01-COMPETITIVE-RESEARCH.md), [requirements](docs/planning/02-PRODUCT-REQUIREMENTS.md) |
| Learning | [Methodology](docs/planning/03-LEARNING-METHODOLOGY.md), [curriculum](docs/planning/04-CURRICULUM.md), [knowledge graph](docs/planning/05-KNOWLEDGE-GRAPH.md), [adaptive learning](docs/planning/11-ADAPTIVE-LEARNING.md) |
| Laboratories | [Engine](docs/planning/07-LABORATORY-ENGINE.md), [catalogue](docs/planning/08-LABORATORY-CATALOGUE.md), [pilot specifications](docs/planning/09-PILOT-LAB-SPECIFICATIONS.md), [coding sandbox](docs/planning/12-CODING-SANDBOX.md) |
| Engineering | [Architecture](docs/planning/06-SYSTEM-ARCHITECTURE.md), [decision records](docs/adr/README.md), [AI mentor](docs/planning/10-AI-MENTOR.md), [infrastructure and cost](docs/planning/18-INFRASTRUCTURE-AND-COST.md) |
| Design | [Design system](docs/planning/13-DESIGN-SYSTEM.md), [instructor dashboard](docs/planning/14-INSTRUCTOR-DASHBOARD.md) |
| Evidence and safety | [Security and privacy](docs/planning/16-SECURITY-AND-PRIVACY.md), [evaluation protocol](docs/planning/17-EVALUATION-PROTOCOL.md), [student pilot](docs/planning/15-STUDENT-PILOT.md) |
| Development | [Development guide](docs/development.md), [writing a kernel](docs/kernel-development.md), [building on Astro](docs/astro-integration.md), [framework comparison](docs/benchmarks/P02-FRAMEWORK-COMPARISON.md), [design system guide](docs/design-system/README.md), [P03 record](docs/phases/P03-ACCEPTANCE.md), [P03 final review](docs/phases/P03-FINAL-INDEPENDENT-ACCEPTANCE.md), [P02-M01 record](docs/phases/P02-M01-ACCEPTANCE.md), [P02-M01 audit](docs/phases/P02-M01-R01-INDEPENDENT-AUDIT.md), [P02 record](docs/phases/P02-ACCEPTANCE.md), [P01 acceptance record](docs/phases/P01-ACCEPTANCE.md), [P01 audit](docs/phases/P01-R01-INDEPENDENT-AUDIT.md) |
| Delivery | [Roadmap](docs/planning/19-IMPLEMENTATION-ROADMAP.md), [P00 audit guide](docs/planning/20-INDEPENDENT-GEMINI-AUDIT.md), [P01 brief](docs/planning/21-P01-IMPLEMENTATION-BRIEF.md), [P00 acceptance record](docs/phases/P00-ACCEPTANCE.md), [P00 audit remediation](docs/phases/P00-C01-REMEDIATION.md) |

See [CONTRIBUTING.md](CONTRIBUTING.md), [SECURITY.md](SECURITY.md) and [AGENTS.md](AGENTS.md) before contributing.
