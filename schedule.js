export function dayNumber(ymd){
 if(typeof ymd!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(ymd))return NaN;
 const d=new Date(ymd+"T00:00:00Z");
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===ymd?d.getTime()/86400000:NaN;
}
export function localDate(d=new Date()){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")}
export function shiftDay(anchor,date=new Date()){
 const a=dayNumber(anchor),b=dayNumber(localDate(date));
 if(!Number.isFinite(a)||!Number.isFinite(b))return null;
 return ((b-a)%4+4)%4;
}
export function shiftPlan(s,courses,date=new Date()){
 const day=shiftDay(s.shiftAnchor,date);
 if(day===null||day>=2)return [];
 const plan=day===0?[["math",60],["english",30],["python",40],["cs",20]]:[["physics",60],["english",30],["russian",40],["cs",20]];
 const available=plan.map(([id,m])=>({course:courses.find(c=>c.id===id),m})).filter(x=>x.course);
 if(!available.length)return [];
 const total=available.reduce((a,x)=>a+x.m,0),budget=s.shiftMinutes||150;
 let left=budget;
 return available.map((x,i)=>{const minutes=i===available.length-1?left:Math.round(budget*x.m/total);left-=minutes;return {course:x.course,minutes}});
}
export function validateShift(s){
 s.scheduleMode??="shift";
 s.shiftAnchor??="";
 s.shiftMinutes??=150;
 s.dayOverrides??={};
 if(!s.dayOverrides||typeof s.dayOverrides!=="object"||Array.isArray(s.dayOverrides)||Object.keys(s.dayOverrides).length>366||Object.entries(s.dayOverrides).some(([d,v])=>!Number.isFinite(dayNumber(d))||!["off","math"].includes(v)))throw Error("Некорректное исключение расписания");
 if(!["shift","weekly"].includes(s.scheduleMode)||typeof s.shiftAnchor!=="string"||(s.shiftAnchor!==""&&!Number.isFinite(dayNumber(s.shiftAnchor)))||!Number.isInteger(s.shiftMinutes)||s.shiftMinutes<60||s.shiftMinutes>300||s.shiftMinutes%30!==0)throw Error("Некорректный сменный график");
 return s;
}
