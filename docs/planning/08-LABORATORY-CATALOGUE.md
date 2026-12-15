# 08. Laboratory catalogue

**210 laboratory concepts for long-term development.** Thirty are selected for the pilot and specified in [09](09-PILOT-LAB-SPECIFICATIONS.md). The other 180 are candidates, not commitments: each needs a full specification, a reviewer and evidence of need before work starts.

## How to read the tables

- **Computation** names what actually runs.
- **Runtime:** K = project kernel in TypeScript (189), P = Python in the browser (7), O = small pretrained model through ONNX Runtime Web (14).
- **Priority:** PL-nn = pilot (30), Tier 2 = next candidates (108), Tier 3 = later (72).

## How the pilot was chosen

A concept entered the pilot when it met all five tests: it supports a pilot lesson, it has a well-known misconception, the learner can predict the outcome, it can be checked against a trusted reference, and it needs no large download. Popular topics that fail a test wait. Diffusion models, for example, fail the prerequisite test for this pilot, and dense retrieval needs a model download.

## Summary

| Area | Laboratories | In pilot |
| --- | --- | --- |
| Mathematics for AI | 22 | 6 |
| Python and scientific computing | 10 | 2 |
| Data science | 12 | 2 |
| Classical artificial intelligence | 14 | 4 |
| Machine learning | 26 | 8 |
| Deep learning | 18 | 3 |
| Computer vision | 12 | 1 |
| Natural language processing | 10 | 1 |
| Transformers | 12 | 1 |
| Large language models | 10 | 1 |
| Generative AI | 10 | 0 |
| Retrieval-augmented generation | 10 | 1 |
| Agentic AI | 8 | 0 |
| Context engineering | 6 | 0 |
| Reinforcement learning | 12 | 0 |
| Explainable AI | 4 | 0 |
| Responsible AI | 4 | 0 |
| MLOps | 4 | 0 |
| LLMOps | 3 | 0 |
| Research methodology | 3 | 0 |
| **Total** | **210** | **30** |

## Catalogue

### Mathematics for AI

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-MA-01 | Dot product and projection | cosine, projection | K | PL-01 |
| LC-MA-02 | Linear transformations and eigenvectors | 2x2 maps, eigenpairs | K | PL-02 |
| LC-MA-03 | Derivative as local approximation | finite differences | K | PL-03 |
| LC-MA-04 | Gradient descent on surfaces | gradient iteration | K | PL-04 |
| LC-MA-05 | Bayes and base rates | posterior from counts | K | PL-05 |
| LC-MA-06 | Sampling and confidence intervals | Monte Carlo coverage | K | PL-06 |
| LC-MA-07 | Matrix multiplication order | composition of maps | K | Tier 2 |
| LC-MA-08 | Gaussian elimination | row reduction with pivoting | K | Tier 2 |
| LC-MA-09 | Determinant as area | signed area | K | Tier 2 |
| LC-MA-10 | Change of basis | basis transforms | K | Tier 2 |
| LC-MA-11 | Singular value decomposition | 2x2 and image SVD | K | Tier 2 |
| LC-MA-12 | Low-rank image approximation | truncated SVD error | P | Tier 3 |
| LC-MA-13 | Chain rule tracer | Jacobian products | K | Tier 2 |
| LC-MA-14 | Taylor approximation | series remainder | K | Tier 2 |
| LC-MA-15 | Newton's method | second-order iteration | K | Tier 2 |
| LC-MA-16 | Constrained optimization | Lagrange multipliers | K | Tier 3 |
| LC-MA-17 | Entropy and cross-entropy | information measures | K | Tier 2 |
| LC-MA-18 | KL divergence asymmetry | divergence both ways | K | Tier 2 |
| LC-MA-19 | Maximum likelihood explorer | likelihood surface | K | Tier 2 |
| LC-MA-20 | Covariance geometry | covariance ellipse | K | Tier 2 |
| LC-MA-21 | Law of large numbers | running means, heavy tails | K | Tier 2 |
| LC-MA-22 | Markov chain convergence | power iteration | K | Tier 3 |

