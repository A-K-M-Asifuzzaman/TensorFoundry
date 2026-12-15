# 09. Pilot laboratory specifications

These are the 30 laboratories for the pilot. Each entry states the algorithm, inputs, outputs, correctness rule, educational goal and edge cases. Shared behaviour such as stepping, export, prediction and accessibility is in [07](07-LABORATORY-ENGINE.md) and is not repeated.

## Where the reference values come from

Every "Reference" line was computed during P00 by the script at the end of this file, with Python 3.12, NumPy 2.5.1, SciPy 1.18.0 and scikit-learn 1.9.0. They are fixed examples for checking a future implementation, not results from a TensorFoundry product. Values with a NumPy seed depend on NumPy's generator. P02 saves small data sets of that kind as fixture files. Large ones (PL-06 and PL-22) are generated again in both languages with the project generator, so that no large file is shipped; the NumPy values here then show the expected size of the effect, not the exact digits.

## Rules for every laboratory

- Reference values are tested in Chrome, Firefox and Safari.
- "Undefined" results are shown as undefined, never as 0.
- A tolerance is loosened only through an ADR that explains the numerical reason.
- Cross-browser tolerance for results that use exp, log, sin or cos is 1e-12 relative for one evaluation, unless the entry says otherwise.

## Numerical rules shared by several laboratories

| Topic | Rule |
| --- | --- |
| Exponential values | `-log1p(-u)`. The generator can return u = 0, where `-log(u)` would be infinite |
| Normal values | Box-Muller: z₁ = √(−2 ln(1−u₁)) cos(2πu₂), z₂ with sin. Both values are used, z₁ first |
| log-sum-exp | Take the maximum m. If m is infinite, return m. Otherwise return m + ln Σ exp(xᵢ − m). Empty input gives −∞; a NaN input gives NaN |
| Log loss | From the score s, never from the probability: logaddexp(0, s) − y·s. It stays finite when the probability rounds to 0 or 1 |
| Least squares | Householder QR with column pivoting. A pivot is treated as zero at or below max(rows, columns) × 2⁻⁵² × the largest pivot. If the rank is too low, report "no unique solution" and do not draw a line. Do not form XᵀX |
| Monte Carlo results | Show the number of replications M and the standard error √(p(1−p)/M). Compare two simulated values with 4 standard errors of their difference, not with a fixed number of decimals |

## Random generator test vectors

xoshiro128** seeded by splitmix32. A JavaScript version and the Python version below gave the same integers during P00.

- seed 42 first five u32: 660444221, 3652823732, 77672526, 910233633, 2297337756
- seed 0 first five u32: 1789933344, 44971166, 2521387044, 3848737593, 1138324114
- seed 42: first three Exponential(1) by -log1p(-u): 0.166966042, 1.900387321, 0.018250068
- seed 42: first two normals by Box-Muller on (1-u1, u2): 0.341098299, -0.466459039

For longer sequences, write the first 10,000 `u32()` values as big-endian unsigned 32-bit integers (40,000 bytes) and take the SHA-256 digest. The byte order is fixed in the writer, so the machine does not matter.

| Seed | SHA-256 of the first 10,000 values |
| --- | --- |
| 0 | `c55ec9a7e414f661832073b20f85d31fc6b29a4cf705db0c5e30d7aa7eea7c12` |
| 1 | `90af18835b2c7ddf1dc082f8fd539810545fdd64b1142df906cfaeec4ecc4a89` |
| 42 | `06c5d8bc73c707ed1ab9d89a96f988efe03441ec6a012513d228400479e06bd6` |
| 123456789 | `3fb6bc1a6a46557ae9d1bf709b55f10c7948ec4d6a86533d1af643d064e39f9e` |
| 4294967295 | `bdfd7089273b2bcce3d4080e1f4a88e600d8184607ea11e91b5ec6803b51f132` |

Python and Node.js produced these digests on 2026-12-15. An auditor's separate implementation gave the same digests for seeds 0 and 42. Browser engines have not been tested; P01 does that.

## Specifications

### PL-01: Dot product and projection

- **Goal:** Separate the size of a dot product from the similarity of direction.
- **Predict:** Does doubling one vector change the cosine?
- **Algorithm:** Dot product, Euclidean norms, cosine, orthogonal projection.
- **Controls:** Two draggable 2D vectors in [-10, 10], numeric inputs, normalize toggle.
- **Outputs:** Dot product, angle, cosine, projection vector and residual.
- **Tolerance:** 1e-12 absolute; residual is perpendicular to b within 1e-10.
- **Reference:** a=(3,4), b=(2,1): dot=10, proj=(4, 2), cos=0.894427.
- **Edge cases:** Zero vector makes cosine undefined and the laboratory says so; perpendicular and opposite vectors; rounding that pushes cosine above 1 is clamped before the angle is taken.

### PL-02: Linear transformations and eigenvectors

- **Goal:** Predict how a 2×2 matrix moves the plane, and find directions it only scales.
- **Predict:** Mark any direction that will not turn.
- **Algorithm:** Matrix product, determinant, closed-form eigenvalues from the characteristic polynomial.
- **Controls:** Four entries in [-3, 3], presets, composition order.
- **Outputs:** Transformed grid, determinant as signed area, eigenvalues and eigenvectors.
- **Tolerance:** Residual of Av − λv below 1e-9; vectors compared up to sign.
- **Reference:** A=[[2,1],[1,2]]: eigenvalues 3, 1; det=3.
- **Edge cases:** Rotation (complex eigenvalues), shear with one eigenvector, singular matrix, multiples of the identity where every direction is an eigenvector.

### PL-03: Derivative as local approximation

- **Goal:** Explain why shrinking the step first helps and then hurts.
- **Predict:** Draw error against step size before seeing it.
- **Algorithm:** Forward and central differences compared with the analytic derivative.
- **Controls:** Function, point, step from 1e-1 to 1e-15 on a log scale, method.
- **Outputs:** Secant and tangent lines, estimate, error on log axes.
- **Tolerance:** Analytic derivative 1e-12; difference estimates match NumPy within 1e-12 for polynomials, and within the cross-browser tolerance for exp and sin.
- **Reference:** f=exp at x=0, h=0.1: forward-difference error = 5.171e-02, with expm1 = 5.171e-02. f=exp at x=0, h=1e-08: forward-difference error = 6.077e-09, with expm1 = 5.000e-09. f=exp at x=0, h=1e-15: forward-difference error = 1.102e-01, with expm1 = 6.661e-16.
- **Note for the advanced mode:** For exp at 0, `expm1(h)` avoids the cancellation, and the error then keeps falling with h. The trouble is the subtraction, not the small step.
- **Edge cases:** Corner of the absolute value function, step lost entirely to rounding, flat point.

### PL-04: Gradient descent on surfaces

- **Goal:** Connect learning rate and curvature to smooth descent, oscillation and divergence.
- **Predict:** Sketch the path, then choose whether it converges.
- **Algorithm:** Fixed-step gradient descent with analytic gradients.
- **Controls:** Surface (quadratic, narrow valley, saddle, two minima), start, learning rate 0.001 to 0.1, steps up to 500.
- **Outputs:** Path, gradient, update size, loss by step.
- **Tolerance:** 1e-10 relative against the closed form on the quadratic; gradient check below 1e-6.
- **Reference:** f=(x^2+25y^2)/2 from (5,1), lr=0.07, 20 steps: x=1.171194, y=0.003171; diverges for lr>0.08.
- **Edge cases:** Learning rate at and above 2/L, start exactly on a saddle, start at the minimum, overflow.

### PL-05: Bayes' rule and base rates

