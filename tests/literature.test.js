import test from 'node:test';
import assert from 'node:assert/strict';
import {blankClub,addChapter,saveReading,makeTask,importFocus,applyReview,reviewRequest,validateClub,starter} from '../literature.js';
const fresh=()=>addChapter(blankClub(),starter);
const result=(s)=>({format:'focus-lab-result',version:1,taskId:makeTask(s.chapters[0]).id,title:makeTask(s.chapters[0]).title,resultId:'12345678-1234-1234-1234-123456789abc',score:{total:0,correct:0},answers:makeTask(s.chapters[0]).questions.map(q=>({...q,answer:'Мой ответ'}))});
test('reading is optional and separate from grading',()=>{let s=fresh();s=saveReading(s,starter.id,{read:true,minutes:25,notes:'Заметка'});assert.equal(s.chapters[0].read,true);assert.equal(s.chapters[0].minutes,25);assert.equal(s.chapters[0].review,null);assert.throws(()=>saveReading(s,starter.id,{minutes:-1}));});
test('FOCUS package is an open questionnaire without spoilers',()=>{let p=makeTask(fresh().chapters[0]);assert.equal(p.format,'focus-lab');assert.equal(p.version,1);assert.equal(p.text,'');assert.equal(p.genre,'fiction');assert.equal(p.recallPolicy,'none');assert.equal(p.questions.length,5);assert.ok(p.questions.every(q=>q.type==='open'));});
test('FOCUS import matches exact prompts and rejects conflicting or foreign reports',()=>{let s=fresh(),r=result(s);s=importFocus(s,starter.id,r);assert.equal(s.chapters[0].answers.length,5);assert.deepEqual(importFocus(s,starter.id,r),s);assert.throws(()=>importFocus(s,starter.id,{...r,taskId:'foreign'}));assert.throws(()=>importFocus(s,starter.id,{...r,answers:r.answers.map(a=>({...a,answer:'different'}))}));assert.throws(()=>importFocus(fresh(),starter.id,{...r,answers:[]}));});
test('review binds to exact answers, validates rubric, and survives backup',()=>{let s=fresh();s=importFocus(s,starter.id,result(s));let req=reviewRequest(s,starter.id),review={...req,format:'atlas-literature-review',scores:[3,2,2,2,1],feedback:'Отлично'};s=applyReview(s,review);assert.equal(s.chapters[0].review.total,10);assert.deepEqual(validateClub(JSON.parse(JSON.stringify(s))),s);assert.throws(()=>applyReview(s,{...review,scores:[4,2,2,2,1]}));assert.throws(()=>applyReview(s,{...review,answers:[]}));});
test('reject invalid archives and duplicate chapters',()=>{assert.throws(()=>addChapter(fresh(),starter));assert.throws(()=>validateClub({format:'atlas-literature',version:1,chapters:[{}]}));});
test('separate club is linked and cached without changing study course schema',async()=>{
 const fs=await import('node:fs/promises');
 const read=path=>fs.readFile(new URL('../'+path,import.meta.url),'utf8');
 const [index,app,sw,ui]=await Promise.all(['index.html','app.js','sw.js','literature-ui.js'].map(read));
 assert.match(index,/#literature/);assert.match(app,/if\(page==="literature"\)\{mountLiterature/);
 assert.match(sw,/"\.\/literature\.js"/);assert.match(sw,/"\.\/literature-ui\.js"/);assert.match(sw,/"\.\/literature-catalog\.js"/);assert.match(ui,/atlas-literature-v1/);
});
test('a different chapter cannot reuse a result identity or an old review',()=>{
 let s=fresh();s=addChapter(s,{...starter,id:'another-chapter'});let r=result(s);s=importFocus(s,starter.id,r);
 const t=makeTask(s.chapters[1]);assert.throws(()=>importFocus(s,t.id.replace('atlas-lit-',''),{...r,taskId:t.id,title:t.title}));
 const req=reviewRequest(s,starter.id),review={...req,format:'atlas-literature-review',scores:[0,0,0,0,0],feedback:'Нужен разбор'};s=applyReview(s,review);
 assert.equal(s.chapters[0].review.total,0);assert.throws(()=>applyReview(s,{...review,feedback:'Другой отзыв'}));
});
test('a chapter can be logged without a questionnaire; questions are added later',async()=>{
 const {importChapterPack}=await import('../literature.js');
 const draft={...starter,id:'custom-reading',questions:[]};
 let s=saveReading(addChapter(blankClub(),draft),draft.id,{read:true,minutes:12,notes:'Прочитано'});
 assert.throws(()=>makeTask(s.chapters[0]));
 s=importChapterPack(s,{format:'atlas-literature-chapters',version:1,chapters:[{...draft,questions:['Что запомнилось?']}]});
 assert.equal(s.chapters[0].notes,'Прочитано');assert.equal(makeTask(s.chapters[0]).questions.length,1);
 assert.throws(()=>importChapterPack(s,{format:'atlas-literature-chapters',version:1,chapters:[{...draft,questions:['Другие вопросы']}] }));
});
test('catalog covers all six chapters and conclusion with unique question packs',async()=>{
 const {catalog}=await import('../literature-catalog.js');
 const p=catalog.filter(c=>c.book==='Пиковая дама');
 assert.equal(p.length,7);assert.equal(new Set(catalog.map(c=>c.id)).size,catalog.length);
 assert.ok(catalog.every(c=>makeTask(c).questions.length>=4));assert.equal(catalog.filter(c=>c.chapter==='Всё произведение').length,9);
});
test('optional FOCUS reading text imports measured time separately without doubling manual time',()=>{
 let s=fresh();s=saveReading(s,starter.id,{minutes:10});const p=makeTask(s.chapters[0],{text:'Текст главы.',mode:'Focus',wpm:275});
 assert.equal(p.text,'Текст главы.');assert.equal(p.reading.wpm,275);assert.equal(p.reading.mode,'Focus');
 let r={...result(s),reading:{totalWords:2,words:2,active:120000,wall:140000,mode:'Focus'}};
 s=importFocus(s,starter.id,r);assert.equal(s.chapters[0].focusReading.active,120000);assert.equal(s.chapters[0].minutes,10);
 assert.deepEqual(importFocus(s,starter.id,r),s);assert.throws(()=>importFocus(s,starter.id,{...r,reading:{...r.reading,active:1000}}));
 assert.deepEqual(validateClub(JSON.parse(JSON.stringify(s))),s);
});
test('optional recall unlocks after one day and never gates reading',async()=>{
 const {saveRecall}=await import('../literature.js');let s=fresh(),t=1700000000000;
 s=saveReading(s,starter.id,{read:true},t);assert.equal(s.chapters[0].readAt,t);
 assert.throws(()=>saveRecall(s,starter.id,'Помню',t+1000));
 s=saveRecall(s,starter.id,'Помню',t+86400000);
 assert.equal(s.chapters[0].recall.answer,'Помню');assert.equal(s.chapters[0].review,null);
 assert.deepEqual(validateClub(JSON.parse(JSON.stringify(s))),s);
});
