export const RUBRIC=[["Понимание прочитанного",3],["Анализ персонажей и мотивов",2],["Аргументация с опорой на текст",2],["Самостоятельность и глубина",2],["Ясность изложения",1]];
export const starter={id:"pushkin-queen-spades-1",author:"Александр Пушкин",book:"Пиковая дама",chapter:"Глава I",questions:[
 "Чем Германн отличается от остальных участников карточного вечера?",
 "Как сам Германн объясняет, почему он не играет?",
 "Что в рассказе Томского вызывает у слушателей сомнение или интерес?",
 "Какие черты Германна проявляются в первой главе? Обоснуй текстом.",
 "Как переход от бытового разговора к рассказу о графине меняет атмосферу главы?"
]};
const fail=(ok,msg)=>{if(!ok)throw Error(msg)};
const str=(v,max,empty=false)=>typeof v==="string"&&v.length<=max&&(empty||v.trim().length>0);
const id=v=>typeof v==="string"&&/^[a-z0-9][a-z0-9-]{0,69}$/.test(v);
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const blankClub=()=>({format:"atlas-literature",version:1,chapters:[]});
function checkDefinition(c){
 fail(c&&id(c.id)&&str(c.author,200)&&str(c.book,200)&&str(c.chapter,200),"Некорректная книга или глава");
 fail(Array.isArray(c.questions)&&c.questions.length<=20&&c.questions.every(q=>str(q,3000)),"Допустимо до 20 непустых вопросов");
}
export function makeTask(c,{text="",mode="Immersion",wpm=250}={}){
 checkDefinition(c);
 fail(c.questions.length>0,"Сначала добавь вопросы");
 fail(str(text,500000,true)&&["Focus","Immersion"].includes(mode)&&integer(wpm,200,550)&&wpm%25===0,"Некорректный текст или режим чтения");
 const task={format:"focus-lab",version:1,id:"atlas-lit-"+c.id,title:(c.book+" · "+c.chapter).slice(0,200),text,genre:"fiction",recallPolicy:"none",reading:{mode,wpm,autoBreaks:false},questions:c.questions.map((prompt,i)=>({id:"q"+(i+1),type:"open",prompt}))};
 fail(new TextEncoder().encode(JSON.stringify(task,null,2)).length<=2*1024*1024,"Задание превышает лимит FOCUS 2 МБ");
 return task;
}
function checkedAnswers(c,answers){
 const q=makeTask(c).questions;
 fail(Array.isArray(answers)&&answers.length===q.length,"Нет полного набора открытых ответов");
 return answers.map((a,i)=>{
  fail(a&&a.id===q[i].id&&a.type==="open"&&a.prompt===q[i].prompt&&str(a.answer,20000,true),"Ответы не соответствуют вопросам главы");
  return {...q[i],answer:a.answer};
 });
}
function checkedReading(r){
 if(r===null||r===undefined||(typeof r==="object"&&!Array.isArray(r)&&Object.keys(r).length===0))return null;
 fail(r&&integer(r.totalWords,1,1000000)&&integer(r.words,0,r.totalWords)&&integer(r.active,0,864000000)&&integer(r.wall,1,864000000)&&r.active<=r.wall&&["Focus","Immersion"].includes(r.mode),"Некорректные данные чтения FOCUS");
 return {totalWords:r.totalWords,words:r.words,active:r.active,wall:r.wall,mode:r.mode};
}
const DAY=86400000;
function checkedReview(c,r){
 fail(c.resultId&&r&&r.resultId===c.resultId&&same(checkedAnswers(c,r.answers),c.answers),"Рецензия не соответствует версии ответов");
 fail(Array.isArray(r.scores)&&r.scores.length===RUBRIC.length&&r.scores.every((n,i)=>integer(n,0,RUBRIC[i][1]))&&str(r.feedback,20000),"Некорректная оценка или рецензия");
 return {resultId:r.resultId,answers:structuredClone(c.answers),scores:[...r.scores],feedback:r.feedback,total:r.scores.reduce((a,b)=>a+b,0)};
}
export function validateClub(s){
 fail(s?.format==="atlas-literature"&&s.version===1&&Array.isArray(s.chapters)&&s.chapters.length<=300,"Неверный архив литературы");
 const ids=new Set(),results=new Set();
 const chapters=s.chapters.map(c=>{
  checkDefinition(c);
  fail(!ids.has(c.id),"Повтор главы");ids.add(c.id);
  fail(typeof c.read==="boolean"&&integer(c.minutes,0,100000)&&str(c.notes,20000,true),"Некорректная отметка чтения");
  const out={id:c.id,author:c.author,book:c.book,chapter:c.chapter,questions:[...c.questions],read:c.read,minutes:c.minutes,notes:c.notes,resultId:null,answers:[],review:null,readAt:c.readAt??null,focusReading:null,recall:null};
  fail(out.readAt===null||integer(out.readAt,1,8640000000000000),"Некорректная дата чтения");
  fail(c.read||out.readAt===null,"Дата без отметки чтения");
  if(c.recall!=null){
   fail(out.readAt!==null&&integer(c.recall.at,out.readAt+DAY,8640000000000000)&&str(c.recall.answer,20000),"Некорректное повторение");
   out.recall={at:c.recall.at,answer:c.recall.answer};
  }
  if(c.resultId!==null){
   fail(uuid(c.resultId)&&!results.has(c.resultId),"Некорректный или повторный ID результата");results.add(c.resultId);
   out.resultId=c.resultId;out.answers=checkedAnswers(c,c.answers);out.focusReading=checkedReading(c.focusReading);
  }else fail(Array.isArray(c.answers)&&c.answers.length===0&&c.focusReading==null,"Ответы или метрики без результата");
  if(c.review!==null)out.review=checkedReview(out,c.review);
  return out;
 });
 const out={...blankClub(),chapters};
 fail(new TextEncoder().encode(JSON.stringify(out)).length<=4*1024*1024,"Архив литературы превышает 4 МБ");
 return out;
}
export function addChapter(s,c){
 checkDefinition(c);
 return validateClub({...s,chapters:[...s.chapters,{...c,read:false,minutes:0,notes:"",resultId:null,answers:[],review:null}]});
}
function update(s,key,fn){
 let found=false;
 const chapters=s.chapters.map(c=>{if(c.id!==key)return c;found=true;return fn(c)});
 fail(found,"Глава не найдена");
 return validateClub({...s,chapters});
}
export function saveReading(s,key,patch,now=Date.now()){
 return update(s,key,c=>{
  const read=patch.read??c.read;
  fail(read||!c.recall,"Нельзя снять отметку после сохранения повторения");
  return {...c,read,readAt:read?(c.readAt??now):null,minutes:patch.minutes??c.minutes,notes:patch.notes??c.notes};
 });
}
export function saveRecall(s,key,answer,now=Date.now()){
 return update(s,key,c=>{
  fail(c.read&&c.readAt!==null&&now>=c.readAt+DAY,"Повторение доступно через сутки после отметки");
  fail(!c.recall&&str(answer,20000),"Нужен новый непустой ответ");
  return {...c,recall:{at:now,answer}};
 });
}
export function importChapterPack(s,p){
 fail(p?.format==="atlas-literature-chapters"&&p.version===1&&Array.isArray(p.chapters)&&p.chapters.length>=1&&p.chapters.length<=100,"Нужен пакет глав ATLAS Literature v1");
 let next=s;const seen=new Set();
 for(const c of p.chapters){
  checkDefinition(c);fail(!seen.has(c.id),"Повтор главы в пакете");seen.add(c.id);
  const old=next.chapters.find(x=>x.id===c.id);
  if(!old){next=addChapter(next,c);continue;}
  fail(old.author===c.author&&old.book===c.book&&old.chapter===c.chapter,"Конфликт определения главы");
  if(same(old.questions,c.questions))continue;
  fail(!old.questions.length&&!old.resultId&&c.questions.length>0,"Вопросы уже существуют; перезапись запрещена");
  next=update(next,c.id,x=>({...x,questions:[...c.questions]}));
 }
 return validateClub(next);
}
export function importFocus(s,key,r){
 return update(s,key,c=>{
  const task=makeTask(c);
  fail(r?.format==="focus-lab-result"&&r.version===1&&r.taskId===task.id&&r.title===task.title&&uuid(r.resultId)&&r.score?.total===0&&r.score?.correct===0,"Нужен оригинальный отчёт FOCUS для этой главы");
  const answers=checkedAnswers(c,r.answers),focusReading=checkedReading(r.reading);
  if(c.resultId!==null){
   fail(c.resultId===r.resultId&&same(c.answers,answers)&&same(c.focusReading,focusReading),"У главы уже есть ответы; перезапись запрещена");
   return c;
  }
  return {...c,resultId:r.resultId,answers,focusReading};
 });
}
export function reviewRequest(s,key){
 const c=s.chapters.find(c=>c.id===key);
 fail(c?.resultId,"Сначала импортируй ответы");
 return {format:"atlas-literature-review-request",version:1,chapterId:c.id,resultId:c.resultId,author:c.author,book:c.book,chapter:c.chapter,answers:structuredClone(c.answers),rubric:RUBRIC.map(([label,max])=>({label,max})),instructions:"Оцени по рубрике; верни atlas-literature-review v1 с chapterId, resultId, точным массивом answers, scores и feedback. Не оценивай согласие с интерпретацией преподавателя."};
}
export function applyReview(s,r){
 fail(r?.format==="atlas-literature-review"&&r.version===1&&id(r.chapterId),"Нужна рецензия ATLAS Literature v1");
 return update(s,r.chapterId,c=>{
  const review=checkedReview(c,r);
  fail(c.review===null||same(c.review,review),"Рецензия уже сохранена; перезапись запрещена");
  return {...c,review};
 });
}
