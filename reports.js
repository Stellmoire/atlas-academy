import {productionCatalog,productionReport} from "./english-production.js";
import {comprehensionCatalog,emptyComprehension,comprehensionSummary} from "./english-comprehension.js";
import {diagnosticStages,diagnosticSummary} from "./diagnostics.js";
import {latest} from "./core.js";
import {evidence} from "./mastery.js";
import {courseProgress} from "./learning-plan.js";
// Explicit scope boundary: a subject report is not a restorable backup.
export function buildReport(state,courses,subjectId=null,now=Date.now()){
 const scoped=subjectId!==null,selected=scoped?courses.filter(c=>c.id===subjectId):courses;
 if(scoped&&selected.length!==1)throw Error("Предмет не найден");
 const byKey=obj=>scoped?Object.fromEntries(Object.entries(obj||{}).filter(([k])=>k.startsWith(subjectId+"/"))):obj||{};
 return {format:"atlas-report",version:1,exportedAt:now,...(scoped?{scope:"subject",subjectId}:{}),
 attempts:scoped?state.attempts.filter(a=>a.course===subjectId):state.attempts,
 homework:byKey(state.homework),notes:byKey(state.notes),
 reviewableHomework:[...selected.flatMap(c=>c.lessons.filter(l=>state.homework[c.id+"/"+l.id]?.trim()).map(l=>({subject:c.title,lesson:l.title,task:l.homework,response:state.homework[c.id+"/"+l.id],course:c.id,lessonId:l.id,status:"manual-review"}))),...(!scoped||subjectId==="english"?productionReport(state):[])],
 teacherReviews:byKey(state.teacherReviews),
 teacherReviewHistory:byKey(state.teacherReviewHistory),
 ...(!scoped||subjectId==="english"?{englishVocabulary:state.englishVocabulary||{},englishChats:state.englishChats||{},englishComprehension:state.englishComprehension||emptyComprehension(),englishComprehensionCatalog:comprehensionCatalog,englishProduction:state.englishProduction||{},englishProductionCatalog:productionCatalog,englishSkillSummary:{reading:comprehensionSummary(state,"reading"),listening:comprehensionSummary(state,"listening")}}:{}),
 mathRecall:!scoped||subjectId==="math"?state.mathRecall||{}:{},
 studyTime:scoped?Object.fromEntries(Object.entries(state.studyTime||{}).filter(([id])=>id===subjectId)):state.studyTime||{},
 dailySessions:scoped?Object.fromEntries(Object.entries(state.dailySessions||{}).filter(([id])=>id===subjectId)):state.dailySessions||{},
 ...(!scoped?{dayOverrides:state.dayOverrides||{}}:{}),
 questionCatalog:selected.flatMap(c=>[...diagnosticStages(c).flatMap(b=>b.questions),...c.lessons.flatMap(l=>[...l.questions,...(l.control||[]),...(l.retention||[])])].map(q=>({...q,course:c.id}))),
 subjects:selected.map(c=>({id:c.id,title:c.title,mastered:c.lessons.filter(l=>evidence(state,c,l,now).closed).length,verified:c.lessons.filter(l=>evidence(state,c,l,now).ready).length,stages:courseProgress(state,c,now),coverage:c.lessons.map(l=>({id:l.id,phase:evidence(state,c,l,now).phase})),available:c.lessons.length,diagnostic:latest(state,c.id,"diagnostic")||null,diagnosticProfile:diagnosticSummary(state,c)}))};
}