### Python and scientific computing

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-PY-01 | Broadcasting and shapes | NumPy shape rules | K | PL-07 |
| LC-PY-02 | Floating point and log-sum-exp | stable summation | K | PL-08 |
| LC-PY-03 | Loops against vectorized code | timed operations | P | Tier 2 |
| LC-PY-04 | Views and copies | memory sharing | P | Tier 2 |
| LC-PY-05 | Sorting algorithm cost | operation counts | K | Tier 2 |
| LC-PY-06 | Recursion and memoization | call tree | K | Tier 2 |
| LC-PY-07 | Sparse matrices | storage and products | P | Tier 3 |
| LC-PY-08 | Numerical integration | quadrature error | K | Tier 3 |
| LC-PY-09 | Random generators | sequence tests | K | Tier 3 |
| LC-PY-10 | Profiling a slow program | line timing | P | Tier 3 |

### Data science

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-DS-01 | Missing data treatments | deletion and imputation | K | PL-09 |
| LC-DS-02 | Simpson's paradox | stratified rates | K | PL-10 |
| LC-DS-03 | Histogram bin choice | binning | K | Tier 2 |
| LC-DS-04 | Outliers and robust statistics | mean, median, MAD | K | Tier 2 |
| LC-DS-05 | Correlation and shape | Pearson and Spearman | K | Tier 2 |
| LC-DS-06 | Hypothesis test simulator | permutation test | K | Tier 2 |
| LC-DS-07 | Multiple comparisons | false positive rate | K | Tier 2 |
| LC-DS-08 | Statistical power | power simulation | K | Tier 2 |
| LC-DS-09 | Bootstrap intervals | resampling | K | Tier 2 |
| LC-DS-10 | Categorical encoding | one-hot and target encoding | P | Tier 2 |
| LC-DS-11 | Confounding and adjustment | simulated causal graph | K | Tier 3 |
| LC-DS-12 | Misleading chart repair | axis and area distortion | K | Tier 3 |

### Classical artificial intelligence

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-CA-01 | Uninformed search frontier | BFS, DFS, uniform cost | K | PL-11 |
| LC-CA-02 | A-star and heuristics | A-star, admissibility | K | PL-12 |
| LC-CA-03 | Minimax and alpha-beta | game tree search | K | PL-13 |
| LC-CA-04 | Constraint satisfaction | backtracking | K | PL-14 |
| LC-CA-05 | Iterative deepening | depth-limited search | K | Tier 2 |
| LC-CA-06 | Weighted A-star | bounded suboptimality | K | Tier 2 |
| LC-CA-07 | Hill climbing and annealing | local search | K | Tier 2 |
| LC-CA-08 | Genetic algorithm | selection, crossover | K | Tier 3 |
| LC-CA-09 | Arc consistency | AC-3 | K | Tier 2 |
| LC-CA-10 | Propositional resolution | resolution proof | K | Tier 3 |
| LC-CA-11 | Forward and backward chaining | rule inference | K | Tier 3 |
| LC-CA-12 | Planning with preconditions | state-space planner | K | Tier 3 |
| LC-CA-13 | Bayesian network inference | variable elimination | K | Tier 3 |
| LC-CA-14 | Monte Carlo tree search | UCT | K | Tier 3 |

