import {comprehensionCatalog,findComprehension,freshComprehension,comprehensionSummary,comprehensionMode,setComprehensionDraft,submitComprehension} from "./english-comprehension.js";
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const title=kind=>kind==="reading"?"Чтение":"Аудирование";
const link=(text,hash)=>'<a class="button" href="'+esc(hash)+'">'+esc(text)+'</a>';
export function skillMenu(s){
 return '<div class="skill-grid">'+["reading","listening"].map(kind=>{const q=comprehensionSummary(s,kind);return '<section class="skill-tile"><h3>'+title(kind)+'</h3><p>'+q.done+' / '+q.total+' пройдено · '+q.successful+' без ошибок'+(kind==="listening"&&q.fallback?' · '+q.fallback+' в режиме чтения':"")+'</p>'+link("Открыть практику","#skills/english/"+kind)+'</section>';}).join("")+'</div>';
}
export function comprehensionPage(s,id){
 const task=findComprehension(id);
 if(!task){
  if(!["reading","listening"].includes(id))return '<p>Занятие не найдено.</p>'+link("К английскому","#course/english");
  const kind=id,history=s.englishComprehension?.attempts||[];
  return link("‹ Английский","#course/english")+'<h1>'+title(kind)+'</h1><p class="muted">Упражнения приблизительной сложности A1–C1, а не экзаменационная оценка. Выбирай по силам; начни с A1.</p>'+comprehensionCatalog.filter(t=>t.kind===kind).map(t=>{const attempts=history.filter(a=>a.exercise===t.id),last=attempts.at(-1),own=attempts.filter(a=>a.mode===kind).at(-1);return '<section class="card skill-exercise"><small>'+t.level+'</small><h2>'+esc(t.title)+'</h2><p class="muted">'+(own?'Последняя '+title(kind).toLowerCase()+': '+own.correct+' / '+own.total:last?'Пройдено с текстом · не аудирование':"Ещё не выполнено")+' · '+attempts.length+' попыток</p>'+link(s.englishComprehension?.drafts[t.id]?"Продолжить":last?"Повторить":"Начать","#skills/english/"+t.id)+'</section>';}).join("");
 }
 const d=s.englishComprehension?.drafts[id]||freshComprehension(task),listening=task.kind==="listening";
 return link("‹ "+title(task.kind),"#skills/english/"+task.kind)+'<h1>'+esc(task.title)+'</h1><p class="muted">'+task.level+' · '+title(task.kind)+(task.format?' · '+esc(task.format):"")+' · короткие ответы на английском. Программа сравнивает с заданными вариантами, возможные синонимы преподаватель проверит по экспорту.</p>'+
 (listening?'<section class="card"><h2>Прослушай текст</h2><p>Локальный английский синтез речи. Расшифровка скрыта до проверки. Открытие текста переводит всю попытку в режим чтения.</p><div class="row"><button id="skill-play" type="button">Прослушать</button><button id="skill-stop" type="button">Остановить</button><button id="skill-reveal" type="button"'+(d.revealed?' disabled':'')+'>Открыть текст вместо аудио</button></div><p id="skill-audio-status" aria-live="polite">'+(d.revealed?"Режим чтения":d.plays?"Полных прослушиваний: "+d.plays:"Сначала прослушай текст.")+'</p><div id="skill-passage" class="skill-passage"'+(d.revealed?"":" hidden")+'>'+(d.revealed?esc(task.passage):"")+'</div></section>':'<section class="card skill-passage"><h2>Текст</h2><p>'+esc(task.passage)+'</p></section>')+
 '<form id="skill-form">'+task.questions.map((q,i)=>'<fieldset class="card"><legend>'+(i+1)+'. '+esc(q.prompt)+'</legend><label>Краткий ответ<input name="'+q.id+'" maxlength="200" value="'+esc(d.answers[i])+'" autocomplete="off" spellcheck="false"></label></fieldset>').join("")+'<div class="row"><button class="primary" type="submit">Проверить ответы</button>'+link("Сохранить и выйти","#skills/english/"+task.kind)+'</div></form><section id="skill-result" aria-live="polite"></section>';
}
export function bindComprehension({id,root,getState,change,notify,flush}){
 const task=findComprehension(id),form=root.querySelector("#skill-form");if(!task||!form)return ()=>{};
 let alive=true,submitted=false,utterance=null;
 const synth=globalThis.speechSynthesis,play=root.querySelector("#skill-play"),stop=root.querySelector("#skill-stop"),reveal=root.querySelector("#skill-reveal"),status=root.querySelector("#skill-audio-status"),passage=root.querySelector("#skill-passage"),result=root.querySelector("#skill-result");
 const current=()=>getState().englishComprehension?.drafts[id]||freshComprehension(task);
 const draft=(patch={})=>({...current(),answers:task.questions.map(q=>form.elements[q.id].value.slice(0,200)),...patch});
 const save=(patch={})=>{try{return change(s=>setComprehensionDraft(s,id,draft(patch)));}catch(e){notify(e.message);return false;}};
 const say=x=>{if(alive&&status)status.textContent=x;};
 function cancel(){const old=utterance;utterance=null;if(old){old.onend=null;old.onerror=null;synth?.cancel();}if(play)play.disabled=submitted;}
 form.oninput=()=>{if(!submitted)save();};
 if(play){
  play.onclick=()=>{
   if(submitted||utterance)return;
   const voice=synth?.getVoices().find(v=>v.localService===true&&/^en([-_]|$)/i.test(v.lang));
   if(!voice||typeof globalThis.SpeechSynthesisUtterance!=="function"){say("Локальный английский голос не найден. Можно повторить позже или открыть текст; это будет чтение.");return;}
   try{
    synth.cancel();const u=new SpeechSynthesisUtterance(task.passage);utterance=u;u.voice=voice;u.lang=voice.lang;u.rate=task.level==="A1"?.8:task.level==="A2"?.9:1;
    play.disabled=true;say("Воспроизведение локальным голосом.");
    u.onend=()=>{if(!alive||submitted||utterance!==u)return;utterance=null;play.disabled=false;const plays=Math.min(1000,current().plays+1);if(save({plays})){flush();say("Полных прослушиваний: "+plays);}else say("Прослушивание не удалось сохранить.");};
    u.onerror=()=>{if(!alive||utterance!==u)return;utterance=null;play.disabled=false;say("Воспроизведение не завершено. Попробуй снова или открой текст.");};
    synth.speak(u);
   }catch(e){cancel();say("Озвучка недоступна.");}
  };
  stop.onclick=()=>{cancel();say("Остановлено. Незавершённое прослушивание не засчитано.");};
  reveal.onclick=()=>{if(submitted)return;cancel();if(!save({revealed:true}))return;passage.textContent=task.passage;passage.hidden=false;reveal.disabled=true;say("Режим чтения · не засчитывается как аудирование.");flush();};
 }
 form.onsubmit=e=>{
  e.preventDefault();if(submitted)return;
  const d=draft();if(!comprehensionMode(task,d)){notify("Сначала полностью прослушай или открой текст.");return;}
  if(d.answers.some(x=>!x.trim())&&!confirm("Есть пропуски. Сохранить ответы?"))return;
  let attempt;
  try{if(!change(s=>{setComprehensionDraft(s,id,d);attempt=submitComprehension(s,id);}))return;}catch(e){notify(e.message);return;}
  submitted=true;cancel();flush();form.querySelectorAll("input,button").forEach(el=>el.disabled=true);if(play){play.disabled=true;stop.disabled=true;reveal.disabled=true;passage.textContent=task.passage;passage.hidden=false;}
  result.innerHTML='<section class="card"><h2>'+attempt.correct+' / '+attempt.total+' · '+(attempt.mode==="reading-fallback"?"чтение вместо аудио":title(attempt.mode))+'</h2><p class="muted">Самопроверка по коротким ответам, не IELTS band. Другой верный вариант можно разобрать с преподавателем.</p>'+task.questions.map((q,i)=>'<article class="correction-item"><strong>'+esc(q.prompt)+'</strong><p class="'+(attempt.details[i].correct?"good":"bad")+'">Твой ответ: '+esc(attempt.details[i].answer||"Пропуск")+'</p><p>Ответ: '+esc(q.answers[0])+'</p><p class="muted">'+esc(q.explanation)+'</p></article>').join("")+link("К упражнениям","#skills/english/"+task.kind)+' '+link("Повторить","#skills/english/"+id)+'</section>';
  result.scrollIntoView({block:"start"});
 };
 return ()=>{alive=false;cancel();};
}
