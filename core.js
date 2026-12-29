import {validChats} from "./english-chat.js";
import {validProduction} from "./english-production.js";
import {emptyComprehension,validateComprehension} from "./english-comprehension.js";
import {validReviewRecord,reviewArchiveValid} from "./corrections.js";
import {validVocabulary} from "./english-vocabulary.js";
import {validStudyTime} from "./study-time.js";
import {diagnosticStage} from "./diagnostics.js";
import {shiftPlan,validateShift,localDate} from "./schedule.js";
export const FORMAT="atlas-courses",VERSION=1,MAX_ATTEMPTS=5000;
const validId=x=>typeof x==="string"&&/^[a-z0-9][a-z0-9-]{0,79}$/.test(x);
const str=(x,n=20000)=>typeof x==="string"&&x.trim().length>0&&x.length<=n;
function require(ok,msg){if(!ok)throw new Error(msg)}
export function validatePack(p){
 require(p?.format===FORMAT&&p.version===VERSION&&Array.isArray(p.courses)&&p.courses.length>0&&p.courses.length<=60,"Неверный формат курса");
 const ids=new Set();
 for(const c of p.courses){
  require(validId(c.id)&&!ids.has(c.id)&&str(c.title,150)&&str(c.track,150),"Некорректный предмет");ids.add(c.id);
  require(Number.isInteger(c.minutes)&&c.minutes>=15&&c.minutes<=1200&&/^#[0-9a-f]{6}$/i.test(c.color),"Некорректные параметры предмета");
  require(Array.isArray(c.roadmap)&&c.roadmap.length<=150&&c.roadmap.every(x=>str(x,200)),"Некорректный учебный план");
  require(Array.isArray(c.lessons)&&c.lessons.length<=150,"Некорректные уроки");
  const lessonIds=new Set(),qIds=new Set();
  const questions=qs=>{
   require(Array.isArray(qs)&&qs.length>0&&qs.length<=100,"Некорректный тест");
   for(const q of qs){
    require(validId(q.id)&&!qIds.has(q.id)&&str(q.prompt,5000)&&str(q.explanation,5000),"Некорректный вопрос");qIds.add(q.id);
    if(q.type==="number")require(typeof q.answer==="number"&&Number.isFinite(q.answer),"Неверный числовой ключ");
    else if(q.type==="choice")require(Array.isArray(q.options)&&q.options.length>=2&&q.options.length<=10&&q.options.every(x=>str(x,1000))&&new Set(q.options).size===q.options.length&&Number.isInteger(q.answer)&&q.answer>=0&&q.answer<q.options.length,"Неверные варианты");
    else throw new Error("Неизвестный тип вопроса");
   }
  };
  questions(c.diagnostic);
  if(c.diagnosticBlocks!==undefined){
   require(Array.isArray(c.diagnosticBlocks)&&c.diagnosticBlocks.length<=40,"Некорректные блоки диагностики");
   for(const b of c.diagnosticBlocks){
    require(b&&validId(b.id)&&b.id.startsWith("diag-")&&!lessonIds.has(b.id)&&str(b.title,200)&&str(b.remedy,500),"Некорректный блок диагностики");lessonIds.add(b.id);questions(b.questions);
   }
  }
  for(const l of c.lessons){
   require(validId(l.id)&&l.id!=="diagnostic"&&!l.id.startsWith("diag-")&&!lessonIds.has(l.id)&&str(l.title,200)&&str(l.theory)&&str(l.example)&&str(l.homework)&&Number.isInteger(l.minutes)&&l.minutes>=5&&l.minutes<=180,"Некорректный урок");lessonIds.add(l.id);questions(l.questions);if(l.control!==undefined||l.retention!==undefined){questions(l.control);questions(l.retention);}
  }
 }
 return p;
}
export function normalizeNumber(value){
 if(typeof value!=="string"&&typeof value!=="number")return NaN;
 const s=String(value).trim().replace(/−/g,"-").replace(",",".");
 const fraction=/^([+-]?\d+)\s*\/\s*([+-]?\d+)$/.exec(s);
 if(fraction){const a=Number(fraction[1]),b=Number(fraction[2]);return Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&b!==0?a/b:NaN;}
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(s))return NaN;
 return Number(s);
}
export function grade(questions,answers){
 const details=questions.map(q=>{const raw=answers[q.id];let correct=false;
  if(q.type==="choice")correct=typeof raw==="number"&&raw===q.answer;
  else {const v=normalizeNumber(raw);correct=Number.isFinite(v)&&Math.abs(v-q.answer)<=1e-8*Math.max(1,Math.abs(q.answer));}
  return {id:q.id,answer:raw??null,correct};
 });
 const correct=details.filter(d=>d.correct).length,total=questions.length;
 return {correct,total,percent:Math.round(100*correct/total),details};
}
export function blank(){return {version:1,attempts:[],drafts:{},notes:{},homework:{},imported:[],weeklyMinutes:840,studyDays:6,teacherReviews:{},diagnosticFlags:{},scheduleMode:"shift",shiftAnchor:"",shiftMinutes:150}}
export function latest(s,cid,lid){return s.attempts.filter(x=>x.course===cid&&x.lesson===lid).at(-1)}
export function best(s,cid,lid){return Math.max(0,...s.attempts.filter(x=>x.course===cid&&x.lesson===lid).map(x=>x.percent))}
export function mastered(s,cid,lid){return best(s,cid,lid)>=80}
export function due(s,courses,now=Date.now()){
 const result=[];
 for(const c of courses)for(const l of c.lessons){
  const a=latest(s,c.id,l.id);if(!a)continue;
  const interval=(a.percent>=80?3:a.percent>=50?1:0)*86400000;
  if(now>=a.at+interval)result.push({c,l,a});
 }
 return result.sort((a,b)=>a.a.at-b.a.at);
}
export function nextLesson(s,c){return c.lessons.find(l=>!mastered(s,c.id,l.id))}
export function dailyPlan(s,courses,date=new Date()){
 const override=s.dayOverrides?.[localDate(date)];
 if(override==="off")return [];
 if(override==="math"){const course=courses.find(c=>c.id==="math");return course?[{course,minutes:60}]:[];}
 if(s.scheduleMode==="shift")return shiftPlan(s,courses,date);
 const day=(date.getDay()+6)%7;
 if(day>=s.studyDays)return [];
 // Balance weekly minutes across a fixed rotating weighted schedule.
 const slots=Array.from({length:s.studyDays},()=>[]);
 const target=courses.reduce((a,c)=>a+c.minutes,0);
 const totalBlocks=Math.max(s.studyDays,Math.round(s.weeklyMinutes/25));
 const weights=courses.map(c=>({c,count:Math.max(1,Math.round(totalBlocks*c.minutes/target))}));
 let cursor=0;
 while(weights.some(x=>x.count>0))for(const x of weights)if(x.count>0){slots[cursor++%s.studyDays].push(x.c.id);x.count--;}
 const counts=new Map();for(const id of slots[day])counts.set(id,(counts.get(id)||0)+1);
 return [...counts].map(([id,count])=>({course:courses.find(c=>c.id===id),minutes:count*25}));
}
export function mergeCourses(base,imported){
 const map=new Map(base.map(c=>[c.id,c]));
 for(const c of imported){
  const old=map.get(c.id);
  if(!old){map.set(c.id,c);continue;}
  const conflict=()=>{throw new Error("Конфликт курса "+c.id+": существующие уроки, диагностику и ключи менять нельзя.")};
  for(const key of ["title","track","minutes","color","diagnostic"])if(JSON.stringify(old[key])!==JSON.stringify(c[key]))conflict();
  const lessons=new Map(old.lessons.map(l=>[l.id,l]));
  for(const l of c.lessons){
   if(lessons.has(l.id)){
    const prev=lessons.get(l.id);
    for(const k of Object.keys(prev))if(k!=="control"&&k!=="retention"&&JSON.stringify(prev[k])!==JSON.stringify(l[k]))conflict();
    for(const k of ["control","retention"])if(prev[k]&&l[k]&&JSON.stringify(prev[k])!==JSON.stringify(l[k]))conflict();
    lessons.set(l.id,{...prev,...l});
   }else lessons.set(l.id,l);
  }
  const blocks=new Map((old.diagnosticBlocks||[]).map(b=>[b.id,b]));
  for(const b of c.diagnosticBlocks||[]){if(blocks.has(b.id)&&JSON.stringify(blocks.get(b.id))!==JSON.stringify(b))conflict();blocks.set(b.id,b)}
  map.set(c.id,{...old,...(blocks.size?{diagnosticBlocks:[...blocks.values()]}:{}),roadmap:[...new Set([...old.roadmap,...c.roadmap])],lessons:[...lessons.values()]});
 }
 const out=[...map.values()];
 validatePack({format:FORMAT,version:VERSION,courses:out});
 return out;
}
export function validateState(s,base){
 require(s?.version===1&&Array.isArray(s.attempts)&&s.attempts.length<=MAX_ATTEMPTS&&Array.isArray(s.imported),"Некорректная копия");
 if(s.imported.length)validatePack({format:FORMAT,version:1,courses:s.imported});
 const courses=mergeCourses(base,s.imported);
 const get=(cid,lid)=>{const c=courses.find(x=>x.id===cid);if(!c||typeof lid!=="string")return undefined;const diagnostic=diagnosticStage(c,lid);if(diagnostic)return diagnostic.questions;const [id,stage,...rest]=lid.split("~");const l=c?.lessons.find(x=>x.id===id);return rest.length?undefined:stage==="control"?l?.control:stage==="retention"?l?.retention:stage===undefined?l?.questions:undefined};
 const ids=new Set();
 for(const a of s.attempts){
  require(typeof a.id==="string"&&!ids.has(a.id)&&Number.isFinite(a.at)&&a.at>0&&Number.isFinite(a.seconds)&&a.seconds>=0,"Некорректная попытка");ids.add(a.id);
  if(a.activeSeconds!==undefined||a.foregroundSeconds!==undefined)require(Number.isSafeInteger(a.activeSeconds)&&Number.isSafeInteger(a.foregroundSeconds)&&a.activeSeconds>=0&&a.activeSeconds<=a.foregroundSeconds&&a.foregroundSeconds<=a.seconds,"Некорректное время попытки");
  const qs=get(a.course,a.lesson);require(qs&&Array.isArray(a.details)&&a.details.length===qs.length,"Попытка не соответствует курсу");
  require(a.details.every((x,i)=>x&&x.id===qs[i].id&&(x.answer===null||(x.answer==="-"||(qs[i].type==="choice"?Number.isInteger(x.answer)&&x.answer>=0&&x.answer<qs[i].options.length:typeof x.answer==="string"&&x.answer.length<=200)))),"Некорректные ответы попытки");
  const answers=Object.fromEntries(a.details.map(x=>[x.id,x.answer]));
  Object.assign(a,grade(qs,answers));
  if(a.guessIds!==undefined)require((["math","physics","english"].includes(a.course)||diagnosticStage(courses.find(c=>c.id===a.course),a.lesson))&&Array.isArray(a.guessIds)&&new Set(a.guessIds).size===a.guessIds.length&&a.guessIds.every(id=>a.details.some(d=>d.id===id&&d.answer!==null)),"Некорректные отметки уверенности");
 }
 for(const k of ["drafts","notes","homework"])require(s[k]&&typeof s[k]==="object"&&!Array.isArray(s[k])&&Object.keys(s[k]).length<=10000,"Некорректные записи");
 for(const k of ["notes","homework"])for(const [key,value] of Object.entries(s[k]))require(key.includes("/")&&typeof value==="string"&&value.length<=20000,"Некорректная запись");
 for(const [key,value] of Object.entries(s.drafts)){
  const [cid,lid,...extra]=key.split("/"),qs=get(cid,lid);
  require(extra.length===0&&qs&&value&&typeof value==="object"&&!Array.isArray(value),"Некорректный черновик");
  for(const [qid,v] of Object.entries(value)){
   const q=qs.find(x=>x.id===qid);
   require(q&&(v==="-"||(q.type==="choice"?Number.isInteger(v)&&v>=0&&v<q.options.length:typeof v==="string"&&v.length<=200)),"Некорректный ответ черновика");
  }
 }
 s.diagnosticFlags??={};
 require(s.diagnosticFlags&&typeof s.diagnosticFlags==="object"&&!Array.isArray(s.diagnosticFlags)&&Object.keys(s.diagnosticFlags).length<=10000,"Некорректные отметки диагностики");
 for(const [key,flags] of Object.entries(s.diagnosticFlags)){
  const [cid,lid,...rest]=key.split("/"),c=courses.find(x=>x.id===cid),block=c&&diagnosticStage(c,lid);
  const qs=block?.questions||(["math","physics","english"].includes(cid)?get(cid,lid):undefined);
  require(!rest.length&&qs&&Array.isArray(flags)&&new Set(flags).size===flags.length&&flags.every(id=>qs.some(q=>q.id===id)),"Некорректные отметки диагностики");
 }
 s.studyTime??={};
 require(validStudyTime(s.studyTime,courses),"Некорректное учебное время");
 s.dailySessions??={};
 require(s.dailySessions&&typeof s.dailySessions==="object"&&!Array.isArray(s.dailySessions)&&Object.keys(s.dailySessions).length<=1000,"Некорректный дневной план");
 for(const [cid,r] of Object.entries(s.dailySessions)){
  const c=courses.find(x=>x.id===cid);
  require(c&&r&&/^\d{4}-\d{2}-\d{2}$/.test(r.day)&&Number.isInteger(r.minutes)&&r.minutes>0&&r.minutes<=2100&&Array.isArray(r.slots)&&r.slots.length<=1000,"Некорректный дневной план");
  const keys=new Set();
  for(const x of r.slots){
   require(x&&typeof x.id==="string"&&["diagnostic","practice","control","retention","revision"].includes(x.stage)&&Number.isInteger(x.minutes)&&x.minutes>0&&x.minutes<=2100&&!keys.has(x.id+"/"+x.stage)&&(x.stage==="diagnostic"?!!diagnosticStage(c,x.id):!!get(cid,x.id+(x.stage==="practice"||x.stage==="revision"?"":"~"+x.stage))),"Некорректное занятие дня");
   keys.add(x.id+"/"+x.stage);
  }
 }
 s.mathRecall??={};
 require(s.mathRecall&&typeof s.mathRecall==="object"&&!Array.isArray(s.mathRecall)&&Object.keys(s.mathRecall).length<=150,"Некорректное повторение математики");
 for(const [lid,r] of Object.entries(s.mathRecall)){
  const a=s.attempts.find(a=>a.id===r?.retentionId&&a.course==="math"&&a.lesson===lid+"~retention");
  require(a&&a.correct===a.total&&a.total>0&&!(a.guessIds||[]).length&&Number.isInteger(r.done)&&r.done>=0&&r.done<=4&&Number.isFinite(r.lastAt)&&r.lastAt>=a.at&&Number.isFinite(r.retryAt)&&(r.retryAt===0||r.retryAt>=r.lastAt),"Некорректная запись повторения");
 }
 s.teacherReviews??={};
 require(typeof s.teacherReviews==="object"&&!Array.isArray(s.teacherReviews)&&Object.keys(s.teacherReviews).length<=10000,"Некорректные отзывы");
 for(const [key,r] of Object.entries(s.teacherReviews))require(key.includes("/")&&validReviewRecord(r),"Некорректный отзыв");
 s.teacherReviewHistory??={};require(reviewArchiveValid(s.teacherReviewHistory,courses),"Некорректная история проверок");
 s.englishChats??={};require(validChats(s.englishChats),"Некорректная история занятий с преподавателем");
 s.englishVocabulary??={};require(validVocabulary(s.englishVocabulary,s),"Некорректный словарь");
 s.englishComprehension??=emptyComprehension();require(validateComprehension(s.englishComprehension),"Некорректная языковая практика");
 s.englishProduction??={};require(validProduction(s.englishProduction),"Некорректные письменные упражнения");
 require(Number.isInteger(s.weeklyMinutes)&&s.weeklyMinutes>=180&&s.weeklyMinutes<=2100&&Number.isInteger(s.studyDays)&&s.studyDays>=3&&s.studyDays<=7,"Неверное расписание");
 return validateShift(s);
}
export function shuffled(q,attempt=0){
 if(q.type!=="choice")return [];
 const arr=q.options.map((_,i)=>i);
 // Stable presentation per question, independent of the answer.
 let seed=2166136261;for(const c of q.id+":"+attempt)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 for(let i=arr.length-1;i>0;i--){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const j=seed%(i+1);[arr[i],arr[j]]=[arr[j],arr[i]]}
 return arr;
}