### Machine learning

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-ML-01 | Linear regression | OLS and gradient descent | K | PL-15 |
| LC-ML-02 | Logistic regression | maximum likelihood | K | PL-16 |
| LC-ML-03 | Overfitting and complexity | polynomial regression | K | PL-17 |
| LC-ML-04 | k-nearest neighbours and scaling | distance vote | K | PL-18 |
| LC-ML-05 | Decision tree splits | Gini gain | K | PL-19 |
| LC-ML-06 | k-means and initialization | Lloyd iteration | K | PL-20 |
| LC-ML-07 | Metrics and thresholds | ROC, PR, confusion matrix | K | PL-21 |
| LC-ML-08 | Data leakage | selection inside and outside CV | K | PL-22 |
| LC-ML-09 | Ridge and lasso paths | coordinate descent | K | Tier 2 |
| LC-ML-10 | Learning curves | repeated fits | K | Tier 2 |
| LC-ML-11 | Cross-validation variance | k-fold resampling | K | Tier 2 |
| LC-ML-12 | Label noise | noisy training labels | K | Tier 2 |
| LC-ML-13 | Covariate shift | reweighting | K | Tier 2 |
| LC-ML-14 | Concept drift | streaming error | K | Tier 3 |
| LC-ML-15 | Naive Bayes text classifier | multinomial counts | K | Tier 2 |
| LC-ML-16 | Support vector margin | SMO on small data | K | Tier 2 |
| LC-ML-17 | Kernel trick | feature mapping | K | Tier 3 |
| LC-ML-18 | Random forest | bagged trees | K | Tier 2 |
| LC-ML-19 | Gradient boosting | residual fitting | K | Tier 2 |
| LC-ML-20 | Principal component analysis | eigendecomposition | K | Tier 2 |
| LC-ML-21 | t-SNE perplexity | neighbour embedding | K | Tier 3 |
| LC-ML-22 | Density clustering | DBSCAN | K | Tier 2 |
| LC-ML-23 | Gaussian mixtures | EM | K | Tier 2 |
| LC-ML-24 | Hierarchical clustering | linkage merges | K | Tier 3 |
| LC-ML-25 | Probability calibration | reliability curve | K | Tier 2 |
| LC-ML-26 | Hyperparameter search | grid and random search | K | Tier 3 |

### Deep learning

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-DL-01 | Backpropagation graph | reverse-mode gradients | K | PL-23 |
| LC-DL-02 | Multilayer network trainer | MLP on 2D data | K | PL-24 |
| LC-DL-03 | Optimizer comparison | SGD, momentum, Adam | K | PL-26 |
| LC-DL-04 | Perceptron limits | perceptron updates | K | Tier 2 |
| LC-DL-05 | Activation functions | gradient flow | K | Tier 2 |
| LC-DL-06 | Initialization scale | activation variance | K | Tier 2 |
| LC-DL-07 | Vanishing and exploding gradients | deep chain | K | Tier 2 |
| LC-DL-08 | Batch size and noise | minibatch gradients | K | Tier 2 |
| LC-DL-09 | Learning rate schedules | scheduled training | K | Tier 2 |
| LC-DL-10 | Dropout | random masking | K | Tier 2 |
| LC-DL-11 | Batch and layer normalization | normalized activations | K | Tier 2 |
| LC-DL-12 | Residual connections | gradient norms by depth | K | Tier 2 |
| LC-DL-13 | Early stopping | validation monitoring | K | Tier 2 |
| LC-DL-14 | Loss landscape slices | 2D weight slice | K | Tier 3 |
| LC-DL-15 | Recurrent network unrolling | BPTT | K | Tier 3 |
| LC-DL-16 | LSTM gates | gated recurrence | K | Tier 3 |
| LC-DL-17 | Autoencoder bottleneck | reconstruction | K | Tier 2 |
| LC-DL-18 | Double descent | width sweep | P | Tier 3 |

### Computer vision

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-CV-01 | Convolution and filters | cross-correlation | K | PL-25 |
| LC-CV-02 | Image as numbers | channels, histograms | K | Tier 2 |
| LC-CV-03 | Padding, stride and pooling | output shapes | K | Tier 2 |
| LC-CV-04 | Receptive field | dependency tracing | K | Tier 2 |
| LC-CV-05 | Small CNN inspector | pretrained feature maps | O | Tier 2 |
| LC-CV-06 | Data augmentation | geometric transforms | K | Tier 2 |
| LC-CV-07 | Transfer learning | linear probe on features | O | Tier 3 |
| LC-CV-08 | Intersection over union | box overlap | K | Tier 2 |
| LC-CV-09 | Non-maximum suppression | box filtering | K | Tier 2 |
| LC-CV-10 | Segmentation metrics | Dice and IoU | K | Tier 3 |
| LC-CV-11 | Adversarial perturbation | fast gradient sign | O | Tier 3 |
| LC-CV-12 | Class activation maps | gradient weighting | O | Tier 3 |

