import {diagnosticSummary} from "./diagnostics.js";
// Ordered skill groups. Diagnostics guide practice, not certification.
export const mathGroups={
  "diag-arithmetic": [
    "math-f-place-value",
    "math-f-operations",
    "math-f-order",
    "math-f-number-line",
    "math-f-signed",
    "math-f-absolute",
    "math-f-divisibility",
    "math-f-gcd-lcm"
  ],
  "diag-fractions": [
    "math-f-fraction-meaning",
    "math-f-improper",
    "math-f-mixed",
    "math-f-reduce",
    "math-f-compare",
    "math-f-fraction-add",
    "math-f-fraction-multiply",
    "math-f-fraction-divide",
    "math-f-part-whole",
    "math-1"
  ],
  "diag-decimal": [
    "math-f-decimal-place",
    "math-f-decimal-compare",
    "math-f-decimal-arithmetic",
    "math-f-fraction-decimal",
    "math-f-ratio",
    "math-f-percent-meaning",
    "math-f-discount",
    "math-f-reverse-percent",
    "math-2"
  ],
  "diag-algebra": [
    "math-f-variables",
    "math-f-expressions",
    "math-f-like-terms",
    "math-f-brackets",
    "math-f-linear-basics",
    "math-f-powers",
    "math-f-roots",
    "math-3"
  ],
  "diag-geometry": [
    "math-f-geometry-perimeter",
    "math-f-geometry-area",
    "math-f-geometry-volume",
    "math-f-pythagoras"
  ],
  "diag-functions": [
    "math-f-function-value",
    "math-f-logarithms",
    "math-f-probability"
  ]
};
export function mathRecommendations(s,c){if(c.id!=="math")return [];const ids=new Set(c.lessons.map(l=>l.id));return diagnosticSummary(s,c).filter(b=>b.completed&&b.status!=="strong"&&mathGroups[b.id]).map(b=>({...b,lessonIds:mathGroups[b.id].filter(id=>ids.has(id))}));}
export function mathPriority(s,c){const weak=new Set(mathRecommendations(s,c).flatMap(b=>b.lessonIds));return [...c.lessons.filter(l=>weak.has(l.id)),...c.lessons.filter(l=>!weak.has(l.id))];}
