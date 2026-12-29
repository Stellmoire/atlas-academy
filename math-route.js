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
    "math-f-signed-extra",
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
const focused={
 "math-diag-arithmetic-1":["order"],"math-diag-arithmetic-2":["number-line","absolute","signed","signed-extra"],"math-diag-arithmetic-3":["operations"],"math-diag-arithmetic-4":["divisibility","gcd-lcm"],
 "math-diag-fractions-1":["fraction-meaning","reduce","fraction-add"],"math-diag-fractions-2":["fraction-meaning","reduce","fraction-multiply"],"math-diag-fractions-3":["fraction-meaning","fraction-multiply","fraction-divide"],"math-diag-fractions-4":["fraction-meaning","compare"],
 "math-diag-decimal-1":["decimal-place","decimal-arithmetic"],"math-diag-decimal-2":["percent-meaning","discount"],"math-diag-decimal-3":["percent-meaning","discount","reverse-percent"],"math-diag-decimal-4":["ratio"],
 "math-diag-geometry-1":["geometry-perimeter"],"math-diag-geometry-2":["geometry-area"],"math-diag-geometry-3":["geometry-volume"],"math-diag-geometry-4":["geometry-volume"],
 "math-diag-algebra-1":["variables","like-terms"],"math-diag-algebra-2":["brackets","linear-basics"],"math-diag-algebra-3":["powers"],"math-diag-algebra-4":["powers","roots"],
 "math-diag-functions-1":["function-value"],"math-diag-functions-2":["function-value"],"math-diag-functions-3":["logarithms"],"math-diag-functions-4":["probability"]
};
export function mathRecommendations(s,c){if(c.id!=="math")return [];const ids=new Set(c.lessons.map(l=>l.id));return diagnosticSummary(s,c).filter(b=>b.completed&&b.status!=="strong"&&mathGroups[b.id]).map(b=>{const all=mathGroups[b.id].filter(id=>ids.has(id));const target=new Set(b.misses.flatMap(m=>(focused[m.id]||[]).map(x=>"math-f-"+x)));return {...b,lessonIds:b.status==="review"&&target.size?all.filter(id=>target.has(id)):all};});}
export function mathPriority(s,c){const weak=new Set(mathRecommendations(s,c).flatMap(b=>b.lessonIds));return [...c.lessons.filter(l=>weak.has(l.id)),...c.lessons.filter(l=>!weak.has(l.id))];}