### Natural language processing

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-NL-01 | Byte-pair tokenization | merge rules | K | PL-27 |
| LC-NL-02 | Text cleaning effects | normalization | K | Tier 2 |
| LC-NL-03 | Bangla Unicode normalization | NFC and grapheme clusters | K | Tier 2 |
| LC-NL-04 | TF-IDF vectors | term weighting | K | Tier 2 |
| LC-NL-05 | n-gram language model | counts and smoothing | K | Tier 2 |
| LC-NL-06 | Word embeddings | skip-gram on small corpus | K | Tier 3 |
| LC-NL-07 | Embedding similarity | cosine neighbours | O | Tier 2 |
| LC-NL-08 | Edit distance | dynamic programming | K | Tier 2 |
| LC-NL-09 | Named entity tagging | Viterbi decoding | K | Tier 3 |
| LC-NL-10 | Translation metrics | BLEU and chrF | K | Tier 3 |

### Transformers

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-TR-01 | Scaled dot-product attention | softmax weights | K | PL-28 |
| LC-TR-02 | Multi-head attention | split projections | K | Tier 2 |
| LC-TR-03 | Positional encoding | sinusoidal and rotary | K | Tier 2 |
| LC-TR-04 | Causal masking | masked softmax | K | Tier 2 |
| LC-TR-05 | Transformer block walkthrough | attention, MLP, residual | K | Tier 2 |
| LC-TR-06 | Attention cost | operation counts | K | Tier 2 |
| LC-TR-07 | Key-value cache | incremental decoding | K | Tier 2 |
| LC-TR-08 | Encoder and decoder roles | cross-attention | K | Tier 3 |
| LC-TR-09 | Attention head inspection | pretrained weights | O | Tier 2 |
| LC-TR-10 | Logit lens | intermediate projections | O | Tier 3 |
| LC-TR-11 | Induction pattern | synthetic sequence task | O | Tier 3 |
| LC-TR-12 | Quantization error | reduced precision weights | O | Tier 3 |

### Large language models

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-LM-01 | Decoding and sampling | temperature, top-k, top-p | K | PL-29 |
| LC-LM-02 | Beam search | sequence scores | K | Tier 2 |
| LC-LM-03 | Perplexity | held-out likelihood | K | Tier 2 |
| LC-LM-04 | In-context examples | small model prompts | O | Tier 3 |
| LC-LM-05 | Fine-tuning a tiny model | character model | K | Tier 3 |
| LC-LM-06 | Low-rank adaptation | rank and parameters | K | Tier 3 |
| LC-LM-07 | Preference optimization | pairwise loss | K | Tier 3 |
| LC-LM-08 | Evaluation contamination | overlap detection | K | Tier 3 |
| LC-LM-09 | Judge agreement | kappa and bias | K | Tier 2 |
| LC-LM-10 | Hallucination case review | claim labelling | K | Tier 2 |

### Generative AI

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-GN-01 | Gaussian sampling by transformation | Box-Muller | K | Tier 2 |
| LC-GN-02 | Mixture density model | likelihood fit | K | Tier 3 |
| LC-GN-03 | Variational autoencoder latent space | ELBO | K | Tier 3 |
| LC-GN-04 | GAN on 2D data | adversarial training | K | Tier 3 |
| LC-GN-05 | Mode collapse | generator coverage | K | Tier 3 |
| LC-GN-06 | Diffusion noising | forward process | K | Tier 2 |
| LC-GN-07 | Diffusion denoising | learned score on 2D | K | Tier 3 |
| LC-GN-08 | Guidance strength | conditional score | K | Tier 3 |
| LC-GN-09 | Normalizing flow | invertible maps | K | Tier 3 |
| LC-GN-10 | Evaluating generated samples | distribution distance | K | Tier 3 |

### Retrieval-augmented generation

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-RG-01 | BM25 ranking and metrics | BM25, recall, MRR, nDCG | K | PL-30 |
| LC-RG-02 | Chunk size | segmentation and recall | K | Tier 2 |
| LC-RG-03 | Dense retrieval | embedding search | O | Tier 2 |
| LC-RG-04 | Hybrid fusion | reciprocal rank fusion | K | Tier 2 |
| LC-RG-05 | Reranking | cross-encoder scores | O | Tier 3 |
| LC-RG-06 | Approximate nearest neighbours | graph search recall | K | Tier 3 |
| LC-RG-07 | Citation support | claim and passage check | K | Tier 2 |
| LC-RG-08 | Retrieval failure sorting | error taxonomy | K | Tier 2 |
| LC-RG-09 | Distractor passages | ranking under noise | K | Tier 3 |
| LC-RG-10 | Bangla and English retrieval | cross-language recall | O | Tier 3 |

