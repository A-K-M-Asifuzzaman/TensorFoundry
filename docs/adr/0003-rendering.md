# ADR-0003: Rendering

**Status:** Proposed, 2026-12-15

## Options
| Option | For | Against |
| --- | --- | --- |
| SVG with D3 scales and shapes | Accessible, sharp, easy to test | Slows with thousands of moving marks |
| Canvas 2D | Fast for many marks and heat maps | Needs a separate accessible layer |
| WebGL | Very large scenes | Complexity; no pilot need |
| Chart library | Fast start | Hard to synchronize with steps and draw predictions |

## Decision
SVG by default. Canvas for heat maps and above roughly 2,000 moving marks, with the same table and summary as SVG. React controls the page; D3 supplies calculations, not DOM changes. Mathematics is prerendered to HTML with MathML.

## Consequences
The 2,000 figure is an estimate and P04 measures it. Math output must be tested with real screen readers, because support differs between browser and reader.

## Revisit when
A laboratory needs real 3D or misses the frame budget on Canvas.
