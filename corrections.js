import {findProduction} from "./english-production.js";
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const categories=["grammar","spelling","vocabulary","word-order","punctuation","style","meaning"];
export function validCorrections(r){
 if(r.correctedText!==undefined&&(typeof r.correctedText!=="string"||!r.correctedText.trim()||r.correctedText.length>20000))return false;
 if(r.corrections===undefined)return true;
 return Array.isArray(r.corrections)&&r.corrections.length<=100&&r.corrections.every(x=>obj(x)&&typeof x.original==="string"&&x.original.trim()&&x.original.length<=2000&&r.response.includes(x.original)&&typeof x.corrected==="string"&&x.corrected.trim()&&x.corrected.length<=2000&&x.original!==x.corrected&&categories.includes(x.category)&&typeof x.explanation==="string"&&x.explanation.trim()&&x.explanation.length<=2000);
}
export function validReviewRecord(r){return obj(r)&&["accepted","revise"].includes(r.status)&&typeof r.response==="string"&&r.response.length<=20000&&typeof r.feedback==="string"&&r.feedback.length<=20000&&Number.isFinite(r.at)&&validCorrections(r);}
export function reviewArchiveValid(h,courses){
 return obj(h)&&Object.keys(h).length<=10000&&Object.entries(h).every(([key,rows])=>{const [cid,lid,...rest]=key.split("/");return !rest.length&&courses.some(c=>c.id===cid&&(c.lessons.some(l=>l.id===lid)||(cid==="english"&&findProduction(lid))))&&Array.isArray(rows)&&rows.length<=50&&rows.every(validReviewRecord);});
}
export function reviewPayload(r){
 return {response:r.response,status:r.status,feedback:r.feedback,...(r.correctedText!==undefined?{correctedText:r.correctedText}:{}),...(r.corrections!==undefined?{corrections:r.corrections.map(x=>({original:x.original,corrected:x.corrected,category:x.category,explanation:x.explanation}))}:{})};
}
export function sameReview(a,b){return !!a&&JSON.stringify(reviewPayload(a))===JSON.stringify(reviewPayload(b));}
export const correctionLabels={"grammar":"Грамматика","spelling":"Орфография","vocabulary":"Словоупотребление","word-order":"Порядок слов","punctuation":"Пунктуация","style":"Стиль","meaning":"Смысл"};
