import {RUBRIC,starter,blankClub,validateClub,addChapter,saveReading,makeTask,importFocus,reviewRequest,applyReview} from "./literature.js";
const KEY="atlas-literature-v1";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const route=[
 ["Александр Пушкин","Пиковая дама"],["Николай Гоголь","Шинель"],["Михаил Лермонтов","Герой нашего времени"],["Иван Тургенев","Отцы и дети"],["Антон Чехов","Палата № 6"],["Фёдор Достоевский","Преступление и наказание"],["Лев Толстой","Смерть Ивана Ильича"],["Михаил Булгаков","Мастер и Маргарита"],["Евгений Замятин","Мы"],["Иван Бунин","Тёмные аллеи"]
];
function download(value,name,raw=false){
 const url=URL.createObjectURL(new Blob([raw?value:JSON.stringify(value,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountLiterature(root,notify){
 let state,raw,broken=false;
 try{raw=localStorage.getItem(KEY);state=raw===null?blankClub():validateClub(JSON.parse(raw));}
 catch(e){broken=true;state=blankClub();notify("Не удалось прочитать литературный архив. Данные не перезаписываются.");}
 const save=next=>{
  if(broken)throw Error("Сначала восстанови архив литературы");
  if(localStorage.getItem(KEY)!==raw)throw Error("Данные изменились в другой вкладке. Открой раздел заново.");
  const value=JSON.stringify(validateClub(next));localStorage.setItem(KEY,value);raw=value;state=next;
 };
 const run=fn=>{try{fn()}catch(e){notify(e.message||"Не удалось выполнить действие")}};
 const file=async input=>{
  const f=input.files[0];if(!f)return null;if(f.size>5*1024*1024)throw Error("Файл больше 5 МБ");
  return JSON.parse(await f.text());
 };
 const draw=()=>{
  if(location.hash!=="#literature")return;
  const read=state.chapters.filter(c=>c.read),graded=state.chapters.filter(c=>c.review);
  const average=graded.length?(graded.reduce((a,c)=>a+c.review.total,0)/graded.length).toFixed(1):"—";
  root.innerHTML='<div class="eyebrow">ХОББИ · СВОБОДНАЯ ПРОГРАММА</div><h1>Русская литература</h1><p class="muted">Читай в FOCUS или на бумаге. Без сроков, задолженностей и обязательных контрольных. Этот клуб не влияет на учебное расписание и зачётку.</p>'+
   '<div class="grid"><div class="card"><small>Прочитано глав</small><div class="number">'+read.length+'</div></div><div class="card"><small>Время чтения · по отметкам</small><div class="number">'+read.reduce((a,c)=>a+c.minutes,0)+' мин</div></div><div class="card"><small>Оценка за разбор</small><div class="number">'+average+(graded.length?"/10":"")+'</div><small>Проверено '+graded.length+'</small></div></div>'+
   (broken?'<div class="card bad">Архив повреждён или недоступен. Сохрани исходный файл и восстанови резервную копию.</div>':'')+
   '<div class="card"><h2>Как заниматься</h2><p>1. Добавь главу и вопросы. 2. Прочитай и отметь прогресс. 3. Скачай задание и импортируй в FOCUS → Reading Lab → Импорт задания JSON. 4. Экспортируй результат FOCUS и загрузи сюда. 5. Отправь запрос на проверку преподавателю и импортируй его рецензию.</p><p class="muted">Вопросы — после чтения, без исходного текста. Ответы открытые, автоматически не оцениваются. Обмен вручную, без сети.</p><a class="button" href="https://github.com/Stellmoire/focus-android" target="_blank" rel="noopener noreferrer">FOCUS</a></div>'+
   '<div class="card"><h2>Библиотека и дневник</h2>'+(!state.chapters.some(c=>c.id===starter.id)?'<button id="lit-starter" class="primary">Начать: Пиковая дама · глава I</button>':'')+
   (state.chapters.length?'':'<p class="muted">Пока нет глав.</p>')+
   '<div id="lit-chapters"></div></div>'+
   '<div class="card"><h2>Добавить свою главу</h2><form id="lit-add"><label>Автор<input name="author" required maxlength="200"></label><label>Произведение<input name="book" required maxlength="200"></label><label>Глава / рассказ<input name="chapter" required maxlength="200"></label><label>Вопросы по прочитанному (каждый с новой строки)<textarea name="questions" required maxlength="60000" rows="5"></textarea></label><button class="primary">Добавить в дневник</button></form></div>'+
   '<div class="card"><h2>Маршрут для свободного чтения</h2><p class="muted">Рекомендации, а не обязательный список. Вопросы готовы для первой главы «Пиковой дамы»; для остальных добавляй подготовленные преподавателем вопросы.</p><ol>'+route.map(([a,b])=>'<li>'+esc(a)+' — '+esc(b)+'</li>').join("")+'</ol></div>'+
   '<div class="card"><h2>Резервная копия клуба</h2><p>Отдельна от обычного архива ATLAS. Содержит личные заметки и ответы; не публикуй её.</p><div class="row"><button id="lit-backup">Экспорт</button><button id="lit-restore">Восстановить</button></div><input hidden type="file" id="lit-file" accept=".json,application/json"></div>';
  const list=root.querySelector("#lit-chapters");
  for(const c of state.chapters){
   const el=document.createElement("section");el.className="card";
   el.innerHTML='<small>'+esc(c.author)+'</small><h3>'+esc(c.book)+' · '+esc(c.chapter)+'</h3><form class="lit-reading"><label class="lit-check"><input type="checkbox" name="read" '+(c.read?'checked':'')+'> Прочитано</label><label>Минут чтения всего<input type="number" name="minutes" min="0" max="100000" required value="'+c.minutes+'"></label><label>Заметки и цитаты<textarea name="notes" maxlength="20000" rows="3">'+esc(c.notes)+'</textarea></label><button>Сохранить отметку</button></form><details><summary>Вопросы ('+c.questions.length+')</summary><ol>'+c.questions.map(q=>'<li>'+esc(q)+'</li>').join("")+'</ol></details><div class="row"><button class="lit-task">Задание FOCUS</button><button class="lit-import">Импорт ответов</button><input hidden type="file" class="lit-result-file" accept=".json,application/json"></div>'+
    (c.resultId?'<details><summary>Ответы сохранены</summary>'+c.answers.map(a=>'<p><strong>'+esc(a.prompt)+'</strong><br>'+esc(a.answer)+'</p>').join("")+'</details><button class="lit-request">Запрос на проверку</button>':'<p class="muted">Ответов пока нет.</p>')+
    (c.review?'<h3>Оценка преподавателя: '+c.review.total+'/10</h3><ul>'+RUBRIC.map(([label,max],i)=>'<li>'+esc(label)+': '+c.review.scores[i]+'/'+max+'</li>').join("")+'</ul><p>'+esc(c.review.feedback)+'</p>':c.resultId?'<button class="lit-review">Импорт рецензии</button><input hidden type="file" class="lit-review-file" accept=".json,application/json">':'');
   list.append(el);
   el.querySelector(".lit-reading").onsubmit=e=>{e.preventDefault();run(()=>{const f=e.currentTarget.elements;save(saveReading(state,c.id,{read:f.read.checked,minutes:Number(f.minutes.value),notes:f.notes.value}));notify("Отметка сохранена");draw()})};
   el.querySelector(".lit-task").onclick=()=>run(()=>download(makeTask(c),"focus-"+c.id+".json"));
   const resultFile=el.querySelector(".lit-result-file");
   el.querySelector(".lit-import").onclick=()=>resultFile.click();
   resultFile.onchange=async()=>{try{const r=await file(resultFile);if(r){save(importFocus(state,c.id,r));notify("Ответы сохранены");draw()}}catch(e){notify(e.message)}finally{resultFile.value=""}};
   const req=el.querySelector(".lit-request");if(req)req.onclick=()=>run(()=>download(reviewRequest(state,c.id),"review-request-"+c.id+".json"));
   const rev=el.querySelector(".lit-review-file");if(rev){el.querySelector(".lit-review").onclick=()=>rev.click();rev.onchange=async()=>{try{const r=await file(rev);if(r){if(r.chapterId!==c.id)throw Error("Рецензия относится к другой главе");save(applyReview(state,r));notify("Рецензия сохранена");draw()}}catch(e){notify(e.message)}finally{rev.value=""}}}
  }
  const start=root.querySelector("#lit-starter");if(start)start.onclick=()=>run(()=>{save(addChapter(state,starter));notify("Первая глава добавлена");draw()});
  root.querySelector("#lit-add").onsubmit=e=>{e.preventDefault();run(()=>{const f=e.currentTarget.elements;const c={id:"chapter-"+crypto.randomUUID(),author:f.author.value.trim(),book:f.book.value.trim(),chapter:f.chapter.value.trim(),questions:f.questions.value.split("\n").map(q=>q.trim()).filter(Boolean)};save(addChapter(state,c));notify("Глава добавлена");draw()})};
  root.querySelector("#lit-backup").onclick=()=>run(()=>{if(broken){if(raw===null||raw===undefined)throw Error("Нет доступных исходных данных");download(raw,"atlas-literature-recovery.json",true)}else download(state,"atlas-literature-backup.json")});
  const restore=root.querySelector("#lit-file");root.querySelector("#lit-restore").onclick=()=>restore.click();
  restore.onchange=async()=>{try{const r=await file(restore);if(!r)return;const next=validateClub(r);if(!confirm("Заменить литературный архив? Сначала сохрани текущую копию."))return;if(raw!==undefined&&localStorage.getItem(KEY)!==raw)throw Error("Данные изменились в другой вкладке");const value=JSON.stringify(next);localStorage.setItem(KEY,value);raw=value;broken=false;state=next;notify("Архив клуба восстановлен");draw()}catch(e){notify(e.message)}finally{restore.value=""}};
 };
 draw();
}
