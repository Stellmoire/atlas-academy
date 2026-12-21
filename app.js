import {validatePack,validateState,blank,grade,latest,best,mastered,due,nextLesson,dailyPlan,mergeCourses,shuffled,MAX_ATTEMPTS} from "./core.js";
const KEY="atlas-state-v1", app=document.querySelector("#app"), toast=document.querySelector("#toast");
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const button=(label,href,primary=false)=>'<a class="button '+(primary?"primary":"")+'" href="'+esc(href)+'">'+esc(label)+'</a>';
const route=(c,l)=>"#study/"+c.id+"/"+l;
let base=[],courses=[],state=blank(),installPrompt,noticeTimer,clockStart=Date.now(),storageBroken=false;
function notify(msg){toast.textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>toast.textContent="",4500)}
function persist(next=state){
 if(storageBroken){notify("Хранилище недоступно. Сначала экспортируй данные или восстанови копию.");return false}
 try{localStorage.setItem(KEY,JSON.stringify(next));state=next;return true}catch(e){notify("Не удалось сохранить: проверь свободное место или разрешения браузера.");return false}
}
function change(fn){const next=structuredClone(state);fn(next);return persist(next)}
function go(hash){if(location.hash===hash)render();else location.hash=hash}
function header(k,t,d){return '<div class="eyebrow">'+esc(k)+'</div><h1>'+esc(t)+'</h1><p class="muted">'+esc(d)+'</p>'}
function progress(c){return c.lessons.filter(l=>mastered(state,c.id,l.id)).length}
function bar(n,d){return '<div class="bar" role="progressbar" aria-valuenow="'+Math.round(100*n/Math.max(1,d))+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+Math.min(100,100*n/Math.max(1,d))+'%"></span></div>'}
function dateTime(v){return new Date(v).toLocaleString("ru-RU",{dateStyle:"short",timeStyle:"short"})}
function home(){
 const planned=dailyPlan(state,courses), diag=courses.filter(c=>!latest(state,c.id,"diagnostic")), reviews=due(state,courses);
 const total=courses.reduce((a,c)=>a+c.lessons.length,0), done=courses.reduce((a,c)=>a+progress(c),0);
 let html=header("ЛИЧНАЯ АКАДЕМИЯ","Сегодня","Один небольшой шаг за раз. Не нужно открывать все предметы сразу.");
 html+='<div class="card hero"><div class="eyebrow">СЕСТЬ ЗА УЧЁБУ</div>';
 const saved=Object.entries(state.drafts).find(([key,value])=>Object.keys(value).length>0&&courses.some(c=>key===c.id+"/diagnostic"||c.lessons.some(l=>key===c.id+"/"+l.id)));
 if(saved){const [cid,lid]=saved[0].split("/"),c=courses.find(x=>x.id===cid);const l=c.lessons.find(x=>x.id===lid);html+='<h2>Продолжи незавершённое занятие</h2><p>'+esc(c.title)+' · '+esc(l?.title||"Диагностика")+'</p>'+button("Продолжить",route(c,lid),true)}
 else if(diag.length){const c=diag[0];html+='<h2>Диагностика · '+esc(c.title)+'</h2><p>Осталось '+diag.length+' из '+courses.length+' входных проверок. Ответы без подсказок; это не вступительный экзамен.</p>'+button("Начать диагностику",route(c,"diagnostic"),true)}
 else if(reviews.length){const r=reviews[0];html+='<h2>Повтори: '+esc(r.l.title)+'</h2><p>'+esc(r.c.title)+' · закрепление после предыдущей попытки</p>'+button("Повторить",route(r.c,r.l.id),true)}
 else {const c=(planned.find(x=>nextLesson(state,x.course))?.course)||courses.find(x=>nextLesson(state,x));const l=c&&nextLesson(state,c);html+=l?'<h2>'+esc(l.title)+'</h2><p>'+esc(c.title)+' · '+l.minutes+' мин</p>'+button("Продолжить обучение",route(c,l.id),true):'<h2>Стартовые уроки освоены</h2><p>Повторяй материал и экспортируй отчёт. Следующие модули можно импортировать.</p>'}
 html+='</div><div class="grid"><div class="card"><small>Освоено уроков</small><div class="number">'+done+' / '+total+'</div>'+bar(done,total)+'</div><div class="card"><small>Входные проверки</small><div class="number">'+(courses.length-diag.length)+' / '+courses.length+'</div>'+bar(courses.length-diag.length,courses.length)+'</div></div><h2>План на сегодня</h2>';
 if(!planned.length)html+='<div class="card">День отдыха. При желании можно повторить материал.</div>';
 for(const {course:c,minutes} of planned){const l=nextLesson(state,c);const d=latest(state,c.id,"diagnostic");html+='<div class="card row spread"><div><strong>'+esc(c.title)+'</strong><br><small>≈ '+minutes+' мин · '+esc(!d?"Диагностика":l?l.title:"Повторение")+'</small></div>'+button("Открыть",!d?route(c,"diagnostic"):l?route(c,l.id):"#course/"+c.id)+'</div>'}
 html+='<p class="muted">Расписание ориентировочное, рассчитано блоками по 25 минут. '+(state.weeklyMinutes/60).toFixed(1)+' ч/нед. · '+state.studyDays+' учебных дней. '+button("Настроить","#settings")+'</p>';
 return html;
}
function listCourses(){return header("УЧЕБНЫЙ ПЛАН","Дисциплины","Вступительные предметы и навыки будущего программиста.")+'<div class="grid">'+courses.map(c=>'<div class="card"><div class="row"><span class="dot" style="background:'+c.color+'"></span><small>'+esc(c.track)+'</small></div><h2 style="margin-top:12px">'+esc(c.title)+'</h2><p>'+progress(c)+'/'+c.lessons.length+' готовых уроков освоено</p>'+bar(progress(c),c.lessons.length)+button("Открыть курс","#course/"+c.id,true)+'</div>').join("")+'</div>'}
function coursePage(c){
 const a=latest(state,c.id,"diagnostic");
 return header(c.track,c.title,"Готовые уроки и маршрут дальнейшего обучения.")+'<div class="card"><h2>Входная диагностика</h2><p>'+ (a?"Последний результат: "+a.correct+"/"+a.total+". Это ориентир, не прогноз баллов ЦТ и не сертификат CEFR.":"Начни с короткой проверки; незнакомые вопросы можно оставить без ответа.")+'</p>'+button(a?"Повторить диагностику":"Пройти диагностику",route(c,"diagnostic"),true)+'</div><h2>Доступные уроки</h2><div class="card">'+c.lessons.map(l=>'<div class="lesson"><span class="dot" style="background:'+(mastered(state,c.id,l.id)?"#9ad5b2":c.color)+'"></span><div class="label"><strong>'+esc(l.title)+'</strong><br><small>'+l.minutes+' мин · '+(latest(state,c.id,l.id)?"Лучший результат "+best(state,c.id,l.id)+"%":"Не начат")+'</small></div>'+button("Открыть",route(c,l.id))+'</div>').join("")+'</div><h2>Полный маршрут · планируемые темы</h2><div class="card"><p class="muted">Список тем — программа дальнейшей разработки, не готовые лекции.</p><ol>'+c.roadmap.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ol></div>';
}
function study(c,lid){
 const diag=lid==="diagnostic",l=diag?null:c.lessons.find(x=>x.id===lid);if(!diag&&!l)return missing();
 const qs=diag?c.diagnostic:l.questions,key=c.id+"/"+lid,draft=state.drafts[key]||{};
 let html=button("‹ "+c.title,"#course/"+c.id)+header(diag?"ДИАГНОСТИКА":"УРОК",diag?"Входная проверка":l.title,diag?"Не подсматривай. Неизвестный ответ можно оставить пустым.":l.minutes+" мин · теория, пример, практика");
 if(!diag)html+='<article class="card"><h2>Теория</h2><p>'+esc(l.theory)+'</p><h3>Разобранный пример</h3><pre>'+esc(l.example)+'</pre></article>';
 html+='<h2>'+ (diag?"Вопросы":"Самопроверка")+'</h2><form id="quiz">';
 for(const [i,q] of qs.entries()){
  html+='<fieldset class="card"><legend>'+ (i+1)+'. '+esc(q.prompt)+'</legend>';
  if(q.type==="choice")html+=shuffled(q).map(j=>'<label class="option"><input type="radio" name="'+q.id+'" value="'+j+'" '+(draft[q.id]===j?"checked":"")+'><span>'+esc(q.options[j])+'</span></label>').join("");
  else html+='<label><small>Числовой ответ (единицы не вводить)</small><input inputmode="decimal" autocomplete="off" name="'+q.id+'" value="'+esc(draft[q.id])+'" placeholder="Ответ"></label>';
  html+='</fieldset>';
 }
 html+='<div class="row"><button class="primary" type="submit">Проверить ответы</button><button type="button" id="save-exit">Сохранить и выйти</button></div></form><section id="feedback" aria-live="polite"></section>';
 if(l)html+='<h2>Практическая работа · проверка преподавателем</h2><div class="card"><p>'+esc(l.homework)+'</p><label>Решение / код<textarea id="homework" spellcheck="false" placeholder="Напиши решение, объяснение или код…">'+esc(state.homework[key])+'</textarea></label><small>Сохранится в отчёте. Не оценивается автоматически. Балл урока относится только к закрытой проверке.</small></div><h2>Личный конспект</h2><div class="card"><textarea id="notes" placeholder="Что важно запомнить…">'+esc(state.notes[key])+'</textarea></div>';
 return html;
}
function review(){const rs=due(state,courses);return header("ЗАКРЕПЛЕНИЕ","Повторение","После слабой попытки — сразу или через сутки, после успешной — через три дня. Это простые учебные правила, не научно подобранный график.")+(rs.length?rs.map(({c,l,a})=>'<div class="card row spread"><div><strong>'+esc(l.title)+'</strong><br><small>'+esc(c.title)+' · последняя попытка '+a.percent+'%</small></div>'+button("Повторить",route(c,l.id),true)+'</div>').join(""):'<div class="card">Пока нет просроченных повторений. Пройди урок или отдохни.</div>')}
function grades(){const rows=[...state.attempts].reverse();return header("РЕЗУЛЬТАТЫ","Зачётная книжка","Сохраняются все попытки. Порог освоения закрытой проверки — 80%; письменные работы требуют отдельной оценки.")+'<div class="grid">'+courses.map(c=>'<div class="card"><small>'+esc(c.title)+'</small><div class="number">'+progress(c)+'/'+c.lessons.length+'</div>'+bar(progress(c),c.lessons.length)+'</div>').join("")+'</div><h2>Последние попытки</h2>'+(rows.length?rows.slice(0,100).map(a=>{const c=courses.find(x=>x.id===a.course),l=c?.lessons.find(x=>x.id===a.lesson);return '<div class="card row spread"><div><strong>'+esc(c?.title)+' · '+esc(l?.title||"Диагностика")+'</strong><br><small>'+dateTime(a.at)+' · '+Math.round(a.seconds/60)+' мин. (время открытого занятия)</small></div><strong class="'+(a.percent>=80?"good":"")+'">'+a.correct+'/'+a.total+' · '+a.percent+'%</strong></div>'}).join(""):'<div class="card">Попыток пока нет.</div>')+'<p class="muted">Все попытки, включая старые, попадут в экспорт.</p><button id="report" class="primary">Экспорт отчёта JSON</button>'}
function settings(){return header("УПРАВЛЕНИЕ","Сервис","Локальные данные не отправляются на сервер. У браузерного хранения есть ограничения: делай резервные копии.")+'<div class="card"><h2>Расписание</h2><form id="schedule"><label>Часов в неделю<input type="number" min="3" max="35" step="0.5" name="hours" value="'+state.weeklyMinutes/60+'" required></label><label>Учебных дней (с понедельника)<select name="days">'+[3,4,5,6,7].map(d=>'<option '+(state.studyDays===d?"selected":"")+'>'+d+'</option>').join("")+'</select></label><button class="primary">Сохранить</button></form></div><div class="card"><h2>Курсы и данные</h2><p>Импорт нового курса добавляет дисциплину. Новые уроки можно добавлять в существующий курс. Старые задания и ключи не перезаписываются.</p><div class="row"><button id="import-course">Импорт курса</button><button id="report">Экспорт отчёта</button><button id="backup">Резервная копия</button><button id="restore">Восстановить копию</button></div><input hidden type="file" id="file" accept=".json,application/json"></div><div class="card"><h2>Установка</h2><p>В Chrome на Android: меню ⋮ → «Добавить на главный экран» или «Установить приложение». На ПК — значок установки в адресной строке (если доступен). После первого успешного кеширования учебные материалы работают офлайн.</p><p id="offline-state" class="muted"></p><button id="update">Проверить обновления</button></div><div class="card"><h2>Учебные ориентиры</h2><p>Авторские материалы. Программа не является официальным курсом ЦТ; спецификации конкретного года надо сверять отдельно.</p><ul class="source-list"><li><a href="https://adu.by/" target="_blank" rel="noopener noreferrer">Национальный образовательный портал Беларуси</a></li><li><a href="https://e-padruchnik.adu.by/" target="_blank" rel="noopener noreferrer">Электронные школьные учебники</a></li><li><a href="https://rikc.by/" target="_blank" rel="noopener noreferrer">РИКЗ: экзамены и репетиционное тестирование</a></li><li><a href="https://docs.python.org/3/tutorial/" target="_blank" rel="noopener noreferrer">Официальный Python Tutorial</a></li><li><a href="https://www.coe.int/en/web/common-European-framework-reference-languages/table-1-cefr-3.3-common-reference-levels-global-scale" target="_blank" rel="noopener noreferrer">CEFR: уровни английского</a></li></ul></div>'}
function missing(){return header("ATLAS","Раздел не найден","Вернись к списку курсов.")+button("Курсы","#courses")}
function exportFile(type){
 const payload=type==="backup"?{format:"atlas-backup",version:1,exportedAt:Date.now(),state}:{format:"atlas-report",version:1,exportedAt:Date.now(),attempts:state.attempts,homework:state.homework,notes:state.notes,reviewableHomework:courses.flatMap(c=>c.lessons.filter(l=>state.homework[c.id+"/"+l.id]?.trim()).map(l=>({subject:c.title,lesson:l.title,task:l.homework,response:state.homework[c.id+"/"+l.id],status:"manual-review"}))),questionCatalog:courses.flatMap(c=>[...c.diagnostic,...c.lessons.flatMap(l=>l.questions)].map(q=>({course:c.id,...q}))),subjects:courses.map(c=>({id:c.id,title:c.title,mastered:progress(c),available:c.lessons.length,diagnostic:latest(state,c.id,"diagnostic")||null}))};
 const a=document.createElement("a"),url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));a.href=url;a.download="ATLAS-"+type+"-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function bindStudy(c,lid){
 const form=document.querySelector("#quiz");if(!form)return;
 const key=c.id+"/"+lid,qs=lid==="diagnostic"?c.diagnostic:c.lessons.find(x=>x.id===lid).questions;
 const answers=()=>{const out={};for(const q of qs){const v=new FormData(form).get(q.id);if(v!==null&&String(v).trim()!=="")out[q.id]=q.type==="choice"?Number(v):String(v).slice(0,200)}return out};
 const save=()=>change(s=>s.drafts[key]=answers());
 form.addEventListener("input",save);
 document.querySelector("#save-exit").onclick=()=>{if(save())go("#course/"+c.id)};
 form.onsubmit=e=>{
  e.preventDefault();if(state.attempts.length>=MAX_ATTEMPTS){notify("Достигнут предел истории. Экспортируй данные.");return}
  const a=answers();if(Object.keys(a).length<qs.length&&!confirm("Некоторые ответы пустые. Засчитать их как неверные?"))return;
  const g=grade(qs,a), attempt={id:crypto.randomUUID?.()||Date.now()+"-"+Math.random(),course:c.id,lesson:lid,at:Date.now(),seconds:Math.max(0,Math.round((Date.now()-clockStart)/1000)),...g};
  if(!change(s=>{s.attempts.push(attempt);delete s.drafts[key]}))return;
  form.querySelectorAll("input,button").forEach(el=>el.disabled=true);
  const target=document.querySelector("#feedback");target.innerHTML='<div class="card"><h2>Результат: '+g.correct+'/'+g.total+' ('+g.percent+'%)</h2><p>'+esc(lid==="diagnostic"?"Используй этот результат как ориентир: короткий тест не определяет готовность к ЦТ или уровень CEFR.":g.percent>=80?"Закрытая проверка освоена. Выполни письменную практику.":"Разбери ошибки и попробуй снова.")+'</p>'+qs.map((q,i)=>'<div class="divider"></div><p class="'+(g.details[i].correct?"good":"bad")+'">'+(g.details[i].correct?"Верно":"Неверно / нет ответа")+' · '+esc(q.prompt)+'</p><p>Ответ: '+esc(q.type==="choice"?q.options[q.answer]:q.answer)+'</p><p class="muted">'+esc(q.explanation)+'</p>').join("")+'<div class="row"><button id="retry">Повторить</button>'+button("К курсу","#course/"+c.id,true)+'</div></div>';
  document.querySelector("#retry").onclick=()=>render();target.scrollIntoView({block:"start",behavior:"smooth"});
 };
 for(const name of ["homework","notes"]){const el=document.querySelector("#"+name);if(el){el.maxLength=20000;el.oninput=()=>change(s=>s[name][key]=el.value)}}
}
function bindSettings(){
 const form=document.querySelector("#schedule");form.onsubmit=e=>{e.preventDefault();const d=new FormData(form);const m=Math.round(Number(d.get("hours"))*60),days=Number(d.get("days"));if(m<180||m>2100||days<3||days>7)return;if(change(s=>{s.weeklyMinutes=m;s.studyDays=days}))notify("Расписание сохранено")};
 document.querySelector("#backup").onclick=()=>exportFile("backup");
 const f=document.querySelector("#file");let mode;
 for(const [id,m] of [["import-course","course"],["restore","restore"]])document.querySelector("#"+id).onclick=()=>{mode=m;f.click()};
 f.onchange=async()=>{try{const file=f.files[0];if(!file)return;if(file.size>5*1024*1024)throw new Error("Файл больше 5 МБ");const obj=JSON.parse(await file.text());
  if(mode==="course"){const p=validatePack(obj);const merged=mergeCourses(courses,p.courses);const next=structuredClone(state);next.imported=merged.filter(c=>!base.some(b=>b.id===c.id&&JSON.stringify(b)===JSON.stringify(c)));validateState(next,base);if(persist(next)){courses=merged;notify("Курс добавлен");render()}}
  else {if(obj.format!=="atlas-backup"||obj.version!==1)throw new Error("Нужна резервная копия ATLAS");const next=validateState(obj.state,base);if(!confirm("Заменить текущий прогресс и импортированные курсы данными копии? Сначала сохрани текущий архив."))return;
   const before=storageBroken;storageBroken=false;if(persist(next)){courses=mergeCourses(base,state.imported);notify("Копия восстановлена");render()}else storageBroken=before}
 }catch(e){notify(e.message||"Не удалось импортировать")}finally{f.value=""}};
 const offline=document.querySelector("#offline-state");offline.textContent=navigator.serviceWorker?.controller?"Офлайн-кеш подключён.":"Офлайн-кеш пока не активирован; дождись первого успешного запуска.";
 document.querySelector("#update").onclick=async()=>{try{const r=await navigator.serviceWorker?.getRegistration();if(r){await r.update();notify("Проверка обновлений выполнена. Перезагрузи страницу.")}else notify("Офлайн-режим недоступен в этом браузере.")}catch{notify("Нет сети или обновление недоступно")}};
}
function render(){
 const parts=(location.hash.slice(1)||"home").split("/"),[page,cid,lid]=parts;
 document.querySelectorAll("#nav a").forEach(a=>a.setAttribute("aria-current",a.hash==="#"+(page==="course"||page==="study"?"courses":page)?"page":"false"));
 const c=courses.find(x=>x.id===cid);clockStart=Date.now();
 app.innerHTML=(page==="home"?home():page==="courses"?listCourses():page==="course"&&c?coursePage(c):page==="study"&&c?study(c,lid):page==="review"?review():page==="grades"?grades():page==="settings"?settings():missing());
 if(storageBroken)app.insertAdjacentHTML("afterbegin",'<div class="card bad">Локальные данные не удалось прочитать. Не перезаписываем их автоматически. В сервисе можно восстановить копию.</div>');
 if(page==="study"&&c)bindStudy(c,lid);
 if(page==="settings")bindSettings();
 document.querySelector("#report")?.addEventListener("click",()=>exportFile("report"));
 window.scrollTo(0,0);
}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;document.querySelector("#install").hidden=false});
document.querySelector("#install").onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;document.querySelector("#install").hidden=true}};
window.addEventListener("storage",e=>{if(e.key===KEY){storageBroken=true;notify("Прогресс изменён в другой вкладке. Перезагрузи страницу перед продолжением.")}});
(async()=>{
 try{const response=await fetch("./courses.json");if(!response.ok)throw Error("Курсы недоступны");base=validatePack(await response.json()).courses;
  try{const raw=localStorage.getItem(KEY);if(raw)state=validateState(JSON.parse(raw),base)}catch(e){storageBroken=true;state=blank();console.error(e)}
  courses=mergeCourses(base,state.imported);render();window.addEventListener("hashchange",render);
  if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js").catch(e=>console.warn(e));
 }catch(e){app.textContent="Не удалось загрузить учебную программу. Проверь интернет и обнови страницу.";console.error(e)}
})();
