import {evidence,DAY} from "./mastery.js";
export const RECALL_DAYS=[3,7,14,30];
// Self-rated recall is separate from all scored stages. Bind it to exact successful retention.
export function mathRecallPlan(s,c,l,now=Date.now()){
 if(c?.id!=="math"||!l)return null;
 const e=evidence(s,c,l,now);if(!e.ready)return null;
 const stored=s.mathRecall?.[l.id],r=stored?.retentionId===e.retention.id?stored:null,index=r?.done||0;
 if(index>=RECALL_DAYS.length)return null;
 const day=RECALL_DAYS[index],dueAt=Math.max(e.control.at+day*DAY,e.retention.at+DAY,r?.lastAt?r.lastAt+DAY:0,r?.retryAt||0);
 return {lesson:l,retentionId:e.retention.id,index,day,dueAt};
}
export function dueMathRecall(s,c,now=Date.now()){if(c?.id!=="math")return [];return c.lessons.map(l=>mathRecallPlan(s,c,l,now)).filter(r=>r&&now>=r.dueAt).sort((a,b)=>a.dueAt-b.dueAt);}
export function finishMathRecall(s,c,lid,remembered,now=Date.now()){
 const l=c?.lessons.find(x=>x.id===lid),r=mathRecallPlan(s,c,l,now);if(!r||now<r.dueAt||typeof remembered!=="boolean")throw Error("Повторение пока недоступно.");
 s.mathRecall??={};s.mathRecall[lid]={retentionId:r.retentionId,done:r.index+(remembered?1:0),lastAt:now,retryAt:remembered?0:now+DAY};return s;
}
