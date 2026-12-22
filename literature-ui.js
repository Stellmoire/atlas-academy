import {RUBRIC,starter,blankClub,validateClub,addChapter,saveReading,makeTask,importFocus,reviewRequest,applyReview,importChapterPack,saveRecall,dailyReading,saveDailyReading,setDailyTarget} from "./literature.js";
import {catalog} from "./literature-catalog.js";
import {chapterGlossary} from "./literature-glossary.js";
import {bundledText,readyTask} from "./literature-texts.js";
const KEY="atlas-literature-v1";
export function dailyHome(){
 try{
  const raw=localStorage.getItem(KEY),s=raw===null?blankClub():validateClub(JSON.parse(raw)),d=dailyReading(s);
  return '<div class="card"><div class="eyebrow">ЛИТЕРАТУРА · КАЖДЫЙ ДЕНЬ</div><h2>Чтение сегодня</h2><p>'+d.today.minutes+' / '+d.target+' мин · минимум '+d.minimum+' мин</p><p class="muted">'+(d.today.targetMet?'Цель выполнена':d.today.minimumMet?'Минимум выполнен; ещё '+d.today.remainingTarget+' мин до цели':'До минимума '+d.today.remainingMinimum+' мин')+' · независимо от графика учёбы</p><a class="button primary" href="#literature">Открыть литературный клуб</a></div>';
 }catch{return '<div class="card"><h2>Литература · каждый день</h2><p>Архив требует проверки.</p><a class="button" href="#literature">Открыть клуб</a></div>'}
}
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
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
 const parsePasted=value=>{if(new TextEncoder().encode(value).length>5*1024*1024)throw Error("JSON больше 5 МБ");return JSON.parse(value)};
 const copy=async(value,name)=>{try{await navigator.clipboard.writeText(JSON.stringify(value,null,2));notify("JSON скопирован")}catch(e){download(value,name);notify("Буфер недоступен: JSON скачан")}};
 const file=async input=>{
  const f=input.files[0];if(!f)return null;if(f.size>5*1024*1024)throw Error("Файл больше 5 МБ");
  return JSON.parse(await f.text());
 };
 const draw=()=>{
  if(location.hash!=="#literature")return;
  const read=state.chapters.filter(c=>c.read),graded=state.chapters.filter(c=>c.review);
  const daily=dailyReading(state),today=daily.today, recent=daily.readingDays;
  const completed=[...new Set(catalog.map(c=>c.book))].filter(book=>catalog.filter(c=>c.book===book).every(c=>read.some(r=>r.id===c.id))).length;
  const measured=state.chapters.reduce((sum,c)=>sum+(c.focusReading?.active??0),0);
  const remaining=catalog.filter(c=>!state.chapters.some(x=>x.id===c.id));
  const recallDue=read.filter(c=>c.readAt&&!c.recall&&Date.now()>=c.readAt+86400000).length;
  const average=graded.length?(graded.reduce((a,c)=>a+c.review.total,0)/graded.length).toFixed(1):"—";
  root.innerHTML='<div class="eyebrow">ХОББИ · СВОБОДНАЯ ПРОГРАММА</div><h1>Русская литература</h1><p class="muted">Читай в FOCUS или на бумаге. Без сроков, задолженностей и обязательных контрольных. Этот клуб не влияет на учебное расписание и зачётку.</p>'+
   '<div class="card hero"><div class="eyebrow">ЕЖЕДНЕВНО · НЕЗАВИСИМО ОТ 2/2</div><h2>Чтение сегодня</h2><div class="number">'+today.minutes+' / '+daily.target+' мин</div><div class="bar" role="progressbar" aria-label="Дневная цель чтения" aria-valuenow="'+Math.min(100,Math.round(today.minutes/daily.target*100))+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+Math.min(100,today.minutes/daily.target*100)+'%"></span></div><p>'+(today.targetMet?'Цель выполнена.':today.minimumMet?'Минимум выполнен. До рекомендуемой цели '+today.remainingTarget+' мин.':'Минимум '+daily.minimum+' мин; осталось '+today.remainingMinimum+' мин. До цели '+today.remainingTarget+' мин.')+'</p><p class="muted">Читай каждый день, даже на работе в перерыв или перед сном. Цель — время чтения, не количество глав. Не нужно наверстывать пропущенные дни.</p><form id="lit-daily"><label>Дата<input type="date" name="date" value="'+today.date+'" max="'+today.date+'" required></label><label>Всего минут чтения за эту дату<input type="number" name="minutes" min="0" max="1440" value="'+today.minutes+'" required></label><button class="primary">Сохранить дневной итог</button><button type="button" id="lit-daily-auto">Убрать ручной итог · учесть FOCUS</button></form><p class="muted">Ручной итог заменяет, а не прибавляет данные FOCUS за дату. Если читала несколько дней, отметь каждый отдельно. Старые суммарные минуты главы сюда не переносятся.</p><details><summary>Настроить дневную цель</summary><form id="lit-target"><label>Рекомендуемая цель, мин (10–120)<input name="target" type="number" min="10" max="120" value="'+daily.target+'" required></label><button>Сохранить цель</button></form></details><h3>Последние 7 календарных дней · минимум '+daily.minimumDays+'/7</h3><div class="lit-days">'+daily.days.map(d=>'<div class="lit-day"><small>'+d.date.slice(8)+'.'+d.date.slice(5,7)+'</small><strong>'+d.minutes+' мин</strong><small>'+(d.targetMet?'Цель':d.minimumMet?'Минимум':d.minutes?'Начато':'—')+'</small></div>').join("")+'</div></div>'+
   '<div class="grid"><div class="card"><small>Прочитано глав</small><div class="number">'+read.length+'</div></div><div class="card"><small>Время · вручную</small><div class="number">'+state.chapters.reduce((a,c)=>a+c.minutes,0)+' мин</div></div><div class="card"><small>Оценка за разбор</small><div class="number">'+average+(graded.length?"/10":"")+'</div><small>Проверено '+graded.length+'</small></div></div>'+
   '<div class="grid"><div class="card"><small>Книги маршрута</small><div class="number">'+completed+'/10</div></div><div class="card"><small>Дней чтения за последние 7 дней</small><div class="number">'+recent+'</div><small>Ориентир: ежедневно</small></div><div class="card"><small>Время FOCUS · активное</small><div class="number">'+Math.round(measured/60000)+' мин</div><small>Не суммируется с ручным учётом</small></div></div>'+
   (recallDue?'<p class="muted">Доступно добровольных повторений: '+recallDue+'</p>':'')+
   (broken?'<div class="card bad">Архив повреждён или недоступен. Сохрани исходный файл и восстанови резервную копию.</div>':'')+
   '<div class="card"><h2>Как заниматься</h2><p>1. Выбери главу из маршрута или добавь свою. 2. Читай в FOCUS, на бумаге или отправь текст главы вместе с вопросами в Reading Lab. 3. Отметь прогресс. 4. Импортируй отчёт FOCUS. 5. Отправь запрос на проверку преподавателю и импортируй рецензию.</p><p class="muted">Ответы открытые, автоматически не оцениваются. Обмен файлами или через явное копирование и вставку JSON. Без отправки данных на сервер.</p><a class="button" href="https://github.com/Stellmoire/focus-android" target="_blank" rel="noopener noreferrer">FOCUS</a></div>'+
   '<div class="card"><h2>Библиотека и дневник</h2>'+(!state.chapters.some(c=>c.id===starter.id)?'<button id="lit-starter" class="primary">Начать: Пиковая дама · глава I</button>':'')+
   (state.chapters.length?'':'<p class="muted">Пока нет глав.</p>')+
   '<div id="lit-chapters"></div></div>'+
   '<div class="card"><h2>Добавить свою главу</h2><form id="lit-add"><label>Автор<input name="author" required maxlength="200"></label><label>Произведение<input name="book" required maxlength="200"></label><label>Глава / рассказ<input name="chapter" required maxlength="200"></label><label>Вопросы по прочитанному (необязательно, каждый с новой строки)<textarea name="questions" maxlength="60000" rows="5"></textarea></label><button class="primary">Добавить в дневник</button></form><div class="row"><button id="lit-pack">Импорт пакета глав и вопросов</button><input hidden type="file" id="lit-pack-file" accept=".json,application/json"></div></div>'+
   '<div class="card"><h2>Маршрут для свободного чтения</h2><p class="muted">16 готовых разборов: вся «Пиковая дама» по главам и итоговые вопросы по девяти другим книгам. Добавляй главы в любом порядке. Вопросы скрыты до раскрытия.</p><form id="lit-catalog"><label>Выбрать произведение или главу<select name="chapter" '+(remaining.length?'':'disabled')+'>'+remaining.map(c=>'<option value="'+esc(c.id)+'">'+esc(c.author+' — '+c.book+' · '+c.chapter)+'</option>').join("")+'</select></label><button '+(remaining.length?'':'disabled')+'>Добавить выбранное</button></form><p><a href="https://rvb.ru/pushkin/01text/06prose/01prose/0866.htm" target="_blank" rel="noopener noreferrer">Пиковая дама · текст в Русской виртуальной библиотеке</a></p><p class="muted">Для всех частей «Пиковой дамы» оригинальный текст уже встроен. Другие произведения пока можно читать по собственному изданию.</p></div>'+
   '<div class="card"><h2>Резервная копия клуба</h2><p>Отдельна от обычного архива ATLAS. Содержит личные заметки и ответы; не публикуй её.</p><div class="row"><button id="lit-backup">Экспорт</button><button id="lit-restore">Восстановить</button></div><input hidden type="file" id="lit-file" accept=".json,application/json"></div>';
  const dailyForm=root.querySelector("#lit-daily");
  dailyForm.elements.date.onchange=()=>{
   const date=dailyForm.elements.date.value;
   const manual=state.dailyLog.find(x=>x.date===date);
   const active=state.chapters.filter(c=>c.focusDay===date).reduce((sum,c)=>sum+(c.focusReading?.active??0),0);
   dailyForm.elements.minutes.value=manual?.minutes??Math.min(1440,Math.floor(active/60000));
  };
  dailyForm.onsubmit=e=>{e.preventDefault();run(()=>{save(saveDailyReading(state,dailyForm.elements.date.value,Number(dailyForm.elements.minutes.value)));notify("Дневной итог сохранён");draw()})};
  root.querySelector("#lit-daily-auto").onclick=()=>run(()=>{save(saveDailyReading(state,dailyForm.elements.date.value,null));notify("Ручной итог удалён");draw()});
  root.querySelector("#lit-target").onsubmit=e=>{e.preventDefault();run(()=>{save(setDailyTarget(state,Number(e.currentTarget.elements.target.value)));notify("Цель сохранена");draw()})};
  const list=root.querySelector("#lit-chapters");
  for(const c of state.chapters){
   const el=document.createElement("section");el.className="card";
   const questions=c.questions.length, built=bundledText(c);
   const recall=c.recall?'<details><summary>Повторение сохранено</summary><p class="preserve">'+esc(c.recall.answer)+'</p></details>':c.readAt&&Date.now()>=c.readAt+86400000?'<details><summary>Добровольное повторение через сутки</summary><form class="lit-recall"><label>Что запомнилось? Какие мотивы и детали можешь восстановить без книги?<textarea name="recall" required maxlength="20000" rows="3"></textarea></label><button>Сохранить воспоминание</button></form></details>':c.readAt?'<p class="muted">Повторение по желанию с '+esc(new Date(c.readAt+86400000).toLocaleString("ru-RU"))+'</p>':'';
   el.innerHTML='<small>'+esc(c.author)+'</small><h3>'+esc(c.book)+' · '+esc(c.chapter)+'</h3><form class="lit-reading"><label class="lit-check"><input type="checkbox" name="read" '+(c.read?'checked':'')+(c.recall?' disabled':'')+'> Прочитано</label><label>Минут чтения всего (вручную)<input type="number" name="minutes" min="0" max="100000" required value="'+c.minutes+'"></label><label>Заметки и цитаты<textarea name="notes" maxlength="20000" rows="3">'+esc(c.notes)+'</textarea></label><button>Сохранить отметку</button></form>'+
    (questions?'<details><summary>Вопросы после чтения ('+questions+')</summary><ol>'+c.questions.map(q=>'<li>'+esc(q)+'</li>').join("")+'</ol></details><div class="row"><button class="lit-task primary">'+(built?'Скачать главу и вопросы для FOCUS':'Задание FOCUS')+'</button><button class="lit-copy">Скопировать задание</button><button class="lit-import">Импорт ответов</button><input hidden type="file" class="lit-result-file" accept=".json,application/json"></div><details><summary>Вставить скопированный отчёт FOCUS</summary><form class="lit-paste-result"><label>JSON из FOCUS<textarea name="json" required rows="3"></textarea></label><button>Импортировать отчёт</button></form></details><details><summary>Настроить чтение в Reading Lab</summary><form class="lit-text">'+(built?'<p class="muted">Оригинал встроен, '+built.text.trim().split(/\s+/).length+' слов · '+chapterGlossary(c.id).length+' словарных статей. Копировать текст не нужно. <a href="'+esc(built.source)+'" target="_blank" rel="noopener noreferrer">Источник</a>.</p><button type="button" class="lit-only-questions">Скачать только вопросы</button>':'<label>Вставь точный текст главы из своего издания<textarea name="text" required maxlength="500000" rows="4"></textarea></label>')+'<label>Режим<select name="mode"><option value="Immersion">Immersion</option><option value="Focus">Focus</option></select></label><label>Темп Focus (слов/мин)<input name="wpm" type="number" min="200" max="550" step="25" value="250" required></label><div class="row"><button name="action" value="download">Скачать текст и вопросы</button><button name="action" value="copy">Скопировать текст и вопросы</button></div></form></details>':'<p class="muted">Вопросы необязательны. Можно просто читать и отмечаться.</p><button class="lit-ask">Запросить вопросы у преподавателя</button>')+
    (c.focusReading?'<p class="muted">FOCUS: '+c.focusReading.words+' / '+c.focusReading.totalWords+' слов · '+Math.round(c.focusReading.active/60000)+' мин активного чтения · '+esc(c.focusReading.mode)+'</p>':'')+
    (c.resultId?'<details><summary>Ответы сохранены</summary>'+c.answers.map(a=>'<p class="preserve"><strong>'+esc(a.prompt)+'</strong><br>'+esc(a.answer)+'</p>').join("")+'</details><button class="lit-request">Запрос на проверку</button>':questions?'<p class="muted">Ответов пока нет.</p>':'')+
    (c.review?'<h3>Оценка преподавателя: '+c.review.total+'/10</h3><ul>'+RUBRIC.map(([label,max],i)=>'<li>'+esc(label)+': '+c.review.scores[i]+'/'+max+'</li>').join("")+'</ul><p class="preserve">'+esc(c.review.feedback)+'</p>':c.resultId?'<button class="lit-review">Импорт рецензии</button><input hidden type="file" class="lit-review-file" accept=".json,application/json"><details><summary>Вставить рецензию JSON</summary><form class="lit-paste-review"><label>Рецензия<textarea name="json" required rows="3"></textarea></label><button>Сохранить рецензию</button></form></details>':'')+recall;
   list.append(el);
   el.querySelector(".lit-reading").onsubmit=e=>{e.preventDefault();run(()=>{const f=e.currentTarget.elements;save(saveReading(state,c.id,{read:c.recall?true:f.read.checked,minutes:Number(f.minutes.value),notes:f.notes.value}));notify("Отметка сохранена");draw()})};
   const task=el.querySelector(".lit-task");if(task)task.onclick=()=>run(()=>download(built?readyTask(c):makeTask(c),"focus-"+c.id+".json"));
   const cp=el.querySelector(".lit-copy");if(cp)cp.onclick=()=>run(()=>copy(built?readyTask(c):makeTask(c),"focus-"+c.id+".json"));
   const text=el.querySelector(".lit-text");if(text)text.onsubmit=e=>{e.preventDefault();run(()=>{const f=e.currentTarget.elements;if(!built&&!f.text.value.trim())throw Error("Вставь текст главы");const opts={mode:f.mode.value,wpm:Number(f.wpm.value)};const p=built?readyTask(c,opts):makeTask(c,{...opts,text:f.text.value}),name="focus-reading-"+c.id+".json";if(e.submitter?.value==="copy")copy(p,name);else download(p,name)})};
   const only=el.querySelector(".lit-only-questions");if(only)only.onclick=()=>run(()=>download(makeTask(c),"focus-questions-"+c.id+".json"));
   const ask=el.querySelector(".lit-ask");if(ask)ask.onclick=()=>run(()=>download({format:"atlas-literature-chapters",version:1,chapters:[{id:c.id,author:c.author,book:c.book,chapter:c.chapter,questions:[]}]},"questions-request-"+c.id+".json"));
   const resultFile=el.querySelector(".lit-result-file");
   if(resultFile){
    el.querySelector(".lit-import").onclick=()=>resultFile.click();
    resultFile.onchange=async()=>{try{const r=await file(resultFile);if(r){save(importFocus(state,c.id,r));notify("Ответы сохранены");draw()}}catch(e){notify(e.message)}finally{resultFile.value=""}};
   }
   const pasteResult=el.querySelector(".lit-paste-result");if(pasteResult)pasteResult.onsubmit=e=>{e.preventDefault();run(()=>{save(importFocus(state,c.id,parsePasted(e.currentTarget.elements.json.value)));notify("Ответы сохранены");draw()})};
   const pasteReview=el.querySelector(".lit-paste-review");if(pasteReview)pasteReview.onsubmit=e=>{e.preventDefault();run(()=>{const r=parsePasted(e.currentTarget.elements.json.value);if(r.chapterId!==c.id)throw Error("Рецензия относится к другой главе");save(applyReview(state,r));notify("Рецензия сохранена");draw()})};
   const recallForm=el.querySelector(".lit-recall");if(recallForm)recallForm.onsubmit=e=>{e.preventDefault();run(()=>{save(saveRecall(state,c.id,e.currentTarget.elements.recall.value));notify("Повторение сохранено");draw()})};
   const req=el.querySelector(".lit-request");if(req)req.onclick=()=>run(()=>download(reviewRequest(state,c.id),"review-request-"+c.id+".json"));
   const rev=el.querySelector(".lit-review-file");if(rev){el.querySelector(".lit-review").onclick=()=>rev.click();rev.onchange=async()=>{try{const r=await file(rev);if(r){if(r.chapterId!==c.id)throw Error("Рецензия относится к другой главе");save(applyReview(state,r));notify("Рецензия сохранена");draw()}}catch(e){notify(e.message)}finally{rev.value=""}}}
  }
  const start=root.querySelector("#lit-starter");if(start)start.onclick=()=>run(()=>{save(addChapter(state,starter));notify("Первая глава добавлена");draw()});
  root.querySelector("#lit-add").onsubmit=e=>{e.preventDefault();run(()=>{const f=e.currentTarget.elements;const c={id:"chapter-"+crypto.randomUUID(),author:f.author.value.trim(),book:f.book.value.trim(),chapter:f.chapter.value.trim(),questions:f.questions.value.split("\n").map(q=>q.trim()).filter(Boolean)};save(addChapter(state,c));notify("Глава добавлена");draw()})};
  root.querySelector("#lit-catalog").onsubmit=e=>{e.preventDefault();run(()=>{const c=remaining.find(x=>x.id===e.currentTarget.elements.chapter.value);if(!c)throw Error("Выбери главу");save(addChapter(state,c));notify("Глава добавлена");draw()})};
  const pack=root.querySelector("#lit-pack-file");root.querySelector("#lit-pack").onclick=()=>pack.click();
  pack.onchange=async()=>{try{const r=await file(pack);if(r){save(importChapterPack(state,r));notify("Пакет глав импортирован");draw()}}catch(e){notify(e.message)}finally{pack.value=""}};
  root.querySelector("#lit-backup").onclick=()=>run(()=>{if(broken){if(raw===null||raw===undefined)throw Error("Нет доступных исходных данных");download(raw,"atlas-literature-recovery.json",true)}else download(state,"atlas-literature-backup.json")});
  const restore=root.querySelector("#lit-file");root.querySelector("#lit-restore").onclick=()=>restore.click();
  restore.onchange=async()=>{try{const r=await file(restore);if(!r)return;const next=validateClub(r);if(!confirm("Заменить литературный архив? Сначала сохрани текущую копию."))return;if(raw!==undefined&&localStorage.getItem(KEY)!==raw)throw Error("Данные изменились в другой вкладке");const value=JSON.stringify(next);localStorage.setItem(KEY,value);raw=value;broken=false;state=next;notify("Архив клуба восстановлен");draw()}catch(e){notify(e.message)}finally{restore.value=""}};
 };
 draw();
}
