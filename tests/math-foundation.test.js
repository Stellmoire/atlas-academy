import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {validatePack,blank,grade,validateState} from "../core.js";
import {diagnosticStages,diagnosticSummary} from "../diagnostics.js";
import {mathRecommendations} from "../math-route.js";
import {access,stepFor} from "../mastery.js";
const pack=validatePack(JSON.parse(readFileSync(new URL("../courses.json",import.meta.url))));
const m=pack.courses.find(c=>c.id==="math"),book=JSON.parse(readFileSync(new URL("../textbook.json",import.meta.url)));
function baseline(){const s=blank();for(const b of diagnosticStages(m)){const answers=Object.fromEntries(b.questions.map(q=>[q.id,"-"]));s.attempts.push({id:b.id,course:m.id,lesson:b.id,at:1,seconds:0,...grade(b.questions,answers),guessIds:[]});}return s;}
test("foundation chapters and disjoint stage banks",()=>{assert.equal(m.lessons.length,42);for(const l of m.lessons){assert.ok(book[l.id]);if(!l.id.startsWith("math-f-"))continue;assert.equal(l.questions.length,4);assert.equal(l.control.length,4);assert.equal(l.retention.length,4);assert.equal(new Set([...l.questions,...l.control,...l.retention].map(q=>q.id)).size,12);for(const q of [...l.questions,...l.control,...l.retention])assert.equal(grade([q],{[q.id]:String(q.answer)}).correct,1);}});
test("unknown is neither wrong nor blank; backups retain marks",()=>{const s=baseline();validateState(s,pack.courses);for(const b of diagnosticSummary(s,m)){assert.equal(b.unknown,b.total);assert.equal(b.wrong,0);assert.equal(b.blank,0);assert.equal(b.confidentCorrect,0);assert.ok(b.misses.every(x=>x.reason==="unknown"));}});
test("diagnostic recovery opens study but not premature certification",()=>{const s=baseline();assert.equal(mathRecommendations(s,m).length,6);assert.equal(stepFor(s,m).id,m.lessons[0].id);assert.equal(access(s,m,m.lessons[1],"practice").ok,true);assert.equal(access(s,m,m.lessons[1],"control").ok,false);assert.equal(access(blank(),m,m.lessons[0],"practice").ok,false);});
test("all legacy lesson and diagnostic IDs remain available",()=>{for(const id of ["math-1","math-2","math-3"])assert.ok(m.lessons.find(l=>l.id===id));assert.equal(diagnosticStages(m).length,7);});

test("guess-marked correct practice cannot unlock math control and survives backup",()=>{const s=baseline(),l=m.lessons[0],answers=Object.fromEntries(l.questions.map(q=>[q.id,String(q.answer)]));s.attempts.push({id:"guess-practice",course:m.id,lesson:l.id,at:2,seconds:0,...grade(l.questions,answers),guessIds:[l.questions[0].id]});s.homework[m.id+"/"+l.id]="решение";s.diagnosticFlags[m.id+"/"+l.id]=[l.questions[1].id];validateState(s,pack.courses);assert.equal(access(s,m,l,"control").ok,false);assert.equal(stepFor(s,m).id,l.id);});
