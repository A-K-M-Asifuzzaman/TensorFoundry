# 05. Prerequisite knowledge graph

## Rules

- A node is a concept that can be assessed on its own, not a chapter heading.
- An edge means "a learner will usually fail at this without that". Helpful but unnecessary links are not edges.
- The graph must have no cycles. Every prerequisite must exist.
- **The edges are expert hypotheses.** They come from subject reasoning, not from data. A subject reviewer must approve them, and pilot data may correct them.

The table is the source of record. The [planning validator](../../scripts/validate_planning.py) checks for cycles, missing nodes, lessons without a concept and differences between this table and the diagram.

## Overview

```mermaid
flowchart LR
  MA[Mathematics]
  PY[Python and arrays]
  DS[Data practice]
  CA[Classical AI]
  ML[Core machine learning]
  DL[Deep learning]
  CV[Computer vision]
  NL[Tokenization]
  TR[Attention]
  LM[Generation]
  RG[Retrieval]
  RA[Responsible AI]
  MA --> CV & DL & DS & LM & ML & TR
  PY --> CV & DS & LM & TR
  DS --> ML
  ML --> DL & RA
  DL --> CV
  NL --> LM & RG & TR
  LM --> RG
```

The diagram covers the 40 pilot concepts only. An arrow from one area to another means that at least one pilot concept in the second area lists a prerequisite in the first. Classical AI stands alone in the pilot. Links to long-term areas, such as agents and MLOps, are in the table. The validator fails if the diagram and the table differ.

## Concepts

"Pilot" gives the lesson that teaches the concept. A dash marks long-term content.

| ID | Concept | Prerequisites | Pilot |
| --- | --- | --- | --- |
| MA-01 | Vectors, norms, dot products | none | L01 |
| MA-02 | Matrices as linear maps | MA-01 | L02 |
| MA-03 | Eigenvalues and eigenvectors | MA-02 | L03 |
| MA-04 | Derivatives and local approximation | none | L04 |
| MA-05 | Partial derivatives and gradient descent | MA-01, MA-04 | L05 |
| MA-06 | Conditional probability | none | L06 |
| MA-07 | Bayes' rule | MA-06 | L07 |
| MA-08 | Sampling distributions and intervals | MA-06 | L08 |
| MA-09 | Singular value decomposition | MA-03 | - |
| MA-10 | Jacobians and the multivariate chain rule | MA-02, MA-05 | - |
| MA-11 | Entropy and KL divergence | MA-06 | - |
| MA-12 | Maximum likelihood | MA-05, MA-06 | - |
| MA-13 | Convexity and constrained optimization | MA-05 | - |
| PY-01 | Arrays, shapes and broadcasting | none | L09 |
| PY-02 | Vectorized computation | PY-01 | L10 |
| PY-03 | Floating point, stability and softmax | PY-01 | L11 |
| PY-04 | Testing and reproducibility | PY-02 | - |
| DS-01 | Missing data | PY-02 | L12 |
| DS-02 | Aggregation and confounding | MA-06 | L13 |
| DS-03 | Encoding and scaling | PY-02 | L14 |
| DS-04 | Experiment design and hypothesis tests | MA-08 | - |
| DS-05 | Causal questions and confounders | DS-02, DS-04 | - |
| CA-01 | State-space formulation | none | L15 |
| CA-02 | Uninformed search | CA-01 | L16 |
| CA-03 | Heuristic search | CA-02 | L17 |
| CA-04 | Adversarial search | CA-02 | L18 |
| CA-05 | Constraint satisfaction | CA-02 | L19 |
| CA-06 | Propositional logic and inference | none | - |
| CA-07 | Classical planning | CA-03, CA-06 | - |
| CA-08 | Bayesian networks | MA-07 | - |
| ML-01 | Generalization and data splits | none | L20 |
| ML-02 | Linear regression | MA-05, ML-01 | L21 |
| ML-03 | Logistic regression | MA-06, ML-02 | L22 |
| ML-04 | Bias, variance and regularization | ML-02 | L23 |
| ML-05 | Nearest neighbours | MA-01, DS-03, ML-01 | L24 |
| ML-06 | Decision trees | MA-06, ML-01 | L25 |
| ML-07 | k-means clustering | MA-01, DS-03 | L26 |
| ML-08 | Metrics and thresholds | MA-06, ML-01 | L27 |
| ML-09 | Leakage and distribution shift | ML-04, ML-08 | L28 |
| ML-10 | Ensembles | ML-04, ML-06 | - |
| ML-11 | Support vector machines and kernels | MA-13, ML-03 | - |
| ML-12 | Principal component analysis | MA-03, DS-03 | - |
| ML-13 | Probability calibration | ML-03, ML-08 | - |
| DL-01 | Scalar chain rule, computational graphs and backpropagation | MA-05 | L29 |
| DL-02 | Multilayer networks and activation | MA-02, ML-03, DL-01 | L30 |
| DL-03 | Initialization and training failure | DL-02 | L31 |
| DL-04 | Optimizers | DL-02 | L32 |
| DL-05 | Normalization and residual connections | DL-03 | - |
| DL-06 | Recurrent networks | DL-02 | - |
| CV-01 | Convolution | MA-01, PY-01 | L33 |
| CV-02 | CNN shapes and receptive fields | CV-01, DL-02 | L34 |
| CV-03 | Detection and segmentation | CV-02, ML-08 | - |
| NL-01 | Tokenization | none | L36 |
| NL-02 | Embeddings | MA-01, NL-01 | - |
| NL-03 | n-gram language models | MA-06, NL-01 | - |
| TR-01 | Scaled dot-product attention | MA-02, MA-06, PY-03, NL-01 | L37 |
| TR-02 | Full transformer block | TR-01, DL-05 | - |
| TR-03 | Positional information | TR-01 | - |
| LM-01 | Next-token sampling | MA-06, PY-03, NL-01 | L38 |
| LM-02 | Pretraining and fine-tuning | TR-02, DL-04 | - |
| LM-03 | Evaluating language models | LM-01, MA-08 | - |
| GN-01 | Variational autoencoders | MA-11, DL-02 | - |
| GN-02 | Diffusion models | MA-08, DL-02 | - |
| RG-01 | Lexical retrieval and ranking metrics | NL-01 | L39 |
| RG-02 | Grounding and citation support | RG-01, LM-01 | L40 |
| RG-03 | Dense retrieval and reranking | RG-01, NL-02 | - |
| CE-01 | Context budgets and selection | RG-02 | - |
| AG-01 | Tool use and control loops | LM-01, CA-01 | - |
| AG-02 | Agent evaluation and failure analysis | AG-01, LM-03 | - |
| RL-01 | Multi-armed bandits | MA-06 | - |
| RL-02 | Markov decision processes | CA-01, RL-01 | - |
| RL-03 | Q-learning | RL-02 | - |
| XA-01 | Feature attribution and its limits | ML-06, DL-02 | - |
| RA-01 | Error rates across groups | ML-08 | L35 |
| RA-02 | Privacy in machine learning | ML-09 | - |
| MO-01 | Versioning data, code and models | PY-04, ML-01 | - |
| MO-02 | Monitoring and drift | ML-09, MO-01 | - |
| LO-01 | Operating and evaluating LLM systems | LM-03, RG-02, MO-02 | - |
| RM-01 | Ablation and replication | DS-04, PY-04, ML-01 | - |

