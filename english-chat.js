import {productionCatalog} from "./english-production.js";
import {validCorrections} from "./corrections.js";
export const chatTopics=productionCatalog.filter(t=>["speaking","dialogue","ielts-speaking"].includes(t.kind));
const obj=x=>x&&typeof x==="object"&&!Array.isArray(x);
const text=(x,n)=>typeof x==="string"&&x.trim().length>0&&x.length<=n;
const validId=x=>typeof x==="string"&&/^[a-z0-9-]{16,80}$/.test(x);
const validAt=x=>Number.isSafeInteger(x)&&x>0;
const modes=["text","voice"];
export function chatTopic(id){return chatTopics.find(t=>t.id===id);}
export function chatTask(t){
 const tasks={
 "ep-speaking-1":"What do you do in your free time? What do you enjoy learning? Do you prefer mornings or evenings? Обсуди эти вопросы с преподавателем по одному.",
 "ep-speaking-2":"Describe a day you enjoyed. When was it? What did you do? Who were you with? Why did you enjoy it? Преподаватель задаёт уточняющие вопросы.",
 "ep-speaking-3":"Describe a skill you would like to develop. Why does it matter? How would you practise? What might be difficult? Обсудите тему, не заучивая готовый ответ.",
 "ep-speaking-4":"Should schools teach students how to use AI tools? Обсудите аргументы, примеры и ограничения в диалоге."
 };
 return tasks[t.id]||t.task;
}
export function createChatSession(s,topicId,mode,id,now=Date.now()){
 if(!chatTopic(topicId)||!modes.includes(mode)||!validId(id)||!validAt(now))throw Error("Некорректное занятие");
 s.englishChats??={};if(Object.keys(s.englishChats).length>=200||Object.hasOwn(s.englishChats,id))throw Error("Достигнут предел истории или занятие уже существует");
 s.englishChats[id]={id,topicId,mode,createdAt:now,result:null};
 return s.englishChats[id];
}
export function learnerText(turns){return turns.filter(t=>t.role==="learner").map(t=>t.text).join("\n\n");}
export function validChatResult(r){
 if(!obj(r)||!validAt(r.completedAt)||!Array.isArray(r.turns)||r.turns.length<2||r.turns.length>60||!r.turns.every(t=>obj(t)&&["teacher","learner"].includes(t.role)&&text(t.text,2000))||!r.turns.some(t=>t.role==="teacher")||!r.turns.some(t=>t.role==="learner"))return false;
 if(!text(r.feedback,10000)||!Array.isArray(r.corrections)||!validCorrections({...r,response:learnerText(r.turns)})||!r.corrections.every(c=>r.turns.some(t=>t.role==="learner"&&t.text.includes(c.original))))return false;
 return Array.isArray(r.vocabulary)&&r.vocabulary.length<=20&&r.vocabulary.every(v=>obj(v)&&text(v.word,100)&&text(v.meaning,200)&&text(v.example,500))&&new Set(r.vocabulary.map(v=>v.word.trim().toLowerCase())).size===r.vocabulary.length;
}
export function validChats(v){return obj(v)&&Object.keys(v).length<=200&&Object.entries(v).every(([id,x])=>validId(id)&&obj(x)&&id===x.id&&chatTopic(x.topicId)&&modes.includes(x.mode)&&validAt(x.createdAt)&&(x.result===null||validChatResult(x.result)&&x.result.completedAt>=x.createdAt));}
export function buildChatBrief(session){
 const topic=chatTopic(session.topicId);if(!topic)throw Error("Тема не найдена");
 return {format:"atlas-conversation-brief",version:1,sessionId:session.id,topicId:topic.id,mode:session.mode,level:topic.level,title:topic.title,task:chatTask(topic),focus:topic.focus,instructions:"Проведи со мной интерактивное занятие по английскому в этом чате. Начни с одного вопроса, дождись моего ответа; не выдавай готовые ответы заранее. Держи сложность по моим ответам, объясняй ошибки по-русски, различай грамматические ошибки и стиль. После моей просьбы завершить занятие создай JSON atlas-conversation-review v1, привязанный к указанным sessionId, topicId, mode. В turns сохрани реальные реплики (role teacher или learner, text), не выдумывай и не заменяй исходные ответы. corrections: original (точная подстрока моей реплики), corrected, category (grammar/spelling/vocabulary/word-order/punctuation/style/meaning), explanation. feedback — краткий разбор на русском; vocabulary — новые выражения {word,meaning,example}. completedAt — Unix milliseconds. Не оценивай произношение или устную беглость по тексту; если голос недоступен, предложи создать отдельное текстовое занятие. Не включай личные детали вне этого занятия.",reviewSchema:{format:"atlas-conversation-review",version:1,sessionId:session.id,topicId:topic.id,mode:session.mode,completedAt:"Unix milliseconds",turns:[{role:"teacher",text:"..."},{role:"learner",text:"..."}],feedback:"...",corrections:[],vocabulary:[]}};
}
export function applyChatReview(s,pack){
 if(!obj(pack)||pack.format!=="atlas-conversation-review"||pack.version!==1)throw Error("Некорректный файл занятия");
 const session=s.englishChats?.[pack.sessionId];
 if(!session||session.id!==pack.sessionId||session.topicId!==pack.topicId||session.mode!==pack.mode)throw Error("Файл не соответствует открытому занятию");
 const r={completedAt:pack.completedAt,turns:pack.turns,feedback:pack.feedback,corrections:pack.corrections,vocabulary:pack.vocabulary};
 if(!validChatResult(r)||r.completedAt<session.createdAt||r.completedAt>Date.now()+86400000)throw Error("Некорректный разбор разговора");
 const clean={completedAt:r.completedAt,turns:r.turns.map(t=>({role:t.role,text:t.text})),feedback:r.feedback,corrections:r.corrections.map(c=>({original:c.original,corrected:c.corrected,category:c.category,explanation:c.explanation})),vocabulary:r.vocabulary.map(v=>({word:v.word.trim(),meaning:v.meaning.trim(),example:v.example.trim()}))};
 if(session.result){if(JSON.stringify(session.result)===JSON.stringify(clean))return structuredClone(s);throw Error("Занятие уже проверено. Создай новое занятие, чтобы сохранить историю.");}
 const next=structuredClone(s);next.englishChats[session.id].result=clean;return next;
}
export function chatCards(s){
 const cards=[],seen=new Set();
 for(const x of Object.values(s.englishChats||{}).sort((a,b)=>(a.result?.completedAt||0)-(b.result?.completedAt||0)||a.id.localeCompare(b.id)))for(const v of (x.result?.vocabulary||[])){
  const key=v.word.normalize("NFKC").trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g," ");if(seen.has(key))continue;seen.add(key);const id="chat-word-"+Array.from({length:key.length},(_,i)=>key.charCodeAt(i).toString(16).padStart(4,"0")).join("");cards.push({id,group:"teacher-chat",...v});
 }
 return cards;
}
export function latestChat(s){return Object.values(s.englishChats||{}).sort((a,b)=>b.createdAt-a.createdAt)[0]||null;}
