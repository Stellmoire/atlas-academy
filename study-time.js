import {localDate,dayNumber} from "./schedule.js";
export const IDLE_MS=180000,MAX_GAP_MS=15000,MAX_DAY_MS=90000000;
export const emptyTime=()=>({foregroundMs:0,activeMs:0});
export function validTime(x){return !!x&&Number.isSafeInteger(x.foregroundMs)&&Number.isSafeInteger(x.activeMs)&&x.activeMs>=0&&x.foregroundMs>=x.activeMs&&x.foregroundMs<=MAX_DAY_MS}
export function mergeTime(a=emptyTime(),b=emptyTime()){
 const foregroundMs=Math.min(MAX_DAY_MS,a.foregroundMs+b.foregroundMs);
 return {foregroundMs,activeMs:Math.min(foregroundMs,a.activeMs+b.activeMs)};
}
export function validStudyTime(value,courses){
 return !!value&&typeof value==="object"&&!Array.isArray(value)&&Object.entries(value).every(([cid,days])=>courses.some(c=>c.id===cid)&&days&&typeof days==="object"&&!Array.isArray(days)&&Object.keys(days).length<=36600&&Object.entries(days).every(([day,v])=>Number.isFinite(dayNumber(day))&&validTime(v)));
}
export function timeFor(s,cid,date=new Date()){return s.studyTime?.[cid]?.[localDate(date)]||emptyTime()}
export function dayStudyTime(s,date=new Date()){
 return Object.keys(s.studyTime||{}).reduce((a,cid)=>{const x=timeFor(s,cid,date);return {activeMs:a.activeMs+x.activeMs,foregroundMs:a.foregroundMs+x.foregroundMs}},emptyTime());
}
export function formatStudyTime(ms){const secs=Math.floor(ms/1000);return secs<60?secs+" с":Math.floor(secs/60)+" мин"+(secs>=3600?" ("+Math.floor(secs/3600)+" ч "+Math.floor(secs%3600/60)+" мин)":"")}
export function timeGuidance(ms,minutes){
 const target=minutes*60000;return {reached:ms>=target,remainingMinutes:Math.max(0,Math.ceil((target-ms)/60000))};
}
// Sample the previous known foreground state, then apply transitions. Large
// heartbeat gaps (suspend, clock jump, throttling) are unknown, not study time.
export function createStudyClock({now=0,foreground=false,paused=false,onDelta=()=>{}}={}){
 let last=now,activity=now,visible=foreground,manual=paused,totals=emptyTime();
 function update(at,{foreground:next=visible,paused:nextPaused=manual,activity:touch=false}={}){
  const gap=at-last;
  if(gap>0&&gap<=MAX_GAP_MS&&visible){
   const activeUntil=manual?last:Math.max(last,Math.min(at,activity+IDLE_MS));
   let cursor=last;
   while(cursor<at){
    const midnight=new Date(cursor);midnight.setHours(24,0,0,0);
    const end=Math.min(at,midnight.getTime()),d={foregroundMs:end-cursor,activeMs:Math.max(0,Math.min(end,activeUntil)-cursor)};
    totals={foregroundMs:totals.foregroundMs+d.foregroundMs,activeMs:totals.activeMs+d.activeMs};
    onDelta(localDate(new Date(cursor)),d);cursor=end;
   }
  }
  if(gap<0||touch||(!visible&&next)||(manual&&!nextPaused))activity=at;
  last=at;visible=next;manual=nextPaused;
  return {...totals};
 }
 return {update,totals:()=>({...totals}),status:at=>manual?"manual":!visible?"away":at>=activity+IDLE_MS?"idle":"active"};
}
