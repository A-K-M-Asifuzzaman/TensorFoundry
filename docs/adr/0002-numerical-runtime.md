# ADR-0002: Numerical runtime

**Status:** Accepted, 2026-12-15, by the repository owner. Proposed 2026-12-15. Approval: [P00 acceptance record](../phases/P00-ACCEPTANCE.md#owner-approval).

## Context
Laboratories must show each step, run in float64, match references and respond quickly on a phone. Pilot problems are small: at most thousands of points and tens of parameters.

## Options
| Option | For | Against |
| --- | --- | --- |
| Own TypeScript kernels | Every step is visible; small download; float64 | We must prove correctness ourselves |
| TensorFlow.js | Mature layers and GPU support | Hides steps; mostly float32; last release found is [4.22.0 from 2024-10-21](https://github.com/tensorflow/tfjs/releases) |
| ONNX Runtime Web | [Maintained](https://github.com/microsoft/onnxruntime/releases); runs pretrained models on WebAssembly or WebGPU | Suited to inference, not to inspecting an algorithm |
| Pyodide for everything | NumPy and scikit-learn directly | 6.8 MB core before packages; slow start; reports 3 to 5 times slower than native |
| Server computation | Any library | Latency, cost, no offline use |

## Decision
Write kernels in TypeScript with `Float64Array`, in Web Workers. Use Python references to generate golden fixtures. Add ONNX Runtime Web only when a laboratory needs a pretrained model. Do not use TensorFlow.js.

## Consequences
Correctness is our main engineering burden, so each kernel needs a reference check before it has an interface.

## Revisit when
A selected laboratory misses its time budget on the reference phone after profiling. The next step is then WebAssembly for that kernel only.
