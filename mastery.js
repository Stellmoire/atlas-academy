import {findProduction} from "./english-production.js";
import {validCorrections,reviewPayload,sameReview} from "./corrections.js";
import {englishPriority} from "./foundation-route.js";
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
 // Certification is local to the lesson. Non-math study keeps its learning sequence,
 // but previous delayed checks and teacher review no longer block new practice.
 if(stage==="practice"&&!["math","english"].includes(c.id)&&!(c.id==="physics"&&(latest(s,c.id,l.id)||Object.hasOwn(s.drafts||{},c.id+"/"+l.id)||Object.hasOwn(s.homework||{},c.id+"/"+l.id))))for(let j=0;j<i;j++){
  const prev=c.lessons[j],p=evidence(s,c,prev,now);
  if(!p.practiced||!p.written)return {ok:false,reason:"Сначала изучи предыдущую тему: "+prev.title};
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
 const ordered=c.id==="math"?mathPriority(s,c):c.id==="english"?englishPriority(s,c):c.lessons;
 for(const phase of ["retention","control","homework","practice"]){
  const l=ordered.find(l=>{const e=evidence(s,c,l,now);return e.phase===phase&&access(s,c,l,phase==="retention"||phase==="control"?phase:"practice",now).ok});
  if(l)return {id:l.id+(phase==="retention"||phase==="control"?"~"+phase:""),label:l.title+" · "+({practice:"практика",homework:"письменная работа",control:"контрольная",retention:"проверка через сутки"})[phase]};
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
 const next=structuredClone(s);next.teacherReviews??={};next.teacherReviewHistory??={};const seen=new Set();
 for(const r of pack.reviews){
  if(!r||typeof r.course!=="string"||typeof r.lesson!=="string")throw Error("Некорректная запись проверки");
  const c=courses.find(x=>x.id===r.course),l=c?.lessons.find(x=>x.id===r.lesson),key=r.course+"/"+r.lesson;
  const production=c?.id==="english"&&findProduction(r.lesson),response=production?s.englishProduction?.[r.lesson]?.submission?.response:s.homework[key];
  if((!l&&!production)||typeof r.response!=="string"||!r.response.trim()||r.response!==response)throw Error("Проверка не соответствует текущему письменному ответу: "+key);
  if(!["accepted","revise"].includes(r.status)||typeof r.feedback!=="string"||!r.feedback.trim()||r.feedback.length>20000)throw Error("Некорректный отзыв");
  if(seen.has(key)||!validCorrections(r))throw Error("Некорректные структурированные исправления: "+key);seen.add(key);
  const old=next.teacherReviews[key],payload=reviewPayload(r);
  if(sameReview(old,payload))continue;
  if(old){const history=next.teacherReviewHistory[key]??=[];if(history.length>=50)throw Error("Достигнут предел истории проверок: "+key);history.push(old);}
  next.teacherReviews[key]={...payload,at:Date.now()};
 }
 return next;
}
