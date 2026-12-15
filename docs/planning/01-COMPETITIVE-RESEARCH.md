# 01. Competitive research

**Accessed:** 2026-12-15 unless stated. Sources are the products' own pages, repositories or papers where possible. This is a desk review. No product was tested with students, so the limitations below describe scope, not quality.

## What each resource does

| Resource | Strengths | Limits relevant here | Source |
| --- | --- | --- | --- |
| TensorFlow Playground | Trains a small network live; controls for features, layers, activation, regularization, noise and batch size; seed kept in the page state; Apache-2.0 | One model family; no prediction step, derivation, assessment or code view | [Site](https://playground.tensorflow.org/), [source](https://github.com/tensorflow/playground) |
| Transformer Explainer | Runs GPT-2 in the browser on the learner's text; links overview to matrix operations; MIT | One architecture; its authors list retention, transfer and detailed mathematics as untested | [CHI 2026 paper](https://poloclub.github.io/papers/26-chi-transformer-explainer.pdf) |
| CNN Explainer | Moves between network structure and single-pixel arithmetic | Explains inference, not training; authors say beginners need more guidance | [Paper](https://ar5iv.labs.arxiv.org/html/2004.15004) |
| Distill | Set the standard for interactive technical articles | On indefinite hiatus since July 2021 | [Announcement](https://distill.pub/2021/distill-hiatus/) |
| Seeing Theory | Clear probability and statistics visuals in six chapters; English, Chinese and Spanish | Archived; not AI-specific; license statements conflict, so do not reuse | [Site](https://seeing-theory.brown.edu/), [source](https://github.com/seeingtheory/Seeing-Theory) |
| Google ML Crash Course | 12 modules from regression to LLMs, production and fairness; videos, visuals and exercises | Broad introduction; does not cover search, reinforcement learning or the underlying mathematics in depth | [Course](https://developers.google.com/machine-learning/crash-course) |
| MLU-Explain | 14 polished visual essays, including bias-variance and double descent | Essays; no learner model or code exercises seen | [Site](https://mlu-explain.github.io/) |
| Dive into Deep Learning | Full textbook with runnable notebooks in several frameworks; many languages | Assumes sustained reading and coding; Bangla not among the editions seen in its menu | [Site](https://d2l.ai/) |
| Deep-ML | Browser Python problems with instant tests; learning paths and an AI assistant | Centred on implementation; its usage figures are its own claims | [Site](https://www.deep-ml.com/) |
| futurecoder | Free beginner Python course that runs Python in the browser; MIT | General Python, not AI | [Source](https://github.com/alexmojaki/futurecoder) |
| JupyterLite | JupyterLab entirely in the browser | A tool, not a curriculum; not every Jupyter feature works | [Docs](https://jupyterlite.readthedocs.io/en/stable/) |
| Elements of AI | Large-scale public AI literacy course with little mathematics | Aims at general literacy, not engineering | [Site](https://www.elementsofai.com/) |
| CS50.ai | Course tutor designed to guide instead of answering; used at scale | Tied to one course; a 2026 Harvard interview with its lead says the tutor still gave blocks of code up to a quarter of the time despite instructions not to | [Docs](https://cs50.readthedocs.io/cs50.ai/), [interview](https://news.harvard.edu/gazette/story/2026/09/taming-the-duck-for-starters/) |
| OATutor | Open adaptive tutor with Bayesian knowledge tracing, A/B testing and LTI; MIT code | Content is mainly algebra from OpenStax | [Source](https://github.com/CAHLR/OATutor) |
| Brilliant | Short visual, interactive lessons in mathematics, computing and AI (for example gradient descent, decision boundaries, tokenization and n-gram models); learners run code; an AI tutor that "asks guiding questions" | Course list, languages, prices and method of feedback were not readable on the pages opened, so its depth cannot be judged here | [Site](https://brilliant.org/) |
| Berkeley CS188 | Full university AI course with five Python projects after an introductory one, offered again in Fall 2026 | Built for enrolled students; no license for reuse was found on the pages opened, so nothing may be copied. The project pages themselves were not read | [Fall 2026 course](https://inst.eecs.berkeley.edu/~cs188/fa26/) |
| Khanmigo | Mature tutor and teacher tools; Bangla is listed as supported | Bangla is not among its fully quality-tested languages; learner access is limited to the United States (read through a search summary; the page did not load directly) | [Support](https://support.khanacademy.org/hc/en-us/articles/33322691603469) |

Brilliant and CS188 were added after the first audit. Both cover some of the same ground as this project: Brilliant with interactive AI lessons, CS188 with algorithms that learners implement themselves. They are not in the matrix below, because the pages read do not support a fair mark in every row. **Brilliant is the closest commercial alternative seen so far, and a hands-on review is needed before any public comparison.**

## What the evidence says about learning

| Finding | Strength and limit | What we do about it |
| --- | --- | --- |
| Active learning raised exam and concept-inventory scores by 0.47 SD across 158 studies; the odds of failing were 1.95 times higher under lecturing (67 studies) ([Freeman et al., 2014](https://pmc.ncbi.nlm.nih.gov/articles/PMC4060654/)) | Large meta-analysis, but "active learning" covers many methods | Require learner action in each lesson |
| Watching a demonstration gave no better understanding than not seeing it; predicting first did ([Crouch et al., 2004](https://works.swarthmore.edu/fac-physics/203)) | Seven demonstrations in one physics course | Lock the result until a prediction is recorded |
| Transformer Explainer users scored higher on a quiz than blog or video users (p = 0.021 for both; 90 people analysed after 38 of 128 were excluded) ([CHI 2026](https://poloclub.github.io/papers/26-chi-transformer-explainer.pdf)) | One session, immediate test, online participants | Supports the approach; retention remains open, so the pilot measures it |
| Step-based tutoring systems reached d = 0.76, close to human tutoring at 0.79 ([VanLehn, 2011](https://eric.ed.gov/?id=EJ946764)) | Review across many systems and topics | Give feedback on steps, not only on final answers |
| Access to an unguarded GPT-4 tutor was followed by 17% lower exam grades; a guarded tutor avoided the loss but gave no gain ([Bastani et al., 2025](https://ideas.repec.org/a/nas/journl/v122y2025pe2422633122.html)) | Nearly 1,000 students, school mathematics in Turkey | Authored hints first; measure performance with AI switched off |
| Guidance that helps novices can hinder experts ([Tetzlaff et al. meta-analysis](https://d-nb.info/1398457086/34)) | 5,924 participants; helping novices is the stronger effect | Offer beginner and advanced modes, defaulting to more guidance |

## Differentiation matrix

● central, ◐ partial, ○ not found in the pages reviewed. Cells for TensorFoundry describe the **plan**.

| Capability | TF Playground | Transformer Explainer | ML Crash Course | D2L | Deep-ML | OATutor | TensorFoundry (planned) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Live computation in the browser | ● | ● | ◐ | ○ | ● | ○ | ● |
| Prediction required before the result | ○ | ○ | ○ | ○ | ○ | ○ | ● |
| Derivation linked to live state | ○ | ◐ | ◐ | ◐ | ○ | ○ | ● |
| Learner implements the algorithm | ○ | ○ | ◐ | ● | ● | ○ | ● |
| Misconception-specific feedback | ○ | ○ | ○ | ○ | ○ | ◐ | ● |
| Mathematics through to LLMs in one prerequisite graph | ○ | ○ | ◐ | ● | ◐ | ○ | ◐ in the pilot |
| Replayable experiment record | ◐ | ○ | ○ | ◐ | ○ | ○ | ● |
| Reviewed Bangla explanations | ○ | ○ | ○ | ○ | ○ | ○ | ◐ in the pilot |

## Needs that look unmet

1. A forced prediction followed by a real run, across a connected AI curriculum.
2. Failure diagnosis (leakage, shift, bad metrics) treated as a practical skill.
3. Reviewed Bangla explanations with consistent technical terms.
4. Published numerical checks for each educational visualization.

These are conclusions from a limited set of products. They do not support a claim that the product is unique or better. Such a claim would need a wider market review and comparative testing.

## Originality rules

We may learn from ideas and published research. We will not copy layouts, text, questions, code or branding. Reused open-source code must have a compatible license and be recorded in a third-party notice file.
