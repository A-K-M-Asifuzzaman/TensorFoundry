import type { DetailedHTMLProps, HTMLAttributes } from "react";

interface MathMLAttributes extends HTMLAttributes<MathMLElement> {
  display?: "block" | "inline";
  xmlns?: string;
  width?: string;
}

type MathMLProps = DetailedHTMLProps<MathMLAttributes, MathMLElement>;

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      math: MathMLProps;
      mrow: MathMLProps;
      mi: MathMLProps;
      mo: MathMLProps;
      mn: MathMLProps;
      msub: MathMLProps;
      msup: MathMLProps;
      mfrac: MathMLProps;
      mtext: MathMLProps;
      munderover: MathMLProps;
      mover: MathMLProps;
      mtable: MathMLProps;
      mtr: MathMLProps;
      mtd: MathMLProps;
      mspace: MathMLProps;
    }
  }
}
