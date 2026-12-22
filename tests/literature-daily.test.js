import test from 'node:test';
import assert from 'node:assert/strict';
import {blankClub,addChapter,starter,saveReading,makeTask,importFocus,validateClub,localDay,dailyReading,saveDailyReading,setDailyTarget} from '../literature.js';
const at=(y,m,d,h=12)=>new Date(y,m-1,d,h).getTime();
const now=at(2026,12,22);
const day=localDay(now);
const fresh=()=>addChapter(blankClub(),starter);
function report(s,start,end,minutes=12){
 const t=makeTask(s.chapters[0]);
 return {format:'focus-lab-result',version:1,taskId:t.id,title:t.title,resultId:'12345678-1234-1234-1234-123456789abc',score:{total:0,correct:0},answers:t.questions.map(q=>({...q,answer:'test'})),startedAt:start,completedAt:end,reading:{totalWords:1000,words:1000,active:minutes*60000,wall:minutes*60000+1000,mode:'Focus'}};
}
test('daily goal independent of academic schedule and old cumulative reading',()=>{
 let s=saveReading(fresh(),starter.id,{read:true,minutes:25},now);
 let d=dailyReading(s,now);
 assert.equal(d.today.minutes,0);assert.equal(d.minimum,10);assert.equal(d.target,20);assert.equal(d.days.length,7);
 s=saveDailyReading(s,day,10,now);d=dailyReading(s,now);
 assert.equal(d.today.minimumMet,true);assert.equal(d.today.targetMet,false);assert.equal(d.today.remainingTarget,10);
 s=setDailyTarget(s,30);assert.equal(dailyReading(s,now).target,30);
 assert.deepEqual(validateClub(JSON.parse(JSON.stringify(s))),s);
});
test('manual totals override focus for that date, not summed; import idempotent',()=>{
 let s=fresh(),r=report(s,at(2026,12,22,10),at(2026,12,22,11));
 s=importFocus(s,starter.id,r,now);
 assert.equal(dailyReading(s,now).today.minutes,12);
 assert.deepEqual(importFocus(s,starter.id,r,now),s);
 s=saveDailyReading(s,day,18,now);assert.equal(dailyReading(s,now).today.minutes,18);
 s=saveDailyReading(s,day,null,now);assert.equal(dailyReading(s,now).today.minutes,12);
});
test('unknown or multi-day report dates do not create daily credit',()=>{
 for(const r of [report(fresh(),undefined,undefined),report(fresh(),at(2026,12,21),at(2026,12,22))]){
  assert.equal(dailyReading(importFocus(fresh(),starter.id,r,now),now).today.minutes,0);
 }
});
test('local calendar days, validation, corrections and future dates',()=>{
 let s=fresh();
 s=saveDailyReading(s,'2026-12-21',9,now);s=saveDailyReading(s,'2026-12-21',15,now);
 const d=dailyReading(s,now);assert.equal(d.days[5].date,'2026-12-21');assert.equal(d.days[5].minutes,15);
 assert.equal(d.minimumDays,1);assert.equal(d.today.minutes,0);
 assert.throws(()=>saveDailyReading(s,'2026-12-23',10,now));assert.throws(()=>saveDailyReading(s,'2026-02-30',10,now));
 assert.throws(()=>setDailyTarget(s,5));assert.throws(()=>saveDailyReading(s,day,1441,now));
 assert.throws(()=>validateClub({...s,dailyLog:[{date:day,minutes:10},{date:day,minutes:20}]}));
});