### Agentic AI

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-AG-01 | Agent loop tracer | observe, choose, act | K | Tier 2 |
| LC-AG-02 | Tool choice | typed tool calls | K | Tier 2 |
| LC-AG-03 | Plan and replan | planner with failures | K | Tier 3 |
| LC-AG-04 | Memory policies | store and recall | K | Tier 3 |
| LC-AG-05 | Error compounding | multi-step reliability | K | Tier 2 |
| LC-AG-06 | Indirect prompt injection | simulated untrusted text | K | Tier 2 |
| LC-AG-07 | Permission design | least privilege simulator | K | Tier 3 |
| LC-AG-08 | Agent evaluation | task success intervals | K | Tier 3 |

### Context engineering

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-CE-01 | Context budget | token allocation | K | Tier 2 |
| LC-CE-02 | Passage ordering | position effects | O | Tier 3 |
| LC-CE-03 | Summarize or retrieve | information loss | K | Tier 3 |
| LC-CE-04 | Structured output checks | schema validation | K | Tier 2 |
| LC-CE-05 | Instruction conflicts | priority cases | K | Tier 3 |
| LC-CE-06 | Conversation compression | retained facts | K | Tier 3 |

### Reinforcement learning

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-RL-01 | Multi-armed bandit | epsilon-greedy, UCB | K | Tier 2 |
| LC-RL-02 | Thompson sampling | posterior sampling | K | Tier 2 |
| LC-RL-03 | Gridworld values | value iteration | K | Tier 2 |
| LC-RL-04 | Policy iteration | evaluate and improve | K | Tier 2 |
| LC-RL-05 | Q-learning | temporal difference | K | Tier 2 |
| LC-RL-06 | SARSA and Q-learning | on- and off-policy | K | Tier 2 |
| LC-RL-07 | Exploration schedules | regret curves | K | Tier 2 |
| LC-RL-08 | Reward shaping | altered reward | K | Tier 2 |
| LC-RL-09 | Discount factor | horizon effects | K | Tier 2 |
| LC-RL-10 | Policy gradient | REINFORCE | K | Tier 3 |
| LC-RL-11 | Cart-pole control | simulated physics | K | Tier 3 |
| LC-RL-12 | Reward hacking | proxy objective | K | Tier 3 |

### Explainable AI

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-XA-01 | Permutation importance | feature shuffling | K | Tier 2 |
| LC-XA-02 | Shapley values | exact small-game values | K | Tier 2 |
| LC-XA-03 | Partial dependence | averaged predictions | K | Tier 3 |
| LC-XA-04 | Explanation instability | perturbed inputs | K | Tier 3 |

### Responsible AI

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-RA-01 | Group error rates | confusion matrix by group | K | Tier 2 |
| LC-RA-02 | Fairness criteria conflict | rate constraints | K | Tier 2 |
| LC-RA-03 | Differential privacy | Laplace mechanism | K | Tier 3 |
| LC-RA-04 | Reidentification risk | k-anonymity | K | Tier 3 |

### MLOps

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-MO-01 | Data versioning | content hashes | K | Tier 3 |
| LC-MO-02 | Drift monitoring | population stability | K | Tier 2 |
| LC-MO-03 | Canary release | sequential comparison | K | Tier 3 |
| LC-MO-04 | Training and serving skew | feature mismatch | K | Tier 2 |

### LLMOps

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-LO-01 | Prompt regression tests | pass-rate intervals | K | Tier 3 |
| LC-LO-02 | Cost and latency model | token accounting | K | Tier 2 |
| LC-LO-03 | Evaluation set design | coverage and size | K | Tier 3 |

### Research methodology

| ID | Laboratory | Computation | Runtime | Priority |
| --- | --- | --- | --- | --- |
| LC-RM-01 | Ablation planner | factorial runs | K | Tier 2 |
| LC-RM-02 | Seed variance | repeated training | K | Tier 2 |
| LC-RM-03 | Reporting uncertainty | interval choice | K | Tier 3 |
