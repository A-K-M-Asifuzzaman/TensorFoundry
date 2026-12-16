import type { HTMLAttributes } from "react";

interface MathMLAttributes extends HTMLAttributes<MathMLElement> {
  display?: "block" | "inline";
  xmlns?: string;
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      math: MathMLAttributes;
      mrow: MathMLAttributes;
      mi: MathMLAttributes;
      mo: MathMLAttributes;
      mn: MathMLAttributes;
      msub: MathMLAttributes;
      msup: MathMLAttributes;
      mfrac: MathMLAttributes;
      mtext: MathMLAttributes;
    }
  }
}
