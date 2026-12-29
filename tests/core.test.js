import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {validatePack,validateState,blank,grade,normalizeNumber,best,mastered,due,dailyPlan,mergeCourses,shuffled} from '../core.js';
const pack=JSON.parse(fs.readFileSync(new URL('../courses.json',import.meta.url)));
const courses=validatePack(pack).courses;
test('six subjects, 58 actual lessons, 280 introductory and practice questions',()=>{
 assert.equal(courses.length,6);assert.equal(courses.reduce((a,c)=>a+c.lessons.length,0),58);
 assert.equal(courses.reduce((a,c)=>a+c.diagnostic.length+c.lessons.reduce((s,l)=>s+l.questions.length,0),0),280);
});
test('all keys round trip as correct and blanks never score',()=>{
 for(const c of courses)for(const qs of [c.diagnostic,...c.lessons.map(l=>l.questions)]){
  assert.equal(grade(qs,Object.fromEntries(qs.map(q=>[q.id,q.type==='number'?String(q.answer):q.answer]))).percent,100);
  assert.equal(grade(qs,{}).correct,0);
 }
});
test('decimal comma and signed numbers, reject expressions and empty',()=>{
 assert.equal(normalizeNumber('−0,45'),-.45);assert.equal(normalizeNumber('1e3'),1000);
 for(const x of ['',' ','1+2','0x10','Infinity','4 м'])assert.ok(Number.isNaN(normalizeNumber(x)));
});
test('choice key remains stable under shuffle',()=>{
 for(const c of courses)for(const q of c.diagnostic.filter(q=>q.type==='choice'))assert.deepEqual(shuffled(q).sort((a,b)=>a-b),q.options.map((_,i)=>i));
});
test('invalid course schema and duplicate IDs rejected',()=>{
 const x=structuredClone(pack);x.courses[0].diagnostic[0].answer='36';assert.throws(()=>validatePack(x));
 const y=structuredClone(pack);y.courses.push(y.courses[0]);assert.throws(()=>validatePack(y));
});
test('restore regrades rather than trusting supplied scores',()=>{
 const s=blank(),c=courses[0],l=c.lessons[0],at=Date.now();
 s.attempts.push({id:'trial',course:c.id,lesson:l.id,at,seconds:10,percent:100,details:l.questions.map(q=>({id:q.id,answer:null,correct:true}))});
 validateState(s,courses);assert.equal(s.attempts[0].percent,0);assert.equal(mastered(s,c.id,l.id),false);
 assert.equal(due(s,courses,at).length,1);
});
test('correct scores and mastery survive backup',()=>{
 const s=blank(),c=courses[0],l=c.lessons[0],at=Date.now();
 const g=grade(l.questions,Object.fromEntries(l.questions.map(q=>[q.id,q.type==='number'?String(q.answer):q.answer])));
 s.attempts.push({id:'trial',course:c.id,lesson:l.id,at,seconds:10,...g});
 const r=validateState(JSON.parse(JSON.stringify(s)),courses);assert.equal(best(r,c.id,l.id),100);
 assert.equal(due(r,courses,at+86400000).length,0);assert.equal(due(r,courses,at+3*86400000).length,1);
});
test('schedule includes all disciplines and respects rest day',()=>{
 const s=blank(),ids=new Set();s.scheduleMode="weekly";
 for(let i=0;i<6;i++)for(const p of dailyPlan(s,courses,new Date(2026,11,21+i)))ids.add(p.course.id);
 assert.equal(ids.size,6);assert.deepEqual(dailyPlan(s,courses,new Date(2026,11,27)),[]);
});
test('import preserves existing courses and rejects collisions',()=>{
 assert.equal(mergeCourses(courses,[courses[0]]).length,6);
 assert.throws(()=>mergeCourses(courses,[{...courses[0],title:'changed'}]));
});
test('offline shell includes each required local resource',()=>{
 const sw=fs.readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 for(const p of ['index.html','app.js','core.js','mastery.js','math-route.js','courses.json','style.css','manifest.webmanifest','icon-192.png','icon-512.png']){
  assert.ok(sw.includes('./'+p));assert.ok(fs.statSync(new URL('../'+p,import.meta.url)).size>0);
 }
 const m=JSON.parse(fs.readFileSync(new URL('../manifest.webmanifest',import.meta.url)));assert.equal(m.display,'standalone');assert.equal(m.scope,'./');
});
test('additive course updates preserve old lesson IDs and grades',()=>{
 const c=courses[0],extended=structuredClone(c);
 const l=structuredClone(c.lessons[0]);l.id="math-extension";l.title="Новый урок";l.questions.forEach((q,i)=>q.id="math-ext-"+i);l.control.forEach((q,i)=>q.id="math-ext-c"+i);l.retention.forEach((q,i)=>q.id="math-ext-r"+i);
 extended.lessons=[l];
 const merged=mergeCourses(courses,[extended]);
 assert.equal(merged[0].lessons.length,c.lessons.length+1);assert.deepEqual(merged[0].lessons[0],c.lessons[0]);
 const s=blank();s.imported=[extended];assert.equal(validateState(s,courses).imported.length,1);
 const conflict=structuredClone(c);conflict.lessons[0].questions[0].answer=1;assert.throws(()=>mergeCourses(courses,[conflict]));
});
test('unfinished drafts survive backup and malformed drafts are rejected',()=>{
 const s=blank(),c=courses[0],q=c.diagnostic[0];s.drafts[c.id+"/diagnostic"]={[q.id]:"36"};
 assert.deepEqual(validateState(JSON.parse(JSON.stringify(s)),courses).drafts,s.drafts);
 s.drafts[c.id+"/missing"]={};assert.throws(()=>validateState(s,courses));
});
