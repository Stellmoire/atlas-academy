import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {blank,grade,validatePack,validateState,mergeCourses} from "../core.js";
import {DAY,evidence,access,stepFor,gaps,questionSet,applyTeacherReviews} from "../mastery.js";
const courses=validatePack(JSON.parse(fs.readFileSync(new URL("../courses.json",import.meta.url)))).courses;
const c=courses[0],l=c.lessons[0],t=1000000000,key=c.id+"/"+l.id;
function attempt(s,id,at,pass=true){
 const qs=questionSet(c,id),a=pass?Object.fromEntries(qs.map(q=>[q.id,q.type==="number"?String(q.answer):q.answer])):{};
 s.attempts.push({id:"a"+s.attempts.length,course:c.id,lesson:id,at,seconds:10,...grade(qs,a)});
}
function prepared(){const s=blank();attempt(s,"diagnostic",t);for(const b of c.diagnosticBlocks)attempt(s,b.id,t);attempt(s,l.id,t+1);s.homework[key]="Моё решение";return s}
function completed(){const s=prepared();attempt(s,l.id+"~control",t+2);attempt(s,l.id+"~retention",t+2+DAY);return s}
function feedback(s,status="accepted"){return {format:"atlas-teacher-review",version:1,reviews:[{course:c.id,lesson:l.id,response:s.homework[key],status,feedback:"Проверено"}]}}
test("696 additional control and retention questions, distinct IDs, correct keys",()=>{
 let count=0;for(const c of courses)for(const l of c.lessons){
  const all=[...l.questions,...l.control,...l.retention];assert.equal(new Set(all.map(q=>q.id)).size,all.length);
  for(const qs of [l.control,l.retention]){count+=qs.length;assert.equal(grade(qs,Object.fromEntries(qs.map(q=>[q.id,q.answer]))).percent,100);}
 }assert.equal(count,696);
});
test("diagnostics required; math practice is open; own evidence required for certification",()=>{
 const s=blank();assert.equal(access(s,c,l).ok,false);attempt(s,"diagnostic",t,false);assert.equal(access(s,c,l).ok,false);for(const b of c.diagnosticBlocks)attempt(s,b.id,t,false);
 assert.equal(access(s,c,l).ok,true);assert.equal(access(s,c,c.lessons[1]).ok,true);assert.equal(access(s,c,c.lessons[1],"control").ok,false);
 assert.equal(access(s,c,l,"control").ok,false);
});
test("perfect practice and nonempty homework required",()=>{
 const s=prepared();assert.equal(access(s,c,l,"control",t+1).ok,true);delete s.homework[key];
 assert.equal(access(s,c,l,"control",t+1).ok,false);s.homework[key]="Работа";
 attempt(s,l.id,t+3,false);assert.equal(access(s,c,l,"control",t+3).ok,false);assert.equal(gaps(s,c).length,4);
});
test("control and delayed test are gated by elapsed time",()=>{
 const s=prepared();attempt(s,l.id+"~control",t+2);
 assert.equal(evidence(s,c,l,t+2).phase,"waiting");assert.equal(access(s,c,l,"retention",t+DAY+1).ok,false);
 assert.equal(access(s,c,l,"retention",t+DAY+2).ok,true);
 assert.equal(access(s,c,c.lessons[1],"practice",t+DAY+2).ok,true);assert.equal(access(s,c,c.lessons[1],"control",t+DAY+2).ok,false);
});
test("successful delayed test allows next topic but not final closure",()=>{
 const s=completed(),now=t+DAY+3;assert.equal(evidence(s,c,l,now).ready,true);assert.equal(evidence(s,c,l,now).closed,false);
 assert.equal(access(s,c,c.lessons[1],"practice",now).ok,true);
 const reviewed=applyTeacherReviews(s,courses,feedback(s));
 assert.equal(evidence(reviewed,c,l,now).closed,true);reviewed.homework[key]+=" изменено";assert.equal(evidence(reviewed,c,l,now).closed,false);
});
test("revision blocks closure of its own work until accepted",()=>{
 const s=completed(),now=t+DAY+3;const reviewed=applyTeacherReviews(s,courses,feedback(s,"revise"));
 assert.equal(evidence(reviewed,c,l,now).ready,false);reviewed.homework[key]+=" исправлено";
 assert.equal(evidence(reviewed,c,l,now).ready,false);assert.equal(access(reviewed,c,c.lessons[1],"practice",now).ok,true);assert.equal(access(reviewed,c,c.lessons[1],"control",now).ok,false);
 assert.throws(()=>applyTeacherReviews(reviewed,courses,feedback(s)));
 assert.equal(evidence(applyTeacherReviews(reviewed,courses,feedback(reviewed)),c,l,now).closed,true);
});
test("early retention does not certify; wrong control forces practice",()=>{
 const s=prepared();attempt(s,l.id+"~control",t+2);attempt(s,l.id+"~retention",t+3);
 assert.equal(evidence(s,c,l,t+DAY+3).retained,false);
 attempt(s,l.id+"~control",t+DAY+4,false);
 assert.equal(stepFor(s,c,t+DAY+5).id,l.id);assert.equal(access(s,c,l,"control",t+DAY+5).ok,false);
});
test("stage attempts survive backup and legacy lessons preserve checks",()=>{
 const s=completed(),r=validateState(JSON.parse(JSON.stringify(s)),courses);assert.equal(r.attempts.length,4+c.diagnosticBlocks.length);
 assert.equal(evidence(r,c,l,t+DAY+3).ready,true);
 const legacy=structuredClone(c);for(const l of legacy.lessons){delete l.control;delete l.retention}
 assert.equal(mergeCourses(courses,[legacy])[0].lessons[0].control.length,4);
});
test("failed retention requires another day",()=>{
 const s=prepared();attempt(s,l.id+"~control",t+2);attempt(s,l.id+"~retention",t+2+DAY,false);
 assert.equal(access(s,c,l,"retention",t+DAY+3).ok,false);
 assert.equal(access(s,c,l,"retention",t+2*DAY+2).ok,true);
});
