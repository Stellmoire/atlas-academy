import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {blank,grade,validatePack,validateState,mergeCourses,normalizeNumber} from "../core.js";
import {diagnosticStages,diagnosticSummary,pendingDiagnostic} from "../diagnostics.js";
import {access,questionSet,stepFor} from "../mastery.js";
const pack=JSON.parse(fs.readFileSync(new URL("../courses.json",import.meta.url)));
const courses=validatePack(pack).courses,c=courses[0],l=c.lessons[0];
function attempt(s,c,b,answers,guessIds=[]){
 const a={id:"test-"+s.attempts.length,course:c.id,lesson:b.id,at:Date.now(),seconds:10,...grade(b.questions,answers),guessIds};s.attempts.push(a);return a;
}
const keys=b=>Object.fromEntries(b.questions.map(q=>[q.id,q.type==="number"?String(q.answer):q.answer]));
test("35 diagnostic blocks, 164 questions, stable IDs and exact grading keys",()=>{
 assert.equal(courses.reduce((a,c)=>a+diagnosticStages(c).length,0),35);
 assert.equal(courses.reduce((a,c)=>a+diagnosticStages(c).reduce((sum,b)=>sum+b.questions.length,0),0),164);
 for(const c of courses)for(const b of diagnosticStages(c)){
  assert.equal(grade(questionSet(c,b.id),keys(b)).percent,100);
  assert.equal(grade(b.questions,{}).correct,0);
 }
});
test("all blocks required, even zero scores permit learning after diagnosis",()=>{
 const s=blank();assert.equal(access(s,c,l).ok,false);
 for(const b of diagnosticStages(c)){assert.equal(pendingDiagnostic(s,c).id,b.id);assert.equal(stepFor(s,c).id,b.id);assert.equal(access(s,c,l).ok,false);attempt(s,c,b,{});}
 assert.equal(pendingDiagnostic(s,c),undefined);assert.equal(access(s,c,l).ok,true);
});
test("first attempt preserved, guesses never count as confident correct, blanks separate",()=>{
 const s=blank(),b=c.diagnosticBlocks[0],qs=b.questions;
 attempt(s,c,b,{[qs[0].id]:String(qs[0].answer),[qs[1].id]:"0",[qs[2].id]:String(qs[2].answer)},[qs[0].id]);
 let v=diagnosticSummary(s,c).find(x=>x.id===b.id);
 assert.deepEqual([v.correct,v.wrong,v.blank,v.guessed,v.confidentCorrect,v.status],[2,1,1,1,1,"foundation"]);
 attempt(s,c,b,keys(b));v=diagnosticSummary(s,c).find(x=>x.id===b.id);
 assert.equal(v.correct,2);assert.equal(v.latestCorrect,4);assert.equal(v.attempts,2);
});
test("restore regrades expanded diagnosis and preserves confidence draft",()=>{
 const s=blank(),b=c.diagnosticBlocks[0],q=b.questions[0],key=c.id+"/"+b.id;
 s.drafts[key]={[q.id]:String(q.answer)};s.diagnosticFlags[key]=[q.id];
 const a=attempt(s,c,b,keys(b),[q.id]);a.percent=1;
 const r=validateState(JSON.parse(JSON.stringify(s)),courses);assert.equal(r.attempts[0].percent,100);assert.deepEqual(r.diagnosticFlags[key],[q.id]);
 r.attempts[0].guessIds=["not-a-question"];assert.throws(()=>validateState(r,courses));
});
test("legacy backups and course packs retain added diagnostics without rewriting old keys",()=>{
 const old=structuredClone(c);delete old.diagnosticBlocks;const s=blank();delete s.diagnosticFlags;s.imported=[old];
 attempt(s,old,diagnosticStages(old)[0],keys(diagnosticStages(old)[0]));
 const r=validateState(JSON.parse(JSON.stringify(s)),courses);
 assert.equal(r.attempts[0].correct,8);assert.equal(mergeCourses(courses,r.imported)[0].diagnosticBlocks.length,6);
 assert.ok(pendingDiagnostic(r,c));assert.deepEqual(r.diagnosticFlags,{});
});
test("diagnostic collision rejected",()=>{
 const copy=structuredClone(c);copy.diagnosticBlocks[0].questions[0].answer=999;assert.throws(()=>mergeCourses(courses,[copy]));
 const bad=structuredClone(pack);bad.courses[0].diagnosticBlocks[1].questions[0].id=bad.courses[0].diagnosticBlocks[0].questions[0].id;assert.throws(()=>validatePack(bad));
});
test("numeric fractions accepted, invalid expressions rejected",()=>{
 assert.equal(normalizeNumber("3/10"),0.3);assert.equal(normalizeNumber("−3/2"),-1.5);
 assert.ok(Number.isNaN(normalizeNumber("1/0")));assert.ok(Number.isNaN(normalizeNumber("1+2")));
});
test("offline update includes diagnostic module and fresh cache",()=>{
 const sw=fs.readFileSync(new URL("../sw.js",import.meta.url),"utf8");assert.match(sw,/atlas-alpha06-v10/);assert.match(sw,/diagnostics\.js/);assert.match(sw,/cache:"reload"/);
});

