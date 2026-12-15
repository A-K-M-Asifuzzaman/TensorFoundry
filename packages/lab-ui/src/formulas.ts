import type { Surface } from "@tensorfoundry/kernels";
import { createElement, type ReactNode } from "react";

// MathML needs no script and no font file. React renders it, but its types leave it out of JSX.
const m = (tag: string, ...children: ReactNode[]) => createElement(tag, null, ...children);
const row = (...children: ReactNode[]) => m("mrow", ...children);
const op = (sign: string) => m("mo", sign);
const n = (value: number) => m("mn", value);
const x = m("mi", "x");
const y = m("mi", "y");
const f = m("mi", "f");
const square = (...base: ReactNode[]) => m("msup", row(...base), n(2));
const over = (top: ReactNode, bottom: number) => m("mfrac", top, n(bottom));
/** `alttext` is for tools that do not read MathML. */
const formula = (alttext: string, ...children: ReactNode[]) =>
  createElement("math", { display: "block", alttext }, ...children);

const LOSS: Record<Surface, [string, ReactNode]> = {
  quadratic: ["(x^2 + 25 y^2) / 2", over(row(square(x), op("+"), n(25), square(y)), 2)],
  valley: [
    "((1 - x)^2 + 10 (y - x^2)^2) / 2",
    over(
      row(
        square(op("("), n(1), op("−"), x, op(")")),
        op("+"),
        n(10),
        square(op("("), y, op("−"), square(x), op(")")),
      ),
      2,
    ),
  ],
  saddle: ["(x^2 - y^2) / 2", over(row(square(x), op("−"), square(y)), 2)],
  "two-minima": [
    "(x^2 - 1)^2 / 4 + y^2 / 2",
    row(over(square(op("("), square(x), op("−"), n(1), op(")")), 4), op("+"), over(square(y), 2)),
  ],
};

export function LossFormula({ surface }: { surface: Surface }) {
  const [text, right] = LOSS[surface];
  return formula(`f(x, y) = ${text}`, f, op("("), x, op(","), y, op(")"), op("="), right);
}

export function UpdateFormula() {
  const t = m("mi", "t");
  const p = (...index: ReactNode[]) => m("msub", m("mi", "p"), row(...index));
  return formula(
    "p(t+1) = p(t) - lr * grad f(p(t))",
    p(t, op("+"), n(1)),
    op("="),
    p(t),
    op("−"),
    m("mi", "η"),
    op("∇"),
    f,
    op("("),
    p(t),
    op(")"),
  );
}
