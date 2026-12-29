import {mathPriority} from "./math-route.js";
import {diagnosticStage,pendingDiagnostic} from "./diagnostics.js";
// Mastery policy. Practice and certification are separate, and old results remain intact.
import {latest} from "./core.js";
export const DAY=86400000;
// A correct answer marked uncertain is not independent mastery evidence.
const perfect=a=>!!a&&a.correct===a.total&&a.total>0&&!(a.guessIds||[]).length;
export function parseStage(id){
 const m=/^([a-z0-9-]+)~(control|retention)$/.exec(id);
 return m?{id:m[1],stage:m[2]}:{id,stage:"practice"};
}
export function questionSet(c,id){
 const diagnostic=diagnosticStage(c,id);if(diagnostic)return diagnostic.questions;
 const p=parseStage(id),l=c.lessons.find(x=>x.id===p.id);
 return p.stage==="practice"?l?.questions:l?.[p.stage];
}
export function evidence(s,c,l,now=Date.now()){
 const key=c.id+"/"+l.id, practice=latest(s,c.id,l.id);
 const control=latest(s,c.id,l.id+"~control"),retention=latest(s,c.id,l.id+"~retention");
 const written=typeof s.homework[key]==="string"&&s.homework[key].trim().length>0;
 const review=s.teacherReviews?.[key], approved=written&&review?.status==="accepted"&&review.response===s.homework[key];
 const hasChecks=Array.isArray(l.control)&&Array.isArray(l.retention);
 const practiced=perfect(practice)&&(!control||perfect(control)||practice.at>control.at);
 const controlled=practiced&&hasChecks&&perfect(control)&&control.at>=practice.at;
 const dueAt=controlled?Math.max(control.at,retention&&!perfect(retention)?retention.at:0)+DAY:null;
 const retained=controlled&&perfect(retention)&&retention.at>=dueAt&&retention.at<=now;
 const revisionRequired=review?.status==="revise";
 const ready=retained&&written&&!revisionRequired;
 let phase="practice";
 if(practiced)phase=!written?"homework":!hasChecks?"unavailable":!controlled?"control":!retained?(now<dueAt?"waiting":"retention"):revisionRequired?"homework":!approved?"teacher":"closed";
 return {practice,control,retention,written,approved,practiced,controlled,retained,ready,closed:ready&&approved,dueAt,phase,hasChecks};
}
export function access(s,c,l,stage="practice",now=Date.now()){
 if(pendingDiagnostic(s,c))return {ok:false,reason:"Сначала пройди все блоки входной диагностики этого предмета."};
 const i=c.lessons.findIndex(x=>x.id===l.id);
 if(i<0)return {ok:false,reason:"Урок не найден."};
 // Mathematics formative study is open after diagnostics. Certification remains ordered.
 if(c.id==="math"&&stage==="practice")return {ok:true};
 for(let j=0;j<i;j++){
  const prev=c.lessons[j];
  if(!evidence(s,c,prev,now).ready)return {ok:false,reason:"Сначала заверши предыдущую тему: "+prev.title};
 }
 const e=evidence(s,c,l,now);
 if(stage==="practice")return {ok:true};
 if(!e.hasChecks)return {ok:false,reason:"Контрольные для этого урока ещё не подготовлены."};
 if(!e.practiced||!e.written)return {ok:false,reason:"Нужны все верные ответы практики и сохранённая письменная работа."};
 if(stage==="control")return {ok:true};
 if(!e.controlled)return {ok:false,reason:"Сначала сдай контрольную."};
 if(now<e.dueAt)return {ok:false,reason:"Повторная проверка откроется через сутки после контрольной."};
 return {ok:true};
}
export function stepFor(s,c,now=Date.now()){
 const pending=pendingDiagnostic(s,c);if(pending)return {id:pending.id,label:"Диагностика · "+pending.title};
 if(c.id==="math"){
  const first=c.lessons.find(l=>!evidence(s,c,l,now).ready);
  if(first){const e=evidence(s,c,first,now);if(e.phase==="control"||e.phase==="retention")return {id:first.id+"~"+e.phase,label:first.title+(e.phase==="control"?" · контрольная":" · проверка через сутки")};}
  const candidate=mathPriority(s,c).find(l=>{const e=evidence(s,c,l,now);return !e.practiced||!e.written||e.phase==="homework"});
  if(candidate)return {id:candidate.id,label:candidate.title+" · "+(evidence(s,c,candidate,now).practiced?"письменная работа":"объяснение и практика")};
  return null;
 }
 for(const l of c.lessons){
  const e=evidence(s,c,l,now);
  if(e.ready)continue;
  if(e.phase==="waiting"||e.phase==="unavailable")return null;
  const id=l.id+(e.phase==="control"?"~control":e.phase==="retention"?"~retention":"");
  return {id,label:l.title+" · "+({practice:"практика",homework:"письменная работа",control:"контрольная",retention:"проверка через сутки"}[e.phase]||"повторение")};
 }
 return null;
}
export function gaps(s,c){
 return c.lessons.flatMap(l=>{
  const e=evidence(s,c,l);
  return [e.practice,e.control,e.retention].filter(Boolean).flatMap(a=>{
   const qs=questionSet(c,a.lesson);
   return a.details.filter(d=>!d.correct||a.guessIds?.includes(d.id)).map(d=>({lesson:l.title,stage:parseStage(a.lesson).stage,prompt:qs?.find(q=>q.id===d.id)?.prompt||d.id,reason:d.answer===null?"blank":d.answer==="-"?"unknown":a.guessIds?.includes(d.id)?"guess":"wrong"}));
  });
 });
}
export function applyTeacherReviews(s,courses,pack){
 if(pack?.format!=="atlas-teacher-review"||pack.version!==1||!Array.isArray(pack.reviews)||!pack.reviews.length||pack.reviews.length>1000)throw Error("Некорректный файл проверки");
 const next=structuredClone(s);next.teacherReviews??={};
 for(const r of pack.reviews){
  if(!r||typeof r.course!=="string"||typeof r.lesson!=="string")throw Error("Некорректная запись проверки");
  const c=courses.find(x=>x.id===r.course),l=c?.lessons.find(x=>x.id===r.lesson),key=r.course+"/"+r.lesson;
  if(!l||typeof r.response!=="string"||!r.response.trim()||r.response!==s.homework[key])throw Error("Проверка не соответствует текущему письменному ответу: "+key);
  if(!["accepted","revise"].includes(r.status)||typeof r.feedback!=="string"||!r.feedback.trim()||r.feedback.length>20000)throw Error("Некорректный отзыв");
  next.teacherReviews[key]={response:r.response,status:r.status,feedback:r.feedback,at:Date.now()};
 }
 return next;
}
