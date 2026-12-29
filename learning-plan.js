import {foundationGroups,englishPriority} from "./foundation-route.js";
import {pendingDiagnostic,isDiagnostic,diagnosticStages} from "./diagnostics.js";
import {evidence,access,parseStage} from "./mastery.js";
import {mathGroups,mathPriority} from "./math-route.js";
import {dailyPlan} from "./core.js";
const names={"diag-arithmetic":"Арифметика","diag-fractions":"Обыкновенные дроби","diag-decimal":"Десятичные числа и проценты","diag-algebra":"Алгебра, степени и корни","diag-geometry":"Геометрия","diag-functions":"Функции, логарифмы и вероятность"};
export function curriculumGroups(c){
 if(foundationGroups[c.id]){const groups=foundationGroups[c.id].map(g=>({id:g.id,title:g.title,lessons:c.lessons.filter(l=>g.ids.includes(l.id))})).filter(g=>g.lessons.length);const ids=new Set(groups.flatMap(g=>g.lessons.map(l=>l.id))),extra=c.lessons.filter(l=>!ids.has(l.id));if(extra.length)groups.push({id:"extra",title:"Дополнительные уроки",lessons:extra});return groups;}
 if(c.id!=="math")return [{id:"course",title:"Доступные уроки",lessons:c.lessons}];
 const seen=new Set(),out=Object.entries(mathGroups).map(([id,ids])=>({id,title:names[id],lessons:c.lessons.filter(l=>ids.includes(l.id)&&!seen.has(l.id)&&(seen.add(l.id),true))})).filter(g=>g.lessons.length);
 const rest=c.lessons.filter(l=>!seen.has(l.id));if(rest.length)out.push({id:"extra",title:"Дополнительные уроки",lessons:rest});return out;
}
export function lessonAction(s,c,l,now=Date.now()){
 const e=evidence(s,c,l,now),stage=e.phase==="control"||e.phase==="retention"?e.phase:"practice",gate=access(s,c,l,stage,now),study=access(s,c,l,"practice",now);
 if(!study.ok)return {kind:"locked",label:"Пока закрыто",reason:study.reason};
 if(e.ready)return {kind:"theory",label:"Повторить теорию",id:l.id};
 if(e.phase==="waiting")return {kind:"theory",label:"Повторить теорию",id:l.id,dueAt:e.dueAt};
 if(e.phase==="unavailable")return {kind:"theory",label:"Повторить теорию",id:l.id,reason:"Контрольные ещё не готовы"};
 if(e.phase==="homework"){if(e.retained&&e.written&&!needsRevision(s,c,l))return {kind:"theory",label:"Повторить теорию",id:l.id,reason:"Исправленная работа ожидает проверки"};return {kind:"written",label:"Письменная работа",id:l.id};}
 if(gate.ok)return {kind:"study",label:stage==="control"?"Сдать контрольную":stage==="retention"?"Пройти проверку":e.practice?"Разобрать и повторить":"Начать урок",id:l.id+(stage==="practice"?"":"~"+stage)};
 return {kind:"theory",label:"Повторить теорию",id:l.id,reason:gate.reason};
}
export function courseProgress(s,c,now=Date.now()){
 const es=c.lessons.map(l=>evidence(s,c,l,now));
 return {total:es.length,practiced:es.filter(e=>e.practiced).length,controlled:es.filter(e=>e.controlled).length,retained:es.filter(e=>e.retained).length,closed:es.filter(e=>e.closed).length,written:es.filter(e=>e.written).length,reviewPending:es.filter(e=>e.written&&!e.approved).length,waiting:es.filter(e=>e.phase==="waiting").length};
}
export function localDay(date){return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-")}
export const needsRevision=(s,c,l)=>{const key=c.id+"/"+l.id,r=s.teacherReviews?.[key];return r?.status==="revise"&&r.response===s.homework[key]&&!!r.response.trim()};
export const reviewStatus=(s,c,l)=>{const key=c.id+"/"+l.id,r=s.teacherReviews?.[key];return needsRevision(s,c,l)?"Нужно исправление":r?.response!==s.homework[key]&&r?"Исправлено / ожидает повторной проверки":"Ожидает преподавателя"};
const good=a=>a.total>0&&a.correct===a.total&&!(a.guessIds||[]).length;
function candidates(s,c,now){
 const diag=pendingDiagnostic(s,c);if(diag)return diagnosticStages(c).filter(b=>!s.attempts.some(a=>a.course===c.id&&a.lesson===b.id)).map(b=>({id:b.id,stage:"diagnostic",minutes:10}));
 const priority=c.id==="math"?mathPriority(s,c):c.id==="english"?englishPriority(s,c):c.lessons;const first=c.lessons.find(l=>!evidence(s,c,l,now).practiced);const ordered=c.id!=="english"&&first&&!c.lessons.some(l=>evidence(s,c,l,now).practiced)?[first,...priority.filter(l=>l.id!==first.id)]:priority;
 const revisions=ordered.filter(l=>needsRevision(s,c,l)&&evidence(s,c,l,now).practiced);
 const rows=[];
 for(const phase of ["retention","revision","control","homework","practice"]){
  if(phase==="revision"){for(const l of revisions)rows.push({id:l.id,stage:"revision",minutes:10});continue;}
  if(revisions.length&&(phase==="practice"||phase==="homework"))continue;
  for(const l of ordered){
   const e=evidence(s,c,l,now);if(e.phase!==phase)continue;
   const a=lessonAction(s,c,l,now);if(!["study","written"].includes(a.kind))continue;
   const stage=phase==="retention"?"retention":phase==="control"?"control":"practice";
   rows.push({id:l.id,stage,minutes:stage==="practice"?l.minutes:10});
  }
 }
 return rows;
}
function status(s,c,slot,now){
 if(slot.stage==="diagnostic"){
  const b=diagnosticStages(c).find(b=>b.id===slot.id);
  if(!b)return null;
  const done=s.attempts.some(a=>a.course===c.id&&a.lesson===b.id);
  return {...slot,title:b.title,kind:"study",label:"Продолжить диагностику",done,blocked:!done&&pendingDiagnostic(s,c)?.id!==b.id};
 }
 const l=c.lessons.find(l=>l.id===slot.id);if(!l)return null;
 const e=evidence(s,c,l,now),a=lessonAction(s,c,l,now);
 if(slot.stage==="revision")return {...slot,lessonId:l.id,title:l.title,kind:"written",label:"Исправить письменную работу",done:!needsRevision(s,c,l)&&e.written,blocked:!e.practiced||!!pendingDiagnostic(s,c)};
 const done=slot.stage==="practice"?e.practiced&&e.written:slot.stage==="control"?e.controlled:e.retained;
 const stageOK=!pendingDiagnostic(s,c)&&(slot.stage==="practice"?(a.kind==="written"||a.kind==="study"&&!a.id.includes("~")):a.kind==="study"&&a.id===l.id+"~"+slot.stage);
 return {...slot,...a,id:a.id||l.id,lessonId:l.id,title:l.title,done,blocked:!done&&!stageOK};
}
function historical(s,c,date){
 const day=localDay(date),now=date.getTime(),slots=[],seen=new Set();
 for(const a of s.attempts){
  if(a.course!==c.id||a.at>now||localDay(new Date(a.at))!==day)continue;
  const p=parseStage(a.lesson),l=c.lessons.find(l=>l.id===p.id),stage=l?p.stage:"diagnostic";
  if(!l)continue; // Entry diagnostics are a separate baseline, not completed lesson time.
  if(stage!=="diagnostic"&&!good(a))continue;
  const id=l?l.id:a.lesson,key=id+"/"+stage;if(seen.has(key))continue;seen.add(key);
  slots.push({id,stage,minutes:stage==="practice"?l.minutes:10});
 }
 return slots;
}
export function makeDailySession(s,c,minutes=45,date=new Date()){
 const slots=historical(s,c,date),seen=new Set(slots.map(x=>x.id+"/"+x.stage));
 let used=slots.reduce((a,x)=>a+x.minutes,0);
 for(const x of candidates(s,c,date.getTime())){
  if(seen.has(x.id+"/"+x.stage)||used+x.minutes>minutes)continue;
  slots.push(x);seen.add(x.id+"/"+x.stage);used+=x.minutes;
  // Reserve the control up front if it fits. The action only unlocks once its own
  // practice and written work are complete; no slots are appended after saving.
  const l=c.lessons.find(l=>l.id===x.id);
  if(x.stage==="practice"&&l?.control?.length&&l.retention?.length&&!seen.has(x.id+"/control")&&used+10<=minutes){
   slots.push({id:x.id,stage:"control",minutes:10});seen.add(x.id+"/control");used+=10;
  }
 }
 return {day:localDay(date),minutes,slots};
}
export function courseSession(s,c,minutes=45,now=Date.now(),record=null){
 const date=new Date(now),r=record?.day===localDay(date)?record:makeDailySession(s,c,minutes,date);
 const rows=r.slots.map(x=>status(s,c,x,now)).filter(Boolean);
 const items=rows.filter(x=>!x.done&&!x.blocked),completed=rows.filter(x=>x.done).length;
 const upcoming=c.lessons.map(l=>({l,e:evidence(s,c,l,now)})).filter(x=>x.e.phase==="waiting").sort((a,b)=>a.e.dueAt-b.e.dueAt).map(({l,e})=>({id:l.id,title:l.title,dueAt:e.dueAt}));
 const all=c.lessons.every(l=>evidence(s,c,l,now).ready);
 return {kind:items.length?"study":rows.length&&completed===rows.length?"day-done":all?"complete":"waiting",items,rows,completed,minutes:r.minutes,upcoming};
}
// An explicit voluntary action is separate from the frozen daily plan.
export function optionalCourseAction(s,c,now=Date.now()){
 return candidates(s,c,now).map(slot=>status(s,c,slot,now)).find(row=>row&&!row.done&&!row.blocked)||null;
}
export function sessionForDate(s,c,courses,date=new Date()){
 const planned=dailyPlan(s,courses,date).find(x=>x.course.id===c.id);
 return {...courseSession(s,c,planned?.minutes||45,date.getTime(),s.dailySessions?.[c.id]),scheduled:!!planned};
}
// Only the current day per course is stored; the attempt history is the durable evidence.
export function ensureDailySession(s,c,courses,date=new Date()){
 if(s.dailySessions?.[c.id]?.day===localDay(date))return false;
 const planned=dailyPlan(s,courses,date).find(x=>x.course.id===c.id);
 s.dailySessions??={};s.dailySessions[c.id]=makeDailySession(s,c,planned?.minutes||45,date);return true;
}

// After a failed attempt prioritize the actual failed lesson, not an unrelated plan item.
export function afterCheckAction(s,c,lid,attempt,now=Date.now()){
 if(isDiagnostic(c,lid))return null;
 const p=parseStage(lid),l=c.lessons.find(x=>x.id===p.id);if(!l)return null;
 const success=attempt.total>0&&attempt.correct===attempt.total&&!(attempt.guessIds||[]).length;
 if(!success&&(p.stage==="practice"||p.stage==="control")&&access(s,c,l,"practice",now).ok)return {kind:"study",id:l.id,title:l.title,label:"Разобрать и повторить"};
 if(success&&p.stage==="practice"&&evidence(s,c,l,now).practiced&&!evidence(s,c,l,now).written)return {kind:"written",id:l.id,title:l.title,label:"Перейти к письменной работе"};
 return null;
}
