import {vocabularyQueue} from "./english-vocabulary.js";
import {comprehensionCatalog} from "./english-comprehension.js";
import {productionNext,productionCatalog,productionStatus} from "./english-production.js";
const day=x=>new Date(x).toDateString();
export function englishStudyRoute(s,minutes=30,now=Date.now()){
 const today=day(now),long=minutes>=60,mins=long?[10,15,20,15]:[5,10,10,5],history=s.englishComprehension?.attempts||[];
 const studiedWords=Object.values(s.englishVocabulary||{}).filter(x=>day(x.lastAt)===today).length;
 const q=vocabularyQueue(s,"all",now);
 const actualReading=history.some(a=>a.mode==="reading"&&day(a.at)===today),actualListening=history.some(a=>a.mode==="listening"&&day(a.at)===today);
 const latest=history.filter(a=>a.mode==="reading"||a.mode==="listening").at(-1);
 const kind=actualReading&&!actualListening?"listening":actualListening&&!actualReading?"reading":latest?.mode==="reading"?"listening":"reading";
 const attempts=history.filter(a=>a.mode===kind),tasks=comprehensionCatalog.filter(t=>t.kind===kind);
 const task=tasks.find(t=>s.englishComprehension?.drafts[t.id])||tasks.find(t=>!attempts.some(a=>a.exercise===t.id))||tasks.find(t=>!attempts.some(a=>a.exercise===t.id&&a.correct===a.total))||tasks[0];
 const grammar=productionNext(s,"grammar"),writingKind=Object.keys(s.englishProduction||{}).filter(id=>productionCatalog.some(t=>t.id===id&&t.kind==="writing")&&s.englishProduction[id].submission).length>Object.keys(s.englishProduction||{}).filter(id=>productionCatalog.some(t=>t.id===id&&t.kind==="dialogue")&&s.englishProduction[id].submission).length+Object.values(s.englishChats||{}).filter(x=>x.result).length?"dialogue":"writing";
 const writing=productionNext(s,"writing"),chatToday=Object.values(s.englishChats||{}).some(x=>x.result&&day(x.result.completedAt)===today);
 const submittedToday=kind=>productionCatalog.some(t=>(kind==="expression"?["writing","dialogue"].includes(t.kind):t.kind===kind)&&s.englishProduction?.[t.id]?.submission&&day(s.englishProduction[t.id].submission.at)===today);
 const slots=[
 {title:"Словарь и повторение",minutes:mins[0],href:"#vocab/english",detail:q.due.length+" к повторению · "+studiedWords+" карточек сегодня",done:studiedWords>0},
 {title:"Грамматика без вариантов",minutes:mins[1],href:grammar?"#production/english/"+grammar.id:"#production/english/grammar",detail:grammar?.title||"Повторение",done:submittedToday("grammar")},
 {title:kind==="reading"?"Чтение":"Аудирование",minutes:mins[2],href:"#skills/english/"+task.id,detail:task.level+" · "+task.title,done:actualReading||actualListening},
 {title:"Письмо или занятие с преподавателем",minutes:mins[3],href:writingKind==="dialogue"?"#teacher/english":writing?"#production/english/"+writing.id:"#teacher/english",detail:writingKind==="dialogue"?"Диалог в ChatGPT":writing?.title||"Диалог в ChatGPT",done:submittedToday("expression")||chatToday}
 ];
 return {minutes:mins.reduce((a,b)=>a+b,0),slots,next:slots.find(x=>!x.done)||null};
}
