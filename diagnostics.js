export function diagnosticStages(c){
 return [{id:"diagnostic",title:"Обзор знаний",remedy:"Общая входная проверка",questions:c.diagnostic},...(c.diagnosticBlocks||[])];
}
export function diagnosticStage(c,id){return diagnosticStages(c).find(x=>x.id===id)}
export function isDiagnostic(c,id){return !!diagnosticStage(c,id)}
export function diagnosticSummary(s,c){
 return diagnosticStages(c).map(block=>{
  const attempts=s.attempts.filter(a=>a.course===c.id&&a.lesson===block.id);
  const a=attempts[0],last=attempts.at(-1),total=block.questions.length;
  if(!a)return {id:block.id,title:block.title,remedy:block.remedy,total,completed:false,attempts:0,status:"pending"};
  const blank=a.details.filter(d=>d.answer===null).length;
  const unknown=a.details.filter(d=>d.answer==="-").length;
   const wrong=a.details.filter(d=>d.answer!==null&&d.answer!=="-"&&!d.correct).length;
  const guessIds=a.guessIds||[],guessed=a.details.filter(d=>d.answer!==null&&guessIds.includes(d.id)).length;
  const confidentCorrect=a.details.filter(d=>d.correct&&!guessIds.includes(d.id)).length;
  return {id:block.id,title:block.title,remedy:block.remedy,total,completed:true,attempts:attempts.length,correct:a.correct,blank,unknown,wrong,guessed,confidentCorrect,status:confidentCorrect===total?"strong":confidentCorrect*2>=total?"review":"foundation",firstAttemptId:a.id,latestCorrect:last.correct,misses:a.details.filter(d=>!d.correct||guessIds.includes(d.id)).map(d=>({id:d.id,prompt:block.questions.find(q=>q.id===d.id)?.prompt||d.id,reason:d.answer===null?"blank":d.answer==="-"?"unknown":guessIds.includes(d.id)?"guess":"wrong"}))};
 });
}
export function pendingDiagnostic(s,c){return diagnosticStages(c).find(b=>!s.attempts.some(a=>a.course===c.id&&a.lesson===b.id))}