- **Goal:** Show that a positive result depends on how common the condition is.
- **Predict:** Estimate the chance of the condition after a positive result.
- **Algorithm:** Bayes' rule on probabilities and on expected counts.
- **Controls:** Prevalence 0 to 1, sensitivity, specificity, population size 1,000 (default) to 10,000. The grid uses fewer than 1,000 people only when every expected count is a whole number; at 1% prevalence, 100 people would mean 0.9 of a person.
- **Outputs:** Grid of people, counts, posterior, posterior against prevalence.
- **Tolerance:** 1e-12 absolute.
- **Reference:** prevalence 1%, sensitivity 90%, specificity 91%: P(D|+)=0.091743. same test in 1000 people: 9 true and 89.1 false positives expected; rounding to 9 and 89 gives 0.091837.
- **Edge cases:** Prevalence 0 or 1; a test that can never be positive, which leaves the posterior undefined; whole-person rounding labelled as rounding.

### PL-06: Sampling and confidence intervals

- **Goal:** Read coverage as a property of the procedure, and see where it falls short.
- **Predict:** How many of 100 intervals will miss the true mean?
- **Algorithm:** Seeded sampling with the shared rules for exponential and normal values; sample mean; t-interval. The t quantile is found by bisection on the t distribution function, which uses the regularized incomplete beta function (continued fraction).
- **Controls:** Distribution (normal, uniform, exponential), n from 2 to 200, confidence level, replications M (100 by default, up to 10,000), seed.
- **Outputs:** Interval stack, running coverage, sampling distribution, standard error.
- **Tolerance:** t quantiles within 1e-6 of SciPy; simulated coverage within 4 standard errors of the difference from the reference, using both values of M. At M = 100 that is about ±0.10, so a short run can show only that coverage is roughly right; the laboratory says this.
- **Reference:** Exponential(1), n=30: SE of mean=0.182574; simulated coverage of nominal 95% t-interval=0.927 (200000 replications, numpy default_rng(0)). Monte Carlo SE of that coverage: 0.000582 at M=200000, 0.0082 at M=1000, 0.0260 at M=100. t quantiles at 0.975: df=1: 12.706204736, df=2: 4.302652730, df=4: 2.776445105, df=29: 2.045229642, df=199: 1.971956544.
- **Edge cases:** n = 1 has no interval; zero variance; a uniform value of exactly 0; skewed data with small n, where coverage is below the stated level.

### PL-07: Broadcasting and array shapes

- **Goal:** Predict result shapes, including broadcasts that run but are wrong.
- **Predict:** Type the output shape, or "error".
- **Algorithm:** NumPy broadcasting rules on up to three dimensions.
- **Controls:** Two shapes, small editable values, operation.
- **Outputs:** Right-aligned shapes, stretched axes, result cells.
- **Tolerance:** Exact shape and exact integer values.
- **Reference:** (3,1)+(1,4) -> (3, 4); (3,)+(4,) -> error; sum of outer sum of [0,1,2] and [0,10,20,30] = 192.
- **Edge cases:** Scalars, size-0 dimensions, incompatible shapes, (n,) with (n,1) silently giving n×n.

### PL-08: Floating point and log-sum-exp

- **Goal:** Recognize overflow and cancellation, and choose a stable form.
- **Predict:** Which of two equal formulas fails first?
- **Algorithm:** Naive and shifted log-sum-exp; naive and stable softmax; repeated addition.
- **Controls:** Inputs in [-1000, 1000], precision (float32 or float64), formula.
- **Outputs:** Results side by side, error, bit pattern, first failing step.
- **Tolerance:** 1e-12 relative against SciPy `logsumexp`.
- **Reference:** log(exp(1000)+exp(1000)): naive=inf, stable=1000.693147; 0.1+0.2-0.3=5.551e-17. log-sum-exp with the infinity guard: [-inf,-inf] -> -inf, [] -> -inf, [inf,0] -> inf.
- **Edge cases:** All inputs −∞ (the plain shifted formula gives NaN because it computes −∞ − (−∞); the guard returns −∞), empty input, any +∞, infinities of both signs, NaN input, subtraction of nearly equal values.

### PL-09: Missing data treatments

- **Goal:** See what each treatment does to the mean, spread and relationships.
- **Predict:** Will the variance rise, fall or stay the same?
- **Algorithm:** Listwise deletion, mean and median imputation, missing indicator.
- **Controls:** Editable table, missingness at random or dependent on value, rate, treatment.
- **Outputs:** Distribution before and after, mean, sample variance, correlation.
- **Tolerance:** 1e-12 against pandas and NumPy.
- **Reference:** [2,4,NA,8,NA,6]: observed mean=5, sample variance=6.666667; after mean imputation variance=4.000000.
- **Edge cases:** All values missing, one value left (no sample variance), missingness that depends on the value itself.

### PL-10: Simpson's paradox

