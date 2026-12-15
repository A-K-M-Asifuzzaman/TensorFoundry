# 04. Curriculum

## Alignment with CS2023

CS2023 is the ACM, IEEE-CS and AAAI guideline for undergraduate computing. The figures below come from the [report](https://csed.acm.org/wp-content/uploads/2025/11/CS2023-Report.htm) and are classroom lecture-hour equivalents.

| CS2023 unit | CS Core hours | KA Core hours | Covered by |
| --- | --- | --- | --- |
| AI: Fundamental Issues | 2 | 1 | Track 3 |
| AI: Search | 2, plus 3 shared with Algorithms | 6 | Track 3 |
| AI: Knowledge Representation and Reasoning | 1, plus 1 shared with Mathematics | 2 | Track 1 (probability); logic is post-pilot |
| AI: Machine Learning | 4 | 6 | Tracks 4 and 5 |
| AI: Applications and Societal Impact | 3 | 3 | L28, L35, L40, and within other lessons |
| Mathematics: Probability | 11 | 29 | Track 1, intuition only |
| Mathematics: Statistics | 10 | 30 | Tracks 1 and 2, intuition only |
| Mathematics: Linear Algebra | 5 | 35 | Track 1, intuition only |
| Mathematics: Calculus | 0 | 40 | Track 1, intuition only |

The AI knowledge area totals 12 CS Core and 18 KA Core hours. CS2023 recommends teaching ethics and fairness together with the methods they apply to, and the pilot follows that.

**The pilot supplements courses; it does not replace them.** Logical representation, planning, NLP, robotics and perception are non-core units in CS2023. The pilot leaves out logic and planning, and covers NLP and perception only in part.

## Long-term programme

| Area | Scope beyond the pilot |
| --- | --- |
| Mathematics for AI | SVD, optimization, information theory, estimation |
| Python and scientific computing | Profiling, testing, sparse data, reproducible environments |
| Data science | Visualization, SQL, causal questions, experiment design |
| Classical AI | Logic, planning, probabilistic graphical models, MCTS |
| Machine learning | Ensembles, SVMs, dimensionality reduction, calibration, time series |
| Deep learning | Normalization, residual networks, recurrent networks, regularization |
| Computer vision | Detection, segmentation, augmentation, robustness |
| NLP and transformers | Embeddings, sequence labelling, full transformer blocks, positional encoding |
| LLMs and generative AI | Pretraining, fine-tuning, VAEs, GANs, diffusion |
| RAG, agents and context engineering | Chunking, reranking, tool use, memory, context budgets, failure analysis |
| Reinforcement learning | Bandits, MDPs, Q-learning, policy gradients |
| Explainable and responsible AI | Attribution limits, fairness definitions, privacy, governance |
| MLOps and LLMOps | Versioning, monitoring, drift, evaluation in production, cost |
| Research methodology | Reading papers, ablations, replication, reporting uncertainty |

Areas are opened only when reviewers exist. A topic with no reviewer has no lessons.

## Pilot: six tracks, 40 lessons

| Track | Main year | Lessons | Laboratories |
| --- | --- | --- | --- |
| 1. Mathematical foundations | 1 | L01 to L08 | PL-01 to PL-06 |
| 2. Python and honest data work | 1 | L09 to L14 | PL-07 to PL-10, PL-18 |
| 3. Classical AI | 2 | L15 to L19 | PL-11 to PL-14 |
| 4. Core machine learning | 2 | L20 to L28 | PL-15 to PL-22 |
| 5. Neural networks, vision and responsible evaluation | 3 | L29 to L35 | PL-21, PL-23 to PL-26 |
| 6. Language models and retrieval | 3 | L36 to L40 | PL-27 to PL-30 |

Tracks 1 to 4 are finished in phases P04 to P07, and Tracks 5 and 6 in P08 ([roadmap](19-IMPLEMENTATION-ROADMAP.md)). The smallest useful subset is the reduced pilot in [02](02-PRODUCT-REQUIREMENTS.md).

Year labels are suggestions. Placement comes from prerequisites and the diagnostic.

### Lesson blueprint

Concept IDs are defined in [05](05-KNOWLEDGE-GRAPH.md), with the small ideas that L11, L22, L29 and L38 teach inside the lesson. Each lesson also uses the standard three formative items.

#### Track 1: Mathematical foundations

| Lesson | Objective | Concept | Lab | Target misconception | Corrective feedback | Diagnostic assessment | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L01 Vectors and similarity | Use dot products and projection to compare directions | MA-01 | PL-01 | A large dot product means similar direction | Scale one vector and watch the cosine stay fixed | Rank pairs by cosine, not by dot product | Compare two documents of different length |
| L02 Matrices transform space | Predict where a 2×2 matrix sends the grid | MA-02 | PL-02 | Matrix product order does not matter | Apply rotation and shear in both orders | Choose the image of a shape | Undo an image transformation |
| L03 Eigenvectors | Identify directions a matrix only scales | MA-03 | PL-02 | Every matrix has real eigenvectors | Try a 90° rotation | Match matrices to their fixed directions | Explain the main axis of a point cloud |
| L04 Derivatives and error | Estimate a slope and explain numerical error | MA-04 | PL-03 | A smaller step is always more accurate | Plot error against step size | Choose the best step from an error curve | Judge a noisy sensor's rate of change |
| L05 Gradient descent | Predict how the learning rate changes the path | MA-05 | PL-04 | A larger rate always trains faster | Show the sign flip in the steep direction | Match rates to traces | Diagnose a diverging training log |
| L06 Conditional probability | Distinguish P(A given B) from P(B given A) | MA-06 | PL-05 | The two are the same | Count people instead of percentages | Read a frequency grid | Interpret a spam filter's alarm rate |
| L07 Bayes' rule | Update a belief with a base rate | MA-07 | PL-05 | A 90% sensitive test makes a positive 90% certain | Change only the prevalence | Compute a posterior from counts | Screen for a rare machine fault |
| L08 Sampling and uncertainty | Explain standard error and interval coverage | MA-08 | PL-06 | A 95% interval has a 95% chance of holding the true value | Draw many intervals, count those that miss | Select the correct interval statement | Compare two models on a small test set |

#### Track 2: Python and honest data work

| Lesson | Objective | Concept | Lab | Target misconception | Corrective feedback | Diagnostic assessment | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L09 Arrays and broadcasting | Predict result shapes and values | PY-01 | PL-07 | Shapes align from the left | Align shapes from the right edge | Mark valid shape pairs | Standardize each column of a table |
| L10 Vectorized computation | Replace a loop with array operations | PY-02 | PL-07 | Vectorized code is right if it runs | Trigger a silent wrong broadcast | Find the silent shape bug | Compute all pairwise distances |
| L11 Floating point | Choose a numerically stable form, using softmax as the example | PY-03 | PL-08 | Computers calculate exactly | Compare naive and stable results | Spot the overflow risk | Repair a softmax that returns NaN |
| L12 Missing data | Choose and defend a treatment | DS-01 | PL-09 | Filling in the mean is harmless | Show the variance shrink | Identify when missingness carries information | Treat missing income in a survey |
| L13 Exploring without fooling yourself | Check subgroups before concluding | DS-02 | PL-10 | A trend in the total holds in every group | Split the table by the third variable | Find the reversing variable | Review a claim about two departments |
| L14 Encoding and scaling | Prepare features for a distance-based model | DS-03 | PL-18 | Units do not affect the model | Change income from taka to thousands | Choose an encoding for a nominal field | Prepare a mixed-type admissions table |

#### Track 3: Classical AI

| Lesson | Objective | Concept | Lab | Target misconception | Corrective feedback | Diagnostic assessment | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L15 State spaces | Write a problem as states, actions and costs | CA-01 | PL-11 | The state is the whole world | Remove a field that no action uses | Choose the smallest sufficient state | Model a ferry timetable |
| L16 Uninformed search | Compare BFS, DFS and uniform-cost search | CA-02 | PL-11 | BFS always finds the cheapest path | Give one edge a large cost | Match frontier order to algorithm | Route through roads with tolls |
| L17 A* search | Judge whether a heuristic is admissible | CA-03 | PL-12 | A bigger heuristic is always better | Raise it until the answer is wrong | Find the overestimating node | Design a heuristic for a delivery map |
| L18 Games | Trace minimax and alpha-beta pruning | CA-04 | PL-13 | Pruning can change the answer | Compare values with pruning off | Mark prunable leaves | Order moves to prune more |
| L19 Constraints | Solve a problem by backtracking | CA-05 | PL-14 | Backtracking tries every combination | Show the rejected subtrees | Predict the next assignment | Schedule examinations without clashes |

#### Track 4: Core machine learning

| Lesson | Objective | Concept | Lab | Target misconception | Corrective feedback | Diagnostic assessment | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L20 Learning means generalizing | Explain training, validation and test roles | ML-01 | PL-17 | Low training error means a good model | Reveal held-out error | Assign data to the right split | Critique a project that reports training accuracy |
| L21 Linear regression | Connect residuals, loss and fitted line | ML-02 | PL-15 | The line should pass through the most points | Drag one outlier | Choose the line with the lower squared loss | Predict rent and state the limits |
| L22 Logistic regression | Interpret probability, boundary and threshold | ML-03 | PL-16 | 0.5 is always the right threshold | Change the cost of one error type | Choose a threshold from costs | Decide when to flag a transaction |
| L23 Overfitting | Trade off bias and variance | ML-04 | PL-17 | More data fixes every poor fit | Add data to a degree-1 model | Diagnose from two learning curves | Choose a model for 30 samples |
| L24 Nearest neighbours | Explain the effect of k and of distance | ML-05 | PL-18 | k = 1 is best because it fits perfectly | Flip one noisy label | Predict a boundary change | Find similar products |
| L25 Decision trees | Compute and compare splits | ML-06 | PL-19 | The best first split gives the best tree | Try XOR, where no first split helps | Compute a Gini gain | Explain a loan decision path |
| L26 k-means | Explain initialization and cluster shape limits | ML-07 | PL-20 | The algorithm finds the true groups | Start from the poor centroids | Predict the assignment after one step | Segment customers and question the result |
| L27 Metrics under imbalance | Choose a metric that fits the decision | ML-08 | PL-21 | High accuracy means a useful model | Compare with always predicting "no" | Read a confusion matrix | Evaluate a rare disease screen |
| L28 Leakage and shift | Find how an evaluation was corrupted | ML-09 | PL-22 | Cross-validation always prevents leakage | Run the pipeline on pure noise | Locate the leaking step | Audit a published notebook |

#### Track 5: Neural networks, vision and responsible evaluation

| Lesson | Objective | Concept | Lab | Target misconception | Corrective feedback | Diagnostic assessment | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L29 Backpropagation | Use the one-variable chain rule to compute gradients on a graph | DL-01 | PL-23 | Backpropagation updates the weights | Separate gradient from update | Fill in one missing local gradient | Add a new operation to the graph |
| L30 Multilayer networks | Explain why non-linearity matters | DL-02 | PL-24 | More linear layers add power | Collapse them into one matrix | Match boundary to network | Choose a network for rings of data |
| L31 When training fails | Diagnose a bad start, a plateau or a dead unit | DL-03 | PL-24 | Training always finds the solution | Repeat with other seeds | Diagnose from curves and gradients | Debug a network with equal hidden units |
| L32 Optimizers | Compare SGD, momentum and Adam | DL-04 | PL-26 | Adam is always better | Scale the gradients by 1,000 | Match update traces to optimizers | Choose an optimizer and test it fairly |
| L33 Convolution | Compute a filter response by hand | CV-01 | PL-25 | Filters look for whole objects | Move the edge by one pixel | Compute one output cell | Design a filter for horizontal lines |
| L34 Inside a small CNN | Track shapes and receptive fields | CV-02 | PL-25 | Pooling keeps exact position | Shift the input and compare | Find the shape error | Size a network for 64-pixel images |
| L35 Evaluation across groups | Check who bears a model's errors | RA-01 | PL-21 | Equal accuracy means equal treatment | Split the confusion matrix by group | Compare error rates | Review a scholarship screening model |

#### Track 6: Language models and retrieval

| Lesson | Objective | Concept | Lab | Target misconception | Corrective feedback | Diagnostic assessment | Transfer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| L36 Tokenization | Build merges and predict token counts | NL-01 | PL-27 | One token is one word | Tokenize the same sentence in Bangla | Predict the next merge | Compare the cost of two languages |
| L37 Attention | Compute attention weights by hand | TR-01 | PL-28 | Attention weights explain the model's reasons | Change values, keep the weights | Compute one row | Add a causal mask |
| L38 Generation | Predict the effect of sampling settings and read entropy as spread | LM-01 | PL-29 | Temperature adds knowledge or creativity | Show the ranking stay the same | Match settings to distributions | Choose settings for a factual task |
| L39 Retrieval | Score and evaluate a ranking | RG-01 | PL-30 | Sharing more words always means relevance | Repeat a term, lengthen a document | Compute recall at k | Build a test set for course notes |
| L40 Grounded answers | Separate retrieval, support and correctness | RG-02 | PL-30 | A citation proves the claim | Cite a passage that does not support it | Label claims as supported or not | Audit five generated answers |

## Minimum content record for each lesson

Objective, prerequisites, CS2023 unit, English text, Bangla text where in scope, laboratory version, misconception codes, three items with solutions, coding exercise if any, transfer task, sources, author, reviewers and review date.
