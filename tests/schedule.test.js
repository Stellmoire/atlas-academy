import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {shiftDay,shiftPlan,validateShift} from "../schedule.js";
import {blank,validatePack,validateState,dailyPlan} from "../core.js";
const courses=validatePack(JSON.parse(fs.readFileSync(new URL("../courses.json",import.meta.url)))).courses;
const book=JSON.parse(fs.readFileSync(new URL("../textbook.json",import.meta.url)));
test("first full chapter in each subject with matching practice hints",()=>{
 assert.equal(Object.keys(book).length,47);
 for(const c of courses){const l=c.id==="math"?c.lessons.find(x=>x.id==="math-1"):c.lessons[0],t=book[l.id];assert.ok(t.goal.length>20);assert.ok(t.sections.length>=4);assert.equal(t.examples.length,4);assert.equal(t.hints.length,l.questions.length);assert.ok(t.mistakes.length>=3);}
});
test("2/2 schedule repeats correctly including dates before anchor and month boundaries",()=>{
 const s=blank();s.shiftAnchor="2026-12-30";
 for(let i=-8;i<12;i++){
  const d=new Date(2026,11,30+i),phase=((i%4)+4)%4;
  assert.equal(shiftDay(s.shiftAnchor,d),phase);
  const p=dailyPlan(s,courses,d);
  assert.equal(p.reduce((a,x)=>a+x.minutes,0),phase<2?150:0);
  if(phase===0)assert.deepEqual(p.map(x=>x.course.id),["math","english","python","cs"]);
  if(phase===1)assert.deepEqual(p.map(x=>x.course.id),["physics","english","russian","cs"]);
 }
});
test("all allowed loads preserve daily budget and all six subjects appear",()=>{
 for(let minutes=60;minutes<=300;minutes+=30){
  const s=blank();s.shiftAnchor="2026-12-30";s.shiftMinutes=minutes;
  const ids=new Set();
  for(let i=0;i<2;i++){const p=shiftPlan(s,courses,new Date(2026,11,30+i));assert.equal(p.reduce((a,x)=>a+x.minutes,0),minutes);p.forEach(x=>{assert.ok(x.minutes>0);ids.add(x.course.id)})}
  assert.equal(ids.size,6);
 }
});
test("unconfigured shift makes no compulsory plan; invalid anchor rejected",()=>{
 const s=blank();assert.deepEqual(dailyPlan(s,courses),[]);
 s.shiftAnchor="2026-02-30";assert.throws(()=>validateShift(s));
 s.shiftAnchor="2026-12-30";assert.equal(validateState(JSON.parse(JSON.stringify(s)),courses).shiftAnchor,s.shiftAnchor);
});
test("new offline resources listed",()=>{
 const sw=fs.readFileSync(new URL("../sw.js",import.meta.url),"utf8");
 for(const f of ["schedule.js","textbook.json"])assert.ok(sw.includes("./"+f));
});