## Small ideas taught inside a pilot lesson

Some lessons need one piece of a concept that the pilot does not teach in full. The lesson introduces that piece itself.

| Lesson | Taught there | Full concept, after the pilot |
| --- | --- | --- |
| L11 | Softmax as a stable way to turn scores into probabilities; L37 and L38 reuse it | - |
| L22 | Log loss as the cost of a confident wrong probability | MA-12 Maximum likelihood |
| L29 | The chain rule for functions of one variable, as a product of local slopes | MA-10 Jacobians and the multivariate chain rule |
| L38 | Entropy as one number for how spread out a distribution is, in nats | MA-11 Entropy and KL divergence |

## Review status

**Pending.** On 2026-12-15 an AI audit found that the first diagram contradicted the table and that four concepts lacked prerequisites. The table and diagram were corrected. No qualified subject reviewer has approved any edge yet, and an AI audit does not replace that review. It is needed before P05 publishes content.

## How the graph is used

1. **Placement.** The diagnostic asks first about concepts in the middle of the graph. A confident correct answer raises the estimate for that concept's prerequisites, and a wrong one sends the next question to a prerequisite. This is an inference about what to ask, not proof of mastery.
2. **Recommendation.** A concept is suggested when its prerequisites look ready. Learners can open anything; a missing prerequisite causes a note, never a lock.
3. **Remediation.** After repeated errors, the system suggests the weakest direct prerequisite and gives the reason.

## Checking edges with data

After the pilot, for each edge A → B, compare success on B between learners who passed and who failed A. If the groups look alike and the interval is narrow, the edge is a candidate for removal. With about 60 learners most intervals will be wide, so the pilot can flag doubtful edges but not validate the graph.