- **Goal:** Check subgroups before drawing a conclusion from a total.
- **Predict:** Which treatment is better overall, and in each group?
- **Algorithm:** Stratified and pooled rates on the published kidney stone counts ([Charig et al., 1986](https://doi.org/10.1136/bmj.292.6524.879)).
- **Controls:** Editable counts, grouping variable, pooled or split view.
- **Outputs:** Rates, group sizes, weighted combination.
- **Tolerance:** Exact fractions; display to four decimals.
- **Reference:** 81/87=0.9310 vs 234/270=0.8667; 192/263=0.7300 vs 55/80=0.6875; pooled 273/350=0.7800 vs 289/350=0.8257.
- **Edge cases:** Empty group, equal group sizes that remove the reversal. The text must say that splitting by a variable is not always the right analysis.

### PL-11: Uninformed search

- **Goal:** Connect the frontier data structure to the order of exploration and to cost.
- **Predict:** Number the next five cells to be expanded.
- **Algorithm:** BFS, DFS and uniform-cost search with neighbour order up, right, down, left. The goal is tested when a cell is removed from the frontier, in all three. Textbook BFS often tests it when a cell is added, which is also correct for equal costs and expands fewer cells; uniform-cost search must test on removal.
- **Controls:** Grid editor, start and goal, edge costs, algorithm.
- **Outputs:** Frontier, expanded order, path, cost, peak frontier size.
- **Tolerance:** Exact path cost and exact expansion order.
- **Reference:** reference grid, BFS: path cost=8, expanded=30. same search with the goal tested when a cell is added: path cost=8, expanded=25.
- **Edge cases:** Goal unreachable, start equals goal, zero-cost edges, repeated states.

### PL-12: A* and heuristics

- **Goal:** Judge when a heuristic saves work and when it breaks optimality.
- **Predict:** Will a doubled heuristic still find the cheapest path?
- **Algorithm:** A* graph search. A state is reopened whenever a cheaper path to it appears, and queue entries made outdated by that are skipped. The goal is tested when it is removed from the queue. Equal f values are taken in the order they were added. The path is rebuilt from parent links. Edge costs must be zero or more.
- **What the learner should separate:** A heuristic is *admissible* if it never overestimates the remaining cost. It is *consistent* if it also never drops by more than the cost of an edge: h(u) ≤ cost(u, v) + h(v). Admissible is enough for an optimal answer here because states can be reopened. Consistent also means that no state is expanded twice. An implementation that closes states for good needs consistency, and can return a wrong answer without it.
- **Controls:** Grid from PL-11, heuristic (zero, Manhattan, Euclidean, scaled), editable node values.
- **Outputs:** g, h and f for each node, expanded count, path cost.
- **Tolerance:** Exact cost, path and expansion count under the stated tie rule. Costs equal Dijkstra's on 1,000 random graphs with consistent and with inconsistent admissible heuristics, and each returned path is checked edge by edge.
- **Reference:** reference grid, A* with Manhattan: path cost=8, expanded=25. reference grid, A* with h=0: path cost=8, expanded=30. S-A=1, A-G=2, S-G=4: h(A)=2 returns cost 3 by S-A-G; inadmissible h(A)=5 returns cost 4 by S-G (optimum 3). S-A=3, S-B=1, B-A=1, A-G=10 with admissible but inconsistent h(B)=5, h=0 elsewhere: returns cost 12 by S-B-A-G.
- **Edge cases:** Inadmissible heuristic; admissible but inconsistent heuristic; unreachable goal (reported, not an error); start equals goal; zero-cost edges; negative edge (rejected); ties. The expansion count depends on the tie rule: preferring larger g on this grid needs 13 expansions instead of 25, with the same cost. The laboratory states its rule next to the count.

### PL-13: Minimax and alpha-beta

- **Goal:** Show that pruning saves work without changing the value.
- **Predict:** Cross out the leaves that will not be visited.
- **Algorithm:** Depth-first minimax with and without alpha-beta.
- **Controls:** Tree up to depth 4, leaf values, child order, pruning.
- **Outputs:** Node values, alpha and beta, visited leaves.
- **Tolerance:** Exact value; identical with pruning on and off for 1,000 random trees.
- **Reference:** MAX over MIN [[4,9,6],[3,7,8],[10,5,1]]: value=4, alpha-beta evaluates 7 of 9 leaves.
- **Edge cases:** Equal values, best and worst move order, single-child nodes.

### PL-14: Constraint satisfaction

- **Goal:** See how early checks remove whole subtrees.
- **Predict:** At which column will the search first back up?
- **Algorithm:** Column-by-column backtracking for N-Queens, rows tried from the top; optional forward checking.
- **Controls:** N from 4 to 8, variable order, forward checking.
- **Outputs:** Board, conflicts, search tree, squares tried, safe placements and backtracks. A square is *tried* when its row is checked, and is a *safe placement* only if no earlier queen attacks it. The two counts are always labelled.
- **Tolerance:** Exact solution count, squares tried and safe placements.
- **Reference:** N=4: 2 solutions; first found after 8 safe placements out of 26 squares tried. N=6: 4 solutions; first found after 31 safe placements out of 171 squares tried. N=8: 92 solutions; first found after 113 safe placements out of 876 squares tried.
- **Edge cases:** N = 2 and N = 3 have no solution, N = 1 is trivial.

### PL-15: Linear regression

- **Goal:** Relate residuals to the fitted line and to the loss surface.
- **Predict:** Place the line, then see the least squares fit.
- **Algorithm:** Least squares by Householder QR with column pivoting (shared rule), and gradient descent on half the mean squared error.
- **Controls:** Draggable points, learning rate, steps, intercept on or off.
- **Outputs:** Line, residual squares, RSS, coefficients, loss path.
- **Tolerance:** Coefficients within 1e-9 of NumPy `lstsq`; gradient descent within 1e-6 after convergence.
- **Reference:** x=1..5, y=[2.1,3.9,6.2,7.8,10.1]: intercept=0.050000, slope=1.990000, RSS=0.107000; largest stable lr for half-MSE=0.169048. Householder QR agrees with lstsq within 1e-12: True; x=[3,3,3,3] has rank 1 of 2, so no unique line.
- **Edge cases:** All x equal (rank 1 of 2, reported as no unique line), fewer points than coefficients, two points, one extreme outlier, learning rate above the stable limit.

### PL-16: Logistic regression

- **Goal:** Separate the probability, the boundary and the decision threshold.
- **Predict:** Where is the boundary, and what happens if the classes separate perfectly?
- **Algorithm:** Newton's method on log loss in score form (shared rule), optional L2 penalty that leaves out the intercept. It starts from zero and stops when no coefficient changes by more than 1e-10, or after 50 steps.
- **Stopping without a penalty:** After each step, check whether every point has a score on the correct side of zero. If so, the classes are completely separated and no finite solution exists. Stop, keep the boundary, and explain. If any score passes 30 in size first, report that the points are probably separated except for ties. Do not rely on the condition number of the Hessian: in the example below it stays below 250 until the matrix underflows to zero.
- **Controls:** 1D and 2D points, labels, penalty, threshold.
- **Outputs:** Probability curve, boundary, log loss, confusion matrix.
- **Tolerance:** Coefficients within 1e-6 of an independent Newton solution in NumPy.
- **Reference:** x=0..5, y=[0,0,1,0,1,1]: MLE intercept=-3.035069, slope=1.214028, boundary x=2.500000, mean log loss=0.412998. separated labels y=[0,0,0,1,1,1]: separation is proved after Newton step 1; without that check the solver fails with a singular matrix at step 40.
- **Edge cases:** Perfect separation; separation with a tie on the boundary (x=[0,1,1,2], y=[0,0,1,1]); the same data with a penalty, which has a finite answer; one class only, rejected before fitting; duplicate points with opposite labels.

### PL-17: Overfitting and complexity

- **Goal:** Read the gap between training and held-out error.
- **Predict:** Draw both error curves against degree.
- **Algorithm:** Polynomial least squares in powers of 2x − 1 on x in [0, 1], solved by Householder QR with column pivoting (shared rule). The ridge penalty adds rows √λ·I for every coefficient except the constant, and uses the same solver.
- **Controls:** Degree 0 to 14, sample size, noise, penalty, seed.
- **Outputs:** Fitted curve, training and test RMSE, curves over degree.
- **Tolerance:** RMSE within 1e-9 of NumPy `lstsq` at every degree from 0 to 14. This is stricter than the first draft (1e-6, and 1e-4 above degree 10). QR meets it because its error grows with the condition number, not with its square; solving XᵀX misses it, with an error near 1e-5 at degree 14.
- **Reference:** sin(2*pi*x)+N(0,0.25), n=15, default_rng(7), degree 1: train RMSE=0.4574, test RMSE=0.5304. sin(2*pi*x)+N(0,0.25), n=15, default_rng(7), degree 3: train RMSE=0.1482, test RMSE=0.2644. sin(2*pi*x)+N(0,0.25), n=15, default_rng(7), degree 12: train RMSE=0.0286, test RMSE=0.5652. condition number of the basis in 2x-1: degree 10: 4.58e+03, degree 12: 4.89e+04, degree 14: 1.10e+06; Householder QR and lstsq RMSE differ by less than 1e-9 at every degree 0-14: True.
- **Edge cases:** Degree n − 1 interpolates the data; a higher degree, or too few distinct x values, has no unique fit without a penalty and is reported; extrapolation outside the data.

### PL-18: Nearest neighbours and scaling

- **Goal:** Show that units can decide the prediction.
- **Predict:** Which neighbour is nearest before and after scaling?
- **Algorithm:** Brute-force k-nearest neighbours; ties go to the smaller index.
- **Controls:** Points, k, metric, scaling method, unit of one feature.
- **Outputs:** Distances, votes, decision regions.
- **Tolerance:** Exact neighbours; distances within 1e-12.
- **Reference:** query (27, 50400): raw nearest = point 2; after dividing by (10, 10000) nearest = point 1.
- **Edge cases:** Tied distances, even k with tied votes, constant feature (zero scale), k larger than n.

### PL-19: Decision tree splits

- **Goal:** Compute why one split is chosen, and see a case where no first split helps.
- **Predict:** Pick the best threshold.
- **Algorithm:** Exhaustive search over midpoints using Gini or entropy; recursive growth.
- **Controls:** 2D points, criterion, depth, minimum leaf size.
- **Outputs:** Impurity by threshold, gain, tree, regions.
- **Tolerance:** Gain within 1e-12; same partition as scikit-learn when there are no ties.
- **Reference:** parent [5,5] gini=0.50; split [4,1]|[1,4] weighted gini=0.32, gain=0.18; balanced XOR: best single-feature gain=0.00.
- **Edge cases:** Balanced XOR gives zero gain on each feature, pure node, identical features with different labels, tied gains.

### PL-20: k-means and initialization

- **Goal:** Show that the result depends on the start and on cluster shape.
- **Predict:** Draw the final groups.
- **Algorithm:** Lloyd iteration with manual, random or k-means++ starts; an empty cluster keeps its last centroid.
- **Controls:** Points, k, start, shape preset, seed.
- **Outputs:** Assignments, centroids, inertia by step.
- **Tolerance:** Exact assignments and inertia within 1e-10 for a fixed start; inertia never rises.
- **Reference:** points (0,0),(0,1),(4,0),(4,1), k=2: start (2,0),(2,1) -> inertia 16; start (0,0),(4,0) -> inertia 1.
- **Edge cases:** Poor local optimum, empty cluster, k larger than the number of distinct points, ring-shaped clusters.

### PL-21: Metrics and thresholds

- **Goal:** Choose a metric that fits the decision, and compare errors across groups.
- **Predict:** Which model is more useful: 91% or 95% accurate?
- **Algorithm:** Confusion matrix, precision, recall, F1, ROC and precision-recall curves, results by group.
- **Controls:** Scores, threshold, class balance, error costs, group view.
- **Outputs:** Confusion matrix, curves, expected cost, error rate per group with counts.
- **Tolerance:** 1e-12 against scikit-learn.
- **Reference:** TP=30,FN=20,FP=70,TN=880: accuracy=0.910, precision=0.300, recall=0.600, F1=0.400; always-negative accuracy=0.950.
- **Edge cases:** No predicted positives (precision undefined, shown as undefined and not as 0), one class only, tied scores, very small groups.

### PL-22: Data leakage

- **Goal:** Find how a correct-looking evaluation can report skill on pure noise.
- **Predict:** What accuracy should a model reach on random labels?
- **Algorithm:** Univariate feature selection and logistic regression, with selection outside or inside 5-fold cross-validation.
- **Fixed settings:** 25 samples in each class. Features are scored with the one-way ANOVA F statistic (`f_classif`); the 20 largest are kept, and ties go to the lower column. Folds are stratified and shuffled, 5 test samples of each class in every fold. Logistic regression minimises ½‖w‖² + C·Σ log loss with C = 1 and no penalty on the intercept, without scaling. The decision threshold is 0.5. The reference solver runs to a gradient size of 1e-8, so that an early stop cannot flip a borderline point.
- **Fixtures:** One complete run (data from the project generator, fold numbers, selected columns, fold accuracy) for seed 0, plus the summary of 20 seeds. The 20-seed summary is precomputed and labelled if the reference phone cannot run it in 10 s.
- **Controls:** Samples, features, selected features, where selection happens, seed.
- **Outputs:** Fold accuracy, selected features by fold, pipeline diagram with the leak marked after the attempt.
- **Tolerance:** On the fixture: the same folds, the same selected columns, and the same accuracy in every fold. For other data: the mean over 20 seeds within 4 standard errors of the difference from the reference. The clean mean of 0.467 is 1.7 standard errors below 0.5, which is ordinary variation; 200 seeds gave 0.494 ± 0.006 (leaky: 0.938 ± 0.003).
- **Reference:** pure noise, n=50, p=2000, top-20 features, 5-fold, 20 seeds: selection outside CV accuracy=0.928; selection inside CV accuracy=0.467 (true value 0.5). standard error over the 20 seeds: outside 0.0101, inside 0.0195.
- **Edge cases:** Scaling before the split, duplicates across folds, time-ordered data. A shift scenario reuses the same view.

### PL-23: Backpropagation graph

- **Goal:** Compute each gradient as a product of local derivatives.
- **Predict:** Give the sign of each gradient.
- **Algorithm:** Reverse-mode automatic differentiation on a scalar graph.
- **Controls:** Input values, expression preset, step forward or back.
- **Outputs:** Node values, local derivatives, accumulated gradients.
- **Tolerance:** 1e-12 against the analytic result; 1e-6 relative against central differences.
- **Reference:** L=(a*b+c)^2 at a=2, b=-3, c=10: L=16, dL/da=-24, dL/db=16, dL/dc=8.
- **Edge cases:** A value used twice (gradients add), ReLU at 0 (convention stated), saturated sigmoid.

### PL-24: Multilayer network trainer

- **Goal:** Explain why non-linearity matters and why training sometimes fails.
- **Predict:** Can this network separate these points?
- **Algorithm:** Fully connected network, tanh or ReLU, log loss in score form (shared rule), full-batch or minibatch gradient descent.
- **Controls:** Dataset, layers (0 to 3), units (1 to 8), activation, learning rate, initialization, seed.
- **Outputs:** Boundary, loss, weights, gradient norm per layer, outcome across seeds.
- **Tolerance:** Gradient check below 1e-6; final loss within 1e-6 on the same browser build; success rate across seeds within 2 of 20 on other browsers.
- **Reference:** 2-3-1 tanh network on XOR, default_rng(1): gradient-check relative error=2.6e-11 (rounding error on the machine of P00; other processors give other digits, and only the tolerance binds). same network, seeds 0-19, 5000 full-batch steps, lr=0.5: 15 of 20 reach log loss < 0.05; seed 0 ends at 0.0011, seed 1 at 0.3472 (half of ln 2 is 0.3466). seed 1 continued to 50000 steps: log loss=0.346633, gradient norm=4.9e-05, so the loss is still creeping down a plateau.
- **Edge cases:** All-zero start keeps hidden units identical, dead ReLU units, the XOR plateau (see the failure case below), divergence.

### PL-25: Convolution and filters

- **Goal:** Compute a filter response and track output size.
- **Predict:** Shade where the output will be largest.
- **Algorithm:** 2D cross-correlation with padding and stride; optional true convolution; max pooling.
- **Controls:** Editable 8×8 image, 3×3 kernel, padding, stride, operation.
- **Outputs:** Sliding window, products, sum, output map, output size.
- **Tolerance:** Exact for integers; 1e-12 against SciPy `correlate2d`.
- **Reference:** 4x4 vertical edge [0,0,1,1], kernel rows [-1,0,1], valid, stride 1: cross-correlation=[[3, 3], [3, 3]]; true convolution=[[-3, -3], [-3, -3]]; output size for n=32,k=5,p=2,s=2 is 16.
- **Edge cases:** Kernel larger than the input, stride that skips the edge, confusion between convolution and cross-correlation.

### PL-26: Optimizer comparison

- **Goal:** Explain how momentum and Adam change an update.
- **Predict:** What happens to each step when gradients grow by 1,000?
- **Algorithm:** SGD, momentum and Adam with bias correction.
- **Controls:** Surface, optimizer, learning rate, momentum and beta values, gradient scale.
- **Outputs:** Paths, update size, running averages, loss.
- **Tolerance:** 1e-12 relative for every update of the four-step Adam example against a NumPy reference. The first step alone is not enough: with bias correction it has size close to the learning rate for any gradient, so it cannot show a wrong beta or a wrong step count.
- **Reference:** Adam first step, lr=0.1, eps=1e-8, gradient=0.001: step=0.0999990; SGD step=0.0001. Adam first step, lr=0.1, eps=1e-8, gradient=1000: step=0.1000000; SGD step=100. Adam from theta=0, lr=0.1, betas 0.9 and 0.999, eps=1e-8, gradients 1, -0.5, 0.25, 2: t=1: m_hat=1.000000000, v_hat=1.000000000, theta=-0.099999999; t=2: m_hat=0.210526316, v_hat=0.624812406, theta=-0.126633703; t=3: m_hat=0.225092251, v_hat=0.437187375, theta=-0.160676617; t=4: m_hat=0.741203838, v_hat=1.329227700, theta=-0.224965808.
- **Edge cases:** Zero gradient, first step bias correction, very small gradients near epsilon, a surface where Adam loses.

### PL-27: Byte-pair tokenization

- **Goal:** Show that tokens are learned pieces, and that languages pay different costs.
- **Predict:** Which pair merges next?
- **Algorithm:** Byte-pair merges by frequency, ties broken lexicographically.
- **Controls:** Small corpus, number of merges, character or UTF-8 byte start, text to encode.
- **Outputs:** Pair counts, merge table, token sequence, token count.
- **Tolerance:** Exact merges and exact round trip from text to tokens to text.
- **Reference:** corpus low*5, lower*2, new*6, wide*3, ties broken lexicographically: merges = l+o (7), lo+w (7), e+w (6), n+ew (6). UTF-8 bytes: 'AI'=2, 'বাংলা'=15 for 5 code points.
- **Edge cases:** Empty text, unseen characters, combining marks and conjuncts in Bangla, emoji, overlapping pairs such as "aaa".

### PL-28: Scaled dot-product attention

- **Goal:** Compute one row of attention by hand and apply a causal mask.
- **Predict:** Which token receives the most weight?
- **Algorithm:** Softmax of QKᵀ/√d, with optional mask.
- **Controls:** Small Q, K and V matrices, scaling on or off, mask. The default preset has three different matrices, so that swapping Q and K or leaving out V gives a visibly wrong answer. The Q = K = V preset cannot show that.
- **Outputs:** Scores, weights, output vectors, row sums.
- **Tolerance:** 1e-10 against NumPy; each row sums to 1 within 1e-12.
- **Reference:** Q=K=V=[[1,0],[0,1],[1,1]], d_k=2: row 3 weights=[0.248255, 0.248255, 0.50349]; causal row 2 weights=[0.330238, 0.669762, 0.0]. asymmetric preset Q=[[1,0],[0,2],[1,1]], K=[[2,0],[0,1],[1,1]], V=[[1,0],[0,1],[2,3]]: row 1 weights=[0.575975, 0.140029, 0.283995], row 1 output=[1.143966, 0.992015]; swapping Q and K would give row 1 weights=[0.445808, 0.108383, 0.445808].
- **Edge cases:** Fully masked row (reported as undefined), very large scores, equal scores. Labelled as a hand-set example, not as weights of a trained model.

### PL-29: Decoding and sampling

- **Goal:** Predict how temperature, top-k and top-p reshape a distribution.
- **Predict:** Does temperature change the order of the tokens?
- **Algorithm:** Temperature softmax, top-k and top-p filtering, renormalization, seeded sampling. Top-p sorts tokens from most to least likely, with ties to the lower index, and keeps the smallest group whose running sum reaches p. The group size is limited to between 1 and the number of tokens, because rounding can leave the running sum just below 1.
- **Controls:** Logits, temperature 0 to 3, k, p, seed.
- **Outputs:** Probabilities before and after, entropy, sampled tokens, observed frequency.
- **Tolerance:** 1e-10 for probabilities; exact samples for a fixed seed on the same browser build.
- **Reference:** logits [2,1,0,-1], T=0.5: p=[0.864955, 0.117059, 0.015842, 0.002144], entropy=0.455429 nats, nucleus size at top_p=0.9: 2. logits [2,1,0,-1], T=1: p=[0.643914, 0.236883, 0.087144, 0.032059], entropy=0.947537 nats, nucleus size at top_p=0.9: 3. logits [2,1,0,-1], T=2: p=[0.455054, 0.276004, 0.167405, 0.101536], entropy=1.245050 nats, nucleus size at top_p=0.9: 4. ten equal tokens, top_p=1: the running sum ends at 0.9999999999999999, so an unclamped search returns 11 tokens; clamped result=10; unsorted input [-1,0,1,2] at top_p=0.9 gives 3.
- **Edge cases:** Temperature 0 (treated as greedy), p = 0 keeps one token, p = 1 keeps all, logits in any order, tied logits, cut-off exactly on a boundary.

### PL-30: Retrieval ranking and evaluation

- **Goal:** Score a ranking, and separate retrieval from support.
- **Predict:** Which passage ranks first?
- **Algorithm:** BM25 with k1 = 1.5, b = 0.75 and the Lucene form of inverse document frequency, ln(1 + (N − df + 0.5)/(df + 0.5)). It is never negative. The classic form leaves out the 1 and gives a negative weight to a term found in more than half of the passages. Text is lowercased and split at spaces in this example; recall@k, MRR and nDCG; human support labels for claims.
- **Controls:** Query, passages, k1, b, k, relevance labels.
- **Outputs:** Term contributions, ranking, metrics, claim and passage table.
- **Tolerance:** 1e-10 against an independent Python implementation.
- **Reference:** BM25 k1=1.5 b=0.75, query 'gradient loss': scores=[1.083398, 0.0, 0.989484]. IDF of 'gradient' (in 2 of 3 passages): Lucene form ln(1+(N-df+0.5)/(df+0.5))=0.470004; classic form without the 1 would be -0.510826. relevance by rank [0,1,0,1,0], 2 relevant in total: recall@3=0.5, MRR=0.5, nDCG@5=0.650921.
- **Edge cases:** Query terms not in any passage, a term in every passage, empty passage, no relevant passage (recall undefined), tied scores.

## Failure case worth keeping

The XOR result for PL-24 came from a real run. Out of 20 starting points, 15 reached a low loss and 5 did not. All five stood at 0.3472 after 5,000 steps, close to half of ln 2 (0.3466). Their predictions were near-perfect for two points and 0.5 for the other two.

**This is a plateau, not a local minimum at finite weights.** Seed 1 was continued to 50,000 steps. The loss was still falling, to 0.346633, while the gradient norm shrank to 4.9e-5. The loss approaches ½ ln 2 only as the weights grow without limit. The laboratory therefore says "stuck on a plateau, far from the best solution", and never "reached a local minimum".

The laboratory uses this as its main example of a failed run.

## Reference script

This is planning evidence, not application code. Extract and run it:

```sh
awk '/^```python title=reference/{f=1;next} /^```/{f=0} f' docs/planning/09-PILOT-LAB-SPECIFICATIONS.md > /tmp/tf_reference.py
python3 /tmp/tf_reference.py
```

```python title=reference
"""Reference values for the 30 pilot laboratories. Planning evidence, not application code."""
import heapq, math, warnings
from collections import deque
import numpy as np
from scipy import stats
warnings.filterwarnings("ignore")
M32 = 0xFFFFFFFF
def out(lab, text): print(f"{lab} | {text}")

# ---- PRNG: splitmix32 seeding + xoshiro128** (32-bit, so Math.imul suffices in JS)
def splitmix32(s):
    def nxt():
        nonlocal s
        s = (s + 0x9E3779B9) & M32
        z = s
        z = ((z ^ (z >> 16)) * 0x21F0AAAD) & M32
        z = ((z ^ (z >> 15)) * 0x735A2D97) & M32
        return z ^ (z >> 15)
    return nxt
def rotl(x, k): return ((x << k) | (x >> (32 - k))) & M32
class Rng:
    def __init__(self, seed):
        n = splitmix32(seed & M32); self.s = [n() for _ in range(4)]
    def u32(self):
        s = self.s; r = (rotl((s[1] * 5) & M32, 7) * 9) & M32; t = (s[1] << 9) & M32
        s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t; s[3] = rotl(s[3], 11)
        return r
    def uniform(self): return self.u32() / 4294967296.0
r = Rng(42); out("RNG", "seed 42 first five u32: " + ", ".join(str(r.u32()) for _ in range(5)))
r = Rng(0); out("RNG", "seed 0 first five u32: " + ", ".join(str(r.u32()) for _ in range(5)))

r = Rng(42); u = [r.uniform() for _ in range(4)]; out("RNG", "seed 42: first three Exponential(1) by -log1p(-u): " + ", ".join(f"{-math.log1p(-q):.9f}" for q in u[:3]))
z1, z2 = (math.sqrt(-2*math.log1p(-u[0]))*f(2*math.pi*u[1]) for f in (math.cos, math.sin)); out("RNG", f"seed 42: first two normals by Box-Muller on (1-u1, u2): {z1:.9f}, {z2:.9f}")

# PL-01..06
a, b = np.array([3., 4.]), np.array([2., 1.])
out("PL-01", f"a=(3,4), b=(2,1): dot={a@b:g}, proj=({(a@b)/(b@b)*b[0]:g}, {(a@b)/(b@b)*b[1]:g}), cos={a@b/np.linalg.norm(a)/np.linalg.norm(b):.6f}")
w, _ = np.linalg.eigh([[2, 1], [1, 2]]); out("PL-02", f"A=[[2,1],[1,2]]: eigenvalues {w[1]:g}, {w[0]:g}; det={np.linalg.det([[2,1],[1,2]]):g}")
for h in (1e-1, 1e-8, 1e-15):
    out("PL-03", f"f=exp at x=0, h={h:g}: forward-difference error = {abs((math.exp(h)-1)/h-1):.3e}, with expm1 = {abs(math.expm1(h)/h-1):.3e}")
x, y = 5., 1.
for _ in range(20): x -= .07*x; y -= .07*25*y
out("PL-04", f"f=(x^2+25y^2)/2 from (5,1), lr=0.07, 20 steps: x={x:.6f}, y={y:.6f}; diverges for lr>0.08")
out("PL-05", f"prevalence 1%, sensitivity 90%, specificity 91%: P(D|+)={.009/(.009+.99*.09):.6f}")
out("PL-05", f"same test in 1000 people: {1000*.01*.9:g} true and {1000*.99*.09:g} false positives expected; rounding to 9 and 89 gives {9/98:.6f}")
g = np.random.default_rng(0); S = g.exponential(1, (200000, 30)); m, sd = S.mean(1), S.std(1, ddof=1); cov = np.mean(abs(m-1) <= stats.t.ppf(.975, 29)*sd/math.sqrt(30)); se = lambda M: math.sqrt(cov*(1-cov)/M)
out("PL-06", f"Exponential(1), n=30: SE of mean={1/math.sqrt(30):.6f}; simulated coverage of nominal 95% t-interval={cov:.3f} (200000 replications, numpy default_rng(0))")
out("PL-06", f"Monte Carlo SE of that coverage: {se(200000):.6f} at M=200000, {se(1000):.4f} at M=1000, {se(100):.4f} at M=100")
out("PL-06", "t quantiles at 0.975: " + ", ".join(f"df={d}: {stats.t.ppf(.975, d):.9f}" for d in (1, 2, 4, 29, 199)))
# PL-07..10
out("PL-07", f"(3,1)+(1,4) -> {(np.zeros((3,1))+np.zeros((1,4))).shape}; (3,)+(4,) -> error; sum of outer sum of [0,1,2] and [0,10,20,30] = {(np.arange(3)[:,None]+10*np.arange(4)).sum()}")
out("PL-08", f"log(exp(1000)+exp(1000)): naive=inf, stable={1000+math.log(2):.6f}; 0.1+0.2-0.3={0.1+0.2-0.3:.3e}")
def lse(x):
    m_ = max(x, default=-math.inf)
    return m_ if math.isinf(m_) else m_+math.log(math.fsum(math.exp(q-m_) for q in x))
out("PL-08", f"log-sum-exp with the infinity guard: [-inf,-inf] -> {lse([-math.inf]*2)}, [] -> {lse([])}, [inf,0] -> {lse([math.inf, 0])}")
v = np.array([2, 4, np.nan, 8, np.nan, 6.]); o = v[~np.isnan(v)]; im = np.where(np.isnan(v), o.mean(), v)
out("PL-09", f"[2,4,NA,8,NA,6]: observed mean={o.mean():g}, sample variance={o.var(ddof=1):.6f}; after mean imputation variance={im.var(ddof=1):.6f}")
out("PL-10", f"81/87={81/87:.4f} vs 234/270={234/270:.4f}; 192/263={192/263:.4f} vs 55/80={55/80:.4f}; pooled 273/350={273/350:.4f} vs 289/350={289/350:.4f}")
# PL-11/12: grid, 4-neighbour, order up,right,down,left
G = [".......", "...#...", ".S.#.G.", "...#...", "......."]
P = {c: (i, j) for i, row in enumerate(G) for j, c in enumerate(row) if c in "SG"}
def nbrs(p):
    for di, dj in ((-1, 0), (0, 1), (1, 0), (0, -1)):
        i, j = p[0]+di, p[1]+dj
        if 0 <= i < 5 and 0 <= j < 7 and G[i][j] != "#": yield (i, j)
def bfs(early=False):
    q, d, n = deque([P["S"]]), {P["S"]: 0}, 0
    while q:
        u = q.popleft(); n += 1
        if u == P["G"]: return d[u], n
        for v in nbrs(u):
            if v not in d:
                d[v] = d[u]+1; q.append(v)
                if early and v == P["G"]: return d[v], n
def astar(succ, start, goal, h):
    """A* graph search. A state is reopened whenever a cheaper path to it appears, so any admissible
    heuristic gives the optimal cost, consistent or not. Returns (cost, path, expansions)."""
    best, parent, n, c = {start: 0}, {start: None}, 0, 0
    pq = [(h(start), 0, 0, start)]                 # f, insertion order (the tie rule), g, state
    while pq:
        _, _, g_, u = heapq.heappop(pq)
        if g_ > best[u]: continue                  # stale: a cheaper path to u was found later
        n += 1
        if u == goal:                              # tested when removed from the queue, not when added
            path = []
            while u is not None: path.append(u); u = parent[u]
            return g_, path[::-1], n
        for v, w in succ(u):
            if w < 0: raise ValueError("A* needs edge costs of zero or more")
            if g_+w < best.get(v, math.inf):
                best[v] = g_+w; parent[v] = u; c += 1
                heapq.heappush(pq, (g_+w+h(v), c, g_+w, v))
    return None, None, n                           # goal cannot be reached
man = lambda p: abs(p[0]-P["G"][0])+abs(p[1]-P["G"][1])
out("PL-11", f"reference grid, BFS: path cost={bfs()[0]}, expanded={bfs()[1]}")
out("PL-11", f"same search with the goal tested when a cell is added: path cost={bfs(True)[0]}, expanded={bfs(True)[1]}")
unit = lambda p: [(v, 1) for v in nbrs(p)]
for nm, h in (("A* with Manhattan", man), ("A* with h=0", lambda p: 0)):
    cost, path, n = astar(unit, P["S"], P["G"], h); out("PL-12", f"reference grid, {nm}: path cost={cost}, expanded={n}")
def on(E, h): cost, path, n = astar(lambda u: E[u].items(), "S", "G", h.get); return f"cost {cost} by {'-'.join(path)}"
E1 = {"S": {"A": 1, "G": 4}, "A": {"G": 2}, "G": {}}
out("PL-12", f"S-A=1, A-G=2, S-G=4: h(A)=2 returns {on(E1, dict(S=3, A=2, G=0))}; inadmissible h(A)=5 returns {on(E1, dict(S=3, A=5, G=0))} (optimum 3)")
E2 = {"S": {"A": 3, "B": 1}, "B": {"A": 1}, "A": {"G": 10}, "G": {}}
out("PL-12", f"S-A=3, S-B=1, B-A=1, A-G=10 with admissible but inconsistent h(B)=5, h=0 elsewhere: returns {on(E2, dict(S=0, A=0, B=5, G=0))}")
leaves = 0
def ab(n, mx, al, be):
    global leaves
    if not isinstance(n, list): leaves += 1; return n
    v = -1e9 if mx else 1e9
    for c in n:
        t = ab(c, not mx, al, be)
        if mx: v = max(v, t); al = max(al, v)
        else: v = min(v, t); be = min(be, v)
        if al >= be: break
    return v
val = ab([[4, 9, 6], [3, 7, 8], [10, 5, 1]], True, -1e9, 1e9); out("PL-13", f"MAX over MIN [[4,9,6],[3,7,8],[10,5,1]]: value={val}, alpha-beta evaluates {leaves} of 9 leaves")
def queens(n):
    tot = first = plc = att = fa = 0; pos = []
    def rec(c):
        nonlocal tot, first, plc, att, fa
        if c == n:
            tot += 1; first = first or plc; fa = fa or att; return
        for r_ in range(n):
            att += 1
            if all(r_ != q and abs(r_-q) != c-k for k, q in enumerate(pos)):
                plc += 1; pos.append(r_); rec(c+1); pos.pop()
    rec(0); return tot, first, fa
for n in (4, 6, 8): out("PL-14", "N=%d: %d solutions; first found after %d safe placements out of %d squares tried" % (n, *queens(n)))
# PL-15..22
def qr_fit(A, b):
    """Least squares by Householder QR with column pivoting. Returns coefficients and numerical rank."""
    A, b = np.array(A, float), np.array(b, float); m, n = A.shape; piv = np.arange(n)
    for k in range(min(m, n)):
        j = k+int(np.argmax((A[k:, k:]**2).sum(0))); A[:, [k, j]] = A[:, [j, k]]; piv[[k, j]] = piv[[j, k]]
        v = A[k:, k].copy(); v[0] += math.copysign(np.linalg.norm(v), v[0])
        if v@v > 0: A[k:, k:] -= np.outer(2*v/(v@v), v@A[k:, k:]); b[k:] -= 2*v*(v@b[k:])/(v@v)
    d = abs(np.diag(A)); rank = int((d > max(m, n)*np.finfo(float).eps*d[0]).sum()); beta = np.full(n, np.nan)
    if rank == n:
        beta[piv] = 0.
        for i in range(n-1, -1, -1): beta[piv[i]] = (b[i]-A[i, i+1:n]@beta[piv[i+1:]])/A[i, i]
    return beta, rank
X = np.c_[np.ones(5), np.arange(1, 6.)]; Y = np.array([2.1, 3.9, 6.2, 7.8, 10.1]); B = np.linalg.solve(X.T@X, X.T@Y); lm = np.linalg.eigvalsh(X.T@X/5)[-1]
out("PL-15", f"x=1..5, y=[2.1,3.9,6.2,7.8,10.1]: intercept={B[0]:.6f}, slope={B[1]:.6f}, RSS={((Y-X@B)**2).sum():.6f}; largest stable lr for half-MSE={2/lm:.6f}")
out("PL-15", f"Householder QR agrees with lstsq within 1e-12: {np.allclose(qr_fit(X, Y)[0], np.linalg.lstsq(X, Y, rcond=None)[0], rtol=0, atol=1e-12)}; x=[3,3,3,3] has rank {qr_fit(np.c_[np.ones(4), np.full(4, 3.)], [1, 2, 3, 4])[1]} of 2, so no unique line")
X = np.c_[np.ones(6), np.arange(6.)]; Y = np.array([0, 0, 1, 0, 1, 1.]); B = np.zeros(2)
for _ in range(50):
    p = 1/(1+np.exp(-X@B)); B += np.linalg.solve(X.T@(X*(p*(1-p))[:, None]), X.T@(Y-p))
p = 1/(1+np.exp(-X@B)); out("PL-16", f"x=0..5, y=[0,0,1,0,1,1]: MLE intercept={B[0]:.6f}, slope={B[1]:.6f}, boundary x={-B[0]/B[1]:.6f}, mean log loss={np.mean(np.logaddexp(0, X@B)-Y*(X@B)):.6f}")
Y = np.array([0, 0, 0, 1, 1, 1.]); B = np.zeros(2); sep = None
for k in range(1, 61):
    p = 1/(1+np.exp(-X@B))
    try: B += np.linalg.solve(X.T@(X*(p*(1-p))[:, None]), X.T@(Y-p))
    except np.linalg.LinAlgError: break
    if sep is None and ((2*Y-1)*(X@B) > 0).all(): sep = k
out("PL-16", f"separated labels y=[0,0,0,1,1,1]: separation is proved after Newton step {sep}; without that check the solver fails with a singular matrix at step {k}")
g = np.random.default_rng(7); xt = np.linspace(0, 1, 15); yt = np.sin(2*np.pi*xt)+g.normal(0, .25, 15); xs = np.linspace(0.01, .99, 200); ys = np.sin(2*np.pi*xs)+g.normal(0, .25, 200)
for d in (1, 3, 12):
    c = np.polynomial.Polynomial.fit(xt, yt, d); out("PL-17", f"sin(2*pi*x)+N(0,0.25), n=15, default_rng(7), degree {d}: train RMSE={np.sqrt(np.mean((c(xt)-yt)**2)):.4f}, test RMSE={np.sqrt(np.mean((c(xs)-ys)**2)):.4f}")
bas = lambda x, d: np.vander(2*x-1, d+1, increasing=True); rms = lambda c, x, y, d: np.sqrt(np.mean((bas(x, d)@c-y)**2)); worst = 0
for d in range(15):
    q_, l_ = qr_fit(bas(xt, d), yt)[0], np.linalg.lstsq(bas(xt, d), yt, rcond=None)[0]
    worst = max([worst]+[abs(rms(q_, x, y, d)-rms(l_, x, y, d)) for x, y in ((xt, yt), (xs, ys))])
out("PL-17", "condition number of the basis in 2x-1: " + ", ".join(f"degree {d}: {np.linalg.cond(bas(xt, d)):.2e}" for d in (10, 12, 14)) + f"; Householder QR and lstsq RMSE differ by less than 1e-9 at every degree 0-14: {worst < 1e-9}")
A = np.array([[25, 50000.], [60, 50500.]]); q = np.array([27, 50400.]); sc = np.array([10, 10000.])
out("PL-18", f"query (27, 50400): raw nearest = point {np.argmin(np.linalg.norm(A-q,axis=1))+1}; after dividing by (10, 10000) nearest = point {np.argmin(np.linalg.norm((A-q)/sc,axis=1))+1}")
gi = lambda *n: 1-sum((k/sum(n))**2 for k in n)
out("PL-19", f"parent [5,5] gini={gi(5,5):.2f}; split [4,1]|[1,4] weighted gini={.5*gi(4,1)+.5*gi(1,4):.2f}, gain={gi(5,5)-.5*gi(4,1)-.5*gi(1,4):.2f}; balanced XOR: best single-feature gain={gi(2,2)-gi(1,1):.2f}")
def km(C):
    Q = np.array([[0, 0], [0, 1], [4, 0], [4, 1.]]); C = np.array(C, float)
    for _ in range(50): l = ((Q[:, None]-C)**2).sum(2).argmin(1); C = np.array([Q[l == k].mean(0) for k in (0, 1)])
    return ((Q-C[l])**2).sum()
out("PL-20", f"points (0,0),(0,1),(4,0),(4,1), k=2: start (2,0),(2,1) -> inertia {km([[2,0],[2,1]]):g}; start (0,0),(4,0) -> inertia {km([[0,0],[4,0]]):g}")
tp, fn, fp, tn = 30, 20, 70, 880; pr, rc = tp/(tp+fp), tp/(tp+fn)
out("PL-21", f"TP=30,FN=20,FP=70,TN=880: accuracy={(tp+tn)/1000:.3f}, precision={pr:.3f}, recall={rc:.3f}, F1={2*pr*rc/(pr+rc):.3f}; always-negative accuracy={950/1000:.3f}")
from sklearn.feature_selection import SelectKBest, f_classif
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import StratifiedKFold, cross_val_score
from sklearn.pipeline import make_pipeline
lk, ok = [], []
for s in range(20):
    g = np.random.default_rng(s); Z = g.normal(size=(50, 2000)); t = np.repeat([0, 1], 25); cv = StratifiedKFold(5, shuffle=True, random_state=s); K = SelectKBest(f_classif, k=20)
    lk.append(cross_val_score(LogisticRegression(), K.fit_transform(Z, t), t, cv=cv).mean()); ok.append(cross_val_score(make_pipeline(SelectKBest(f_classif, k=20), LogisticRegression()), Z, t, cv=cv).mean())
out("PL-22", f"pure noise, n=50, p=2000, top-20 features, 5-fold, 20 seeds: selection outside CV accuracy={np.mean(lk):.3f}; selection inside CV accuracy={np.mean(ok):.3f} (true value 0.5)")
out("PL-22", f"standard error over the 20 seeds: outside {np.std(lk, ddof=1)/20**.5:.4f}, inside {np.std(ok, ddof=1)/20**.5:.4f}")
# PL-23..26
out("PL-23", "L=(a*b+c)^2 at a=2, b=-3, c=10: L=16, dL/da=-24, dL/db=16, dL/dc=8")
X = np.array([[0, 0], [0, 1], [1, 0], [1, 1.]]); Y = np.array([0, 1, 1, 0.])
def net(th, grad=False):
    W, bb, u, c0 = th[:6].reshape(2, 3), th[6:9], th[9:12], th[12]; H = np.tanh(X@W+bb); s = H@u+c0; p = 1/(1+np.exp(-s)); L = np.mean(np.logaddexp(0, s)-Y*s)
    if not grad: return L
    d = (p-Y)/4; D = np.outer(d, u)*(1-H**2); return L, np.r_[(X.T@D).ravel(), D.sum(0), H.T@d, d.sum()]
th = np.random.default_rng(1).normal(size=13); gr = net(th, True)[1]; e = np.eye(13)*1e-5; num = np.array([(net(th+k)-net(th-k))/2e-5 for k in e])
out("PL-24", f"2-3-1 tanh network on XOR, default_rng(1): gradient-check relative error={np.linalg.norm(gr-num)/(np.linalg.norm(gr)+np.linalg.norm(num)):.1e}")
fin = []
for s_ in range(20):
    th = np.random.default_rng(s_).normal(size=13)
    for _ in range(5000): th = th-.5*net(th, True)[1]
    fin.append(net(th))
out("PL-24", f"same network, seeds 0-19, 5000 full-batch steps, lr=0.5: {sum(f<.05 for f in fin)} of 20 reach log loss < 0.05; seed 0 ends at {fin[0]:.4f}, seed 1 at {fin[1]:.4f} (half of ln 2 is {math.log(2)/2:.4f})")
th = np.random.default_rng(1).normal(size=13)
for _ in range(50000): th = th-.5*net(th, True)[1]
L, gr = net(th, True); out("PL-24", f"seed 1 continued to 50000 steps: log loss={L:.6f}, gradient norm={np.linalg.norm(gr):.1e}, so the loss is still creeping down a plateau")
I = np.array([[0, 0, 1, 1.]]*4); K = np.array([[-1, 0, 1]]*3); C = np.array([[(I[i:i+3, j:j+3]*K).sum() for j in range(2)] for i in range(2)])
out("PL-25", f"4x4 vertical edge [0,0,1,1], kernel rows [-1,0,1], valid, stride 1: cross-correlation={C.astype(int).tolist()}; true convolution={(-C).astype(int).tolist()}; output size for n=32,k=5,p=2,s=2 is {(32+4-5)//2+1}")
for gg in (1e-3, 1e3): out("PL-26", f"Adam first step, lr=0.1, eps=1e-8, gradient={gg:g}: step={.1*gg/(abs(gg)+1e-8):.7f}; SGD step={.1*gg:g}")
m_ = v_ = th = 0; tr = []
for t, q in enumerate((1, -.5, .25, 2), 1):
    m_ = .9*m_+.1*q; v_ = .999*v_+.001*q*q; mh, vh = m_/(1-.9**t), v_/(1-.999**t); th -= .1*mh/(math.sqrt(vh)+1e-8); tr.append(f"t={t}: m_hat={mh:.9f}, v_hat={vh:.9f}, theta={th:.9f}")
out("PL-26", "Adam from theta=0, lr=0.1, betas 0.9 and 0.999, eps=1e-8, gradients 1, -0.5, 0.25, 2: " + "; ".join(tr))
# PL-27..30
words = {("l","o","w"): 5, ("l","o","w","e","r"): 2, ("n","e","w"): 6, ("w","i","d","e"): 3}; ms = []
for _ in range(4):
    cnt = {}
    for w_, n in words.items():
        for k in zip(w_, w_[1:]): cnt[k] = cnt.get(k, 0)+n
    bp = min(cnt, key=lambda k: (-cnt[k], k)); ms.append(f"{bp[0]}+{bp[1]} ({cnt[bp]})"); nw = {}
    for w_, n in words.items():
        o, i = [], 0
        while i < len(w_):
            if w_[i:i+2] == bp: o.append(w_[i]+w_[i+1]); i += 2
            else: o.append(w_[i]); i += 1
        nw[tuple(o)] = n
    words = nw
out("PL-27", "corpus low*5, lower*2, new*6, wide*3, ties broken lexicographically: merges = " + ", ".join(ms)); out("PL-27", f"UTF-8 bytes: 'AI'={len('AI'.encode())}, 'বাংলা'={len('বাংলা'.encode())} for {len('বাংলা')} code points")
Q = np.array([[1, 0], [0, 1], [1, 1.]]); S = Q@Q.T/math.sqrt(2); sm = lambda z: np.exp(z-z.max(-1, keepdims=True))/np.exp(z-z.max(-1, keepdims=True)).sum(-1, keepdims=True)
out("PL-28", f"Q=K=V=[[1,0],[0,1],[1,1]], d_k=2: row 3 weights={np.round(sm(S)[2],6).tolist()}; causal row 2 weights={np.round(sm(np.where(np.tril(np.ones((3,3)))>0,S,-np.inf))[1],6).tolist()}")
Q, K, V = np.array([[1, 0], [0, 2], [1, 1.]]), np.array([[2, 0], [0, 1], [1, 1.]]), np.array([[1, 0], [0, 1], [2, 3.]]); W = sm(Q@K.T/math.sqrt(2))
out("PL-28", f"asymmetric preset Q=[[1,0],[0,2],[1,1]], K=[[2,0],[0,1],[1,1]], V=[[1,0],[0,1],[2,3]]: row 1 weights={np.round(W[0],6).tolist()}, row 1 output={np.round((W@V)[0],6).tolist()}; swapping Q and K would give row 1 weights={np.round(sm(K@Q.T/math.sqrt(2))[0],6).tolist()}")
def nucleus(p, top): return int(np.clip(np.searchsorted(np.cumsum(np.sort(p)[::-1]), top)+1, 1, len(p)))
z = np.array([2., 1, 0, -1])
for T in (.5, 1, 2):
    p = sm(z/T); out("PL-29", f"logits [2,1,0,-1], T={T:g}: p={np.round(p,6).tolist()}, entropy={-(p*np.log(p)).sum():.6f} nats, nucleus size at top_p=0.9: {nucleus(p, .9)}")
p = np.full(10, .1); out("PL-29", f"ten equal tokens, top_p=1: the running sum ends at {float(np.cumsum(p)[-1])!r}, so an unclamped search returns {int(np.searchsorted(np.cumsum(p), 1.)+1)} tokens; clamped result={nucleus(p, 1.)}; unsorted input [-1,0,1,2] at top_p=0.9 gives {nucleus(sm(z[::-1]), .9)}")
D = ["gradient descent minimises loss", "attention weights sum to one", "loss curves show gradient noise and loss spikes"]; T_ = [d.split() for d in D]; av = sum(map(len, T_))/3
def bm(q, d):
    s = 0
    for t in q.split():
        df = sum(t in x_ for x_ in T_); f = d.count(t); s += math.log(1+(3-df+.5)/(df+.5))*f*2.5/(f+1.5*(1-.75+.75*len(d)/av))
    return s
out("PL-30", "BM25 k1=1.5 b=0.75, query 'gradient loss': scores=" + str([round(bm("gradient loss", d), 6) for d in T_])); out("PL-30", f"IDF of 'gradient' (in 2 of 3 passages): Lucene form ln(1+(N-df+0.5)/(df+0.5))={math.log(1+1.5/2.5):.6f}; classic form without the 1 would be {math.log(1.5/2.5):.6f}"); dcg = lambda r_: sum(v/math.log2(i+2) for i, v in enumerate(r_))
out("PL-30", f"relevance by rank [0,1,0,1,0], 2 relevant in total: recall@3=0.5, MRR=0.5, nDCG@5={dcg([0,1,0,1,0])/dcg([1,1]):.6f}")
```
