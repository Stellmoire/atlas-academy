import {pendingDiagnostic,isDiagnostic} from "./diagnostics.js";
import {evidence,access,parseStage} from "./mastery.js";
import {mathGroups,mathPriority} from "./math-route.js";
import {dailyPlan} from "./core.js";
const names={"diag-arithmetic":"Арифметика","diag-fractions":"Обыкновенные дроби","diag-decimal":"Десятичные числа и проценты","diag-algebra":"Алгебра, степени и корни","diag-geometry":"Геометрия","diag-functions":"Функции, логарифмы и вероятность"};
export function curriculumGroups(c){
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
 if(e.phase==="homework")return {kind:"written",label:"Письменная работа",id:l.id};
 if(gate.ok)return {kind:"study",label:stage==="control"?"Сдать контрольную":stage==="retention"?"Пройти проверку":e.practice?"Разобрать и повторить":"Начать урок",id:l.id+(stage==="practice"?"":"~"+stage)};
 return {kind:"theory",label:"Повторить теорию",id:l.id,reason:gate.reason};
}
export function courseSession(s,c,minutes=45,now=Date.now()){
 const diag=pendingDiagnostic(s,c);
 if(diag)return {kind:"diagnostic",items:[{kind:"study",id:diag.id,title:diag.title,label:"Продолжить диагностику",minutes:Math.min(minutes,10)}],minutes};
 const first=c.lessons.find(l=>!evidence(s,c,l,now).ready);
 if(!first)return {kind:"complete",items:[],minutes};
 const a=lessonAction(s,c,first,now),items=[];
 const add=(l,a)=>{if(!["study","written"].includes(a.kind)||items.some(x=>x.lessonId===l.id))return;const estimate=a.kind==="written"||a.id.includes("~")?10:l.minutes;const used=items.reduce((sum,x)=>sum+x.minutes,0);if(!items.length||used+estimate<=minutes)items.push({lessonId:l.id,title:l.title,...a,minutes:estimate})};
 add(first,a);
 if(c.id==="math")for(const l of mathPriority(s,c)){const e=evidence(s,c,l,now);if(e.ready||e.practiced&&e.written)continue;const candidate=lessonAction(s,c,l,now);if((candidate.kind==="study"&&!candidate.id.includes("~"))||candidate.kind==="written")add(l,candidate);}
 return {kind:items.length?"study":"waiting",items,minutes,firstRequired:{id:first.id,title:first.title,phase:evidence(s,c,first,now).phase,dueAt:a.dueAt||null}};
}
export function sessionForDate(s,c,courses,date=new Date()){
 const planned=dailyPlan(s,courses,date).find(x=>x.course.id===c.id);
 return {...courseSession(s,c,planned?.minutes||45,date.getTime()),scheduled:!!planned};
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
