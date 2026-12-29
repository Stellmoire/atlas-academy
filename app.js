import {chatTopics,chatTopic,chatTask,createChatSession,buildChatBrief,applyChatReview,learnerText} from "./english-chat.js";
import {productionCatalog,findProduction,productionKey,productionKinds,productionStatus,productionStatusLabels,saveProduction,submitProduction} from "./english-production.js";
import {englishStudyRoute} from "./english-study-route.js";
import {skillMenu,comprehensionPage,bindComprehension} from "./english-comprehension-ui.js";
import {correctionLabels} from "./corrections.js";
import {vocabularyCards,vocabularyGroups,vocabularyQueue,recordWord,checkWord,allVocabularyCards} from "./english-vocabulary.js";
import {createStudyClock,emptyTime,mergeTime,timeFor,dayStudyTime,formatStudyTime,timeGuidance} from "./study-time.js";
import {buildReport} from "./reports.js";
import {foundationRecommendations} from "./foundation-route.js";
import {bindFoundationDemo,bindListening} from "./foundation-demos.js";
import {curriculumGroups,lessonAction,sessionForDate,afterCheckAction,courseProgress,ensureDailySession,localDay,needsRevision,reviewStatus,optionalCourseAction} from "./learning-plan.js";
import {bindSameRouteNavigation} from "./navigation.js";
import {mathRecommendations} from "./math-route.js";
import {bindMathDemo} from "./math-demos.js";
import {dueMathRecall,finishMathRecall} from "./math-review.js";
import {mountLiterature,dailyHome} from "./literature-ui.js";
import {diagnosticStages,diagnosticStage,isDiagnostic,diagnosticSummary,pendingDiagnostic} from "./diagnostics.js";
import {shiftDay,validateShift} from "./schedule.js";
import {evidence,access,stepFor,gaps,parseStage,questionSet,applyTeacherReviews} from "./mastery.js";
import {validatePack,validateState,blank,grade,latest,best,mastered,due,nextLesson,dailyPlan,mergeCourses,shuffled,MAX_ATTEMPTS} from "./core.js";
const KEY="atlas-state-v1", app=document.querySelector("#app"), toast=document.querySelector("#toast");
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const button=(label,href,primary=false)=>'<a class="button '+(primary?"primary":"")+'" href="'+esc(href)+'">'+esc(label)+'</a>';
const route=(c,l)=>"#study/"+c.id+"/"+l;
const theoryRoute=(c,l)=>"#theory/"+c.id+"/"+l;
let textbook={},base=[],courses=[],state=blank(),installPrompt,noticeTimer,clockStart=Date.now(),storageBroken=false;
function notify(msg){toast.textContent=msg;clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>toast.textContent="",4500)}
function persist(next=state){
 if(storageBroken){notify("Хранилище недоступно. Сначала экспортируй данные или восстанови копию.");return false}
 try{localStorage.setItem(KEY,JSON.stringify(next));state=next;return true}catch(e){notify("Не удалось сохранить: проверь свободное место или разрешения браузера.");return false}
}
function change(fn){const next=structuredClone(state);fn(next);return persist(next)}
let lessonClock=null,timingCourse=null,manualStudyPause=false,pendingTime={},lastTimeSave=0;
const inForeground=()=>!storageBroken&&document.visibilityState==="visible"&&document.hasFocus();
function collectTime(cid,day,delta){
 pendingTime[cid]??={};pendingTime[cid][day]=mergeTime(pendingTime[cid][day],delta);
}
function flushStudyTime(){
 if(storageBroken||!Object.keys(pendingTime).length)return;
 const pending=pendingTime;
 if(change(s=>{s.studyTime??={};for(const [cid,days] of Object.entries(pending)){s.studyTime[cid]??={};for(const [day,v] of Object.entries(days))s.studyTime[cid][day]=mergeTime(s.studyTime[cid][day],v);}})){pendingTime={};lastTimeSave=Date.now();}
}
function currentTime(cid,date=new Date()){
 return mergeTime(timeFor(state,cid,date),pendingTime[cid]?.[localDay(date)]);
}
function showStudyClock(){
 const root=document.querySelector("#study-clock");if(!root||!lessonClock||!timingCourse)return;
 const value=currentTime(timingCourse.id),status=lessonClock.status(Date.now()),target=dailyPlan(state,courses).find(x=>x.course.id===timingCourse.id)?.minutes;
 root.querySelector(".study-time-value").textContent=formatStudyTime(value.activeMs);
 root.querySelector(".study-foreground-value").textContent=formatStudyTime(value.foregroundMs);
 root.querySelector(".study-clock-status").textContent=storageBroken?"Учёт остановлен: перезагрузи страницу":({active:"Учёт активен",manual:"Пауза вручную",away:"Пауза: приложение не в фокусе",idle:"Пауза: нет действий"})[status];
 root.querySelector(".study-clock-toggle").textContent=manualStudyPause?"Продолжить учёт":"Пауза";
 const hint=root.querySelector(".study-time-hint");
 if(target){const g=timeGuidance(value.activeMs,target);hint.textContent=g.reached?"Ориентир на сегодня достигнут. Можно закончить или продолжить по желанию.":"Ориентир "+target+" мин · осталось примерно "+g.remainingMinutes+" мин активной работы. Это не лимит."}else hint.textContent="Свободное занятие · без обязательного лимита.";
}
function sampleStudy({activity=false,save=false,away=false}={}){
 if(!lessonClock)return;
 lessonClock.update(Date.now(),{foreground:!away&&inForeground(),paused:manualStudyPause,activity});
 if(save||Date.now()-lastTimeSave>=15000)flushStudyTime();
 showStudyClock();
}
function endStudyClock(){sampleStudy({save:true,away:true});lessonClock=null;timingCourse=null;}
function mountStudyClock(c){
 timingCourse=c;lessonClock=createStudyClock({now:Date.now(),foreground:inForeground(),paused:manualStudyPause,onDelta:(day,delta)=>collectTime(c.id,day,delta)});
 app.insertAdjacentHTML("afterbegin",'<section id="study-clock" class="card study-clock"><div class="study-clock-top"><span class="study-clock-status muted"></span><button type="button" class="study-clock-toggle">Пауза</button></div><div class="study-clock-values"><div><small>Активное время сегодня · оценка</small><strong class="study-time-value"></strong></div><div><small>Учебные экраны в фокусе</small><strong class="study-foreground-value"></strong></div></div><p class="study-time-hint muted"></p><small>Без действий 3 минуты — автоматическая пауза. При чтении без действий учёт приблизительный. Действия возобновляют учёт, ручная пауза в открытом приложении — только по кнопке. Время не влияет на оценки.</small></section>');
 const toggle=document.querySelector(".study-clock-toggle");toggle.onclick=()=>{sampleStudy();manualStudyPause=!manualStudyPause;sampleStudy({activity:!manualStudyPause,save:true});};
 showStudyClock();
}
function studyTimeSummary(c,minutes){
 const x=timeFor(state,c.id),g=minutes?timeGuidance(x.activeMs,minutes):null,measured=!!state.studyTime?.[c.id]?.[localDay(new Date())];
 return '<div class="study-time-summary"><p><strong>'+(measured?formatStudyTime(x.activeMs):"Пока нет замеров")+'</strong> · активная работа сегодня (оценка)<br><small>'+(measured?formatStudyTime(x.foregroundMs)+' на учебных экранах в фокусе':"Старые попытки не пересчитываются")+'</small></p>'+(!g?'<p class="muted">Свободное занятие · без обязательного лимита.</p>':g.reached?'<p class="muted">Ориентир достигнут. Можно закончить; незавершённые этапы останутся доступными.</p>':'<p class="muted">До ориентира ≈ '+g.remainingMinutes+' мин активной работы. Не обязательный лимит.</p>')+'</div>';
}
function go(hash){if(location.hash===hash)render();else location.hash=hash}
function header(k,t,d){return '<div class="eyebrow">'+esc(k)+'</div><h1>'+esc(t)+'</h1><p class="muted">'+esc(d)+'</p>'}
function progress(c){return c.lessons.filter(l=>evidence(state,c,l).closed).length}
function verified(c){return c.lessons.filter(l=>evidence(state,c,l).ready).length}
function phaseName(e){return ({practice:"Практика не закрыта",homework:"Нужна письменная работа / исправление",control:"Практика пройдена · контрольная доступна",waiting:"Ожидает проверки через сутки",retention:"Отложенная проверка доступна",teacher:"Проверки пройдены · ждёт преподавателя",closed:"Тема закрыта",unavailable:"Контрольные ещё не готовы"})[e.phase]}
function actionHref(c,a){return a.kind==="theory"?theoryRoute(c,a.id):a.kind==="written"?"#written/"+c.id+"/"+a.id:route(c,a.id)}
function actionFor(c,l){const a=lessonAction(state,c,l);return '<div class="lesson-action">'+(a.kind==="locked"?'<small>'+esc(a.label)+'</small>':button(a.label,actionHref(c,a)))+(a.reason||a.dueAt?'<small>'+esc(a.dueAt?"Проверка с "+dateTime(a.dueAt):a.reason)+'</small>':"")+'</div>'}
function progressPanel(c,p=courseProgress(state,c)){
 const revisions=c.lessons.filter(l=>needsRevision(state,c,l)).length,accepted=p.written-p.reviewPending,pending=p.reviewPending-revisions;
 const stages=[["Практика",p.practiced],["Контрольные",p.controlled],["Отложенные проверки",p.retained],["Зачтено",p.closed]];
 return '<div class="course-progress"><div class="progress-stages">'+stages.map(([label,n])=>'<div class="progress-stage'+(n>0?" has-progress":"")+(p.total>0&&n===p.total?" is-complete":"")+'"><div class="progress-stage-line"><span>'+label+'</span><strong>'+n+' / '+p.total+'</strong></div><div class="bar" role="progressbar" aria-label="'+label+'" aria-valuenow="'+n+'" aria-valuemin="0" aria-valuemax="'+p.total+'"><span style="width:'+Math.min(100,100*n/Math.max(1,p.total))+'%"></span></div></div>').join("")+'</div><div class="written-summary"><div class="written-summary-line"><span>Письменные работы</span><strong>'+accepted+' из '+p.written+' принято</strong></div>'+(p.written?'<div class="written-statuses">'+(revisions?'<span class="revision-status">'+revisions+' требуют исправления</span>':"")+(pending?'<span>'+pending+' ожидают проверки</span>':"")+(p.reviewPending===0?'<span class="good">Все сохранённые работы приняты</span>':"")+'</div>':'<small>Работ пока нет</small>')+'</div></div>';
}
function lessonStages(e){return '<div class="stage-strip">'+[["Практика",e.practiced],["Работа",e.written],["Контроль",e.controlled],["Через сутки",e.retained],["Зачёт",e.closed]].map(([label,done])=>'<span class="'+(done?"stage-done":"stage-pending")+'">'+(done?"✓ ":"○ ")+label+'</span>').join("")+'</div>'}
function guidedSession(c,session=sessionForDate(state,c,courses)){
 const first=session.items[0],extra=first?null:optionalCourseAction(state,c),total=session.rows.reduce((a,x)=>a+x.minutes,0);
 const wait=session.upcoming[0];
 return '<section class="card hero guided-session"><div class="eyebrow">'+(session.scheduled?"ПЛАН НА СЕГОДНЯ":"СВОБОДНОЕ ЗАНЯТИЕ")+'</div><h2>'+esc(first?.title||(session.kind==="day-done"?"План на сегодня выполнен":session.kind==="complete"?"Все самостоятельные проверки пройдены":"На сегодня нет доступных этапов"))+'</h2>'+
 '<p>'+session.completed+' / '+session.rows.length+' этапов выполнено · расчётный объём '+total+' мин (ориентир '+session.minutes+' мин)</p>'+studyTimeSummary(c,session.scheduled?session.minutes:null)+
 (first?button(first.label,actionHref(c,first),true):extra?'<div class="optional-study"><small>ДОПОЛНИТЕЛЬНО · ПО ЖЕЛАНИЮ</small><strong>'+esc(extra.title)+'</strong><p>Обязательный план не увеличится. Можно продолжить сейчас или в следующий учебный день.</p>'+button("Продолжить обучение · "+extra.label,actionHref(c,extra),true)+'</div>':'<p>Сейчас нет доступного учебного этапа. Можно повторить теорию или вернуться в следующий учебный день.</p>')+
 (session.rows.length?'<ol class="session-steps">'+session.rows.map(x=>'<li><span class="step-index">'+(x.done?"✓":x.blocked?"–":"○")+'</span><div><strong>'+esc(x.title)+'</strong><small>'+esc(x.stage==="practice"?"Практика и письменная работа":x.stage==="control"?"Контрольная":x.stage==="retention"?"Проверка через сутки":x.stage==="revision"?"Исправление письменной работы":"Диагностика")+' · '+(x.done?"выполнено":x.blocked?x.stage==="control"?"после своей практики и работы":"ожидает условия":"в плане")+'</small></div><small>'+x.minutes+' мин</small></li>').join("")+'</ol>':"")+
 (wait?'<p class="muted">Ближайшая отложенная проверка: '+esc(wait.title)+' · '+esc(dateTime(wait.dueAt))+' ('+session.upcoming.length+' ожидают). У каждой темы свой срок.</p>':"")+
 '<p class="muted session-note">План фиксируется на день. Контрольные доступны независимо по изученным темам. Зачёт требует отложенной проверки и принятой письменной работы.</p></section>';
}
function bar(n,d){return '<div class="bar" role="progressbar" aria-valuenow="'+Math.round(100*n/Math.max(1,d))+'" aria-valuemin="0" aria-valuemax="100"><span style="width:'+Math.min(100,100*n/Math.max(1,d))+'%"></span></div>'}
function dateTime(v){return new Date(v).toLocaleString("ru-RU",{dateStyle:"short",timeStyle:"short"})}
function home(){
 const planned=dailyPlan(state,courses),shift=state.scheduleMode==="shift",cycle=shift?shiftDay(state.shiftAnchor):null,off=!planned.length,diag=courses.filter(c=>pendingDiagnostic(state,c));
 const diagTotal=courses.reduce((a,c)=>a+diagnosticStages(c).length,0),diagDone=courses.reduce((a,c)=>a+diagnosticSummary(state,c).filter(b=>b.completed).length,0);
 const total=courses.reduce((a,c)=>a+c.lessons.length,0),done=courses.reduce((a,c)=>a+progress(c),0),passed=courses.reduce((a,c)=>a+verified(c),0);
 let html=header("ЛИЧНАЯ АКАДЕМИЯ","Сегодня","Один шаг за раз. Сначала знание, потом продвижение.");
 html+='<div class="card hero"><div class="eyebrow">СЛЕДУЮЩЕЕ ЗАНЯТИЕ</div>';
 const saved=Object.entries(state.drafts).find(([key,value])=>{
  if(!Object.keys(value).length)return false;const [cid,id]=key.split("/"),c=courses.find(x=>x.id===cid);if(!c||!planned.some(x=>x.course.id===c.id))return false;
  if(isDiagnostic(c,id))return !pendingDiagnostic(state,c)||!latest(state,c.id,id);const p=parseStage(id),l=c.lessons.find(x=>x.id===p.id);return l&&access(state,c,l,p.stage).ok;
 });
 const options=planned.map(x=>x.course).map(c=>({c,step:sessionForDate(state,c,courses).items[0]})).filter(x=>x.step);
 if(off){html+=shift&&cycle===null&&!state.dayOverrides?.[localDay(new Date())]?'<h2>Настрой график 2/2</h2><p>Укажи дату первого из двух выходных. Рабочие дни будут свободны.</p>'+button("Настроить","#settings",true):'<h2>Сегодня нет обязательных занятий</h2><p>Обязательных занятий нет. Отложенные проверки дождутся выходного.</p>'}
 else if(saved){const [cid,id]=saved[0].split("/"),c=courses.find(x=>x.id===cid);html+='<h2>Продолжи незавершённое занятие</h2><p>'+esc(c.title)+'</p>'+button("Продолжить",route(c,id),true)}
 else if(options.length&&pendingDiagnostic(state,options[0].c)){const c=options[0].c,block=pendingDiagnostic(state,c);html+='<h2>Диагностика · '+esc(c.title)+'</h2><p>'+esc(block.title)+' · осталось '+(diagTotal-diagDone)+' тематических блоков. Не угадывай: пропуск лучше случайного ответа.</p>'+button("Начать диагностику",route(c,block.id),true)}
 else if(options.length){const {c,step}=options[0];html+='<h2>'+esc(step.title)+'</h2><p>'+esc(c.title)+' · '+esc(step.label)+'</p>'+button(step.label,actionHref(c,step),true)}
 else html+='<h2>Нет доступного следующего этапа</h2><p>Проверь расписание отложенных работ и статус проверки преподавателем. Не нужно проходить тесты ради количества.</p>'+button("Контроль пробелов","#review",true);
 html+='</div><div class="card study-time-summary"><small>Активная работа сегодня · оценка</small><div class="study-time-home-value">'+(Object.keys(state.studyTime||{}).some(cid=>state.studyTime[cid]?.[localDay(new Date())])?formatStudyTime(dayStudyTime(state).activeMs):"Пока нет замеров")+'</div><small>'+formatStudyTime(dayStudyTime(state).foregroundMs)+' на учебных экранах в фокусе · без учёта фонового времени</small></div><div class="grid"><div class="card"><small>Практика пройдена</small><div class="number">'+courses.reduce((a,c)=>a+courseProgress(state,c).practiced,0)+' / '+total+'</div>'+bar(courses.reduce((a,c)=>a+courseProgress(state,c).practiced,0),total)+'</div><div class="card"><small>Самостоятельные проверки пройдены</small><div class="number">'+passed+' / '+total+'</div>'+bar(passed,total)+'</div><div class="card"><small>Входные проверки</small><div class="number">'+diagDone+' / '+diagTotal+'</div>'+bar(diagDone,diagTotal)+'</div></div><h2>План на сегодня</h2>';
 if(!planned.length)html+='<div class="card">Нет обязательных занятий.</div>';
 for(const {course:c,minutes} of planned){const st=sessionForDate(state,c,courses).items[0];html+='<div class="card row spread"><div><strong>'+esc(c.title)+'</strong><br><small>≈ '+minutes+' мин · '+esc(st?st.title+" · "+st.label:"План выполнен или этапы ожидают проверки")+'</small></div>'+(st?button("Начать занятие",actionHref(c,st),true):button("План занятия","#course/"+c.id))+'</div>'}
 return html+dailyHome()+'<p class="muted">'+(shift?"График 2/2 · "+state.shiftMinutes+" мин в выходной · в среднем "+(state.shiftMinutes*3.5/60).toLocaleString("ru-RU",{maximumFractionDigits:2})+" ч/нед.":"Недельный план · "+(state.weeklyMinutes/60).toFixed(1)+" ч/нед. · "+state.studyDays+" дней.")+' '+button("Настроить","#settings")+'</p>';
}
function listCourses(){return header("УЧЕБНЫЙ ПЛАН","Дисциплины","Вступительные предметы и навыки будущего программиста.")+'<div class="grid">'+courses.map(c=>'<div class="card"><div class="row"><span class="dot" style="background:'+c.color+'"></span><small>'+esc(c.track)+'</small></div><h2 style="margin-top:12px">'+esc(c.title)+'</h2><p>'+courseProgress(state,c).practiced+'/'+c.lessons.length+' практик пройдено · '+progress(c)+' зачтено</p>'+bar(courseProgress(state,c).practiced,c.lessons.length)+button("Открыть курс","#course/"+c.id,true)+'</div>').join("")+'</div>'}
function diagnosticPanel(c){
 const rows=diagnosticSummary(state,c),pending=pendingDiagnostic(state,c);
 const count=rows.filter(b=>b.completed).length;
 return '<details class="card course-fold diagnostic-fold"'+(pending?" open":"")+'><summary><span><strong>Входная диагностика</strong><small>'+(pending?"В процессе":"Завершена")+' · '+count+'/'+rows.length+' блоков</small></span></summary><p>'+count+' / '+rows.length+' блоков. Первые попытки сохраняются как исходный уровень. Пропуски и догадки учитываются отдельно. Четыре вопроса — сигнал, не доказательство владения всей темой.</p>'+rows.map(b=>{
 const label=b.completed&&pending?"Блок сохранён":b.completed?(b.status==="strong"?"В проверенных навыках пробелов не обнаружено":b.status==="review"?"Нужно повторение":"Начать с объяснения"):"Не начат";
 return '<div class="lesson"><div class="label"><strong>'+esc(b.title)+'</strong><br><small>'+esc(label)+'</small>'+(b.completed&&!pending?'<br><small>'+b.confidentCorrect+'/'+b.total+' без отмеченной догадки · ошибок '+b.wrong+' · пропусков '+b.blank+' · не знаю '+(b.unknown||0)+' · догадок '+b.guessed+'</small>':'')+(b.completed&&!pending&&b.status!=="strong"?'<p class="muted">'+esc(b.remedy)+'</p>':'')+(b.completed&&!pending?'<details><summary>Разбор первой попытки</summary>'+diagnosticStages(c).find(x=>x.id===b.id).questions.map(q=>{const a=state.attempts.find(a=>a.course===c.id&&a.lesson===b.id),d=a.details.find(d=>d.id===q.id);return '<p class="'+(d.correct?"good":"bad")+'">'+esc(q.prompt)+' · '+(d.answer===null?"Пропуск":d.answer==="-"?"Не знаю":d.correct?"Верно":"Ошибка")+(a.guessIds?.includes(q.id)?" · неуверенный ответ":"")+'</p><p>Твой ответ: '+esc(d.answer===null?"Пропуск":d.answer==="-"?"Не знаю":q.type==="choice"?q.options[d.answer]:d.answer)+'</p><p>Правильный ответ: '+esc(q.type==="choice"?q.options[q.answer]:q.answer)+'</p><p class="muted">'+esc(q.explanation)+'</p>'}).join("")+'</details>':'')+'</div>'+(b.completed&&pending?"":button(b.completed?"Повторить":"Открыть",route(c,b.id)))+'</div>';
 }).join("")+(pending?'<p class="muted">Уроки откроются после всех блоков этого предмета, независимо от баллов.</p>':'<p class="good">Диагностика завершена. Можно начать занятия.</p>')+'</details>';
}
function mathRoutePanel(c){
 if(c.id!=="math"||pendingDiagnostic(state,c))return "";
 const rec=mathRecommendations(state,c);if(!rec.length)return "";
 return '<details class="card course-fold"><summary><span><strong>Карта пробелов</strong><small>'+rec.length+' направлений · рекомендации диагностики</small></span></summary><p class="muted">Это приоритеты для тренировки, не освобождение от зачёта. Конкретный следующий шаг уже показан наверху.</p>'+rec.map(b=>{const ls=b.lessonIds.map(id=>c.lessons.find(l=>l.id===id)).filter(Boolean);return '<div class="lesson"><div class="label"><strong>'+esc(b.title)+'</strong><br><small>'+esc(b.remedy)+' · '+ls.filter(l=>evidence(state,c,l).practiced).length+'/'+ls.length+' практик пройдено · '+ls.filter(l=>evidence(state,c,l).ready).length+'/'+ls.length+' самостоятельно проверено</small><p class="muted">'+ls.map(l=>esc(l.title)+(evidence(state,c,l).ready?" (проверено)":evidence(state,c,l).practiced?" (практика пройдена)":" (предстоит)")).join(" · ")+'</p></div></div>'}).join("")+'</details>';
}
function reviewQueue(c){
 const pending=c.lessons.filter(l=>{const e=evidence(state,c,l);return e.written&&!e.approved});
 if(!pending.length)return "";
 return '<details class="card course-fold"><summary><span><strong>Письменные работы</strong><small>'+pending.length+' требуют проверки или исправления</small></span></summary>'+pending.map(l=>{const r=state.teacherReviews?.[c.id+"/"+l.id];return '<div class="lesson"><div class="label"><strong>'+esc(l.title)+'</strong><br><small>'+ esc(reviewStatus(state,c,l))+'</small>'+(r?'<p class="muted preserve">'+esc(r.feedback)+'</p>':"")+'</div>'+button(needsRevision(state,c,l)?"Исправить работу":"Открыть работу","#written/"+c.id+"/"+l.id)+'</div>'}).join("")+'<p class="muted">Для проверки экспортируй отчёт и передай преподавателю, затем импортируй файл проверки в сервисе.</p>'+button("Сервис","#settings")+'</details>';
}
function foundationPanel(c){
 if(!["physics","english"].includes(c.id)||pendingDiagnostic(state,c))return "";
 const rec=foundationRecommendations(state,c);
 const note=c.id==="physics"?"Начинаем с наблюдений, единиц и чтения формул. Математические действия объясняются на месте.":"Сначала пробелы A1–A2, затем B1. Входные ответы — ориентир, не подтверждение CEFR. Можно изучать выбранную тему без автоматического зачёта предыдущих.";
 return '<details class="card course-fold"><summary><span><strong>Персональный маршрут</strong><small>'+esc(note)+'</small></span></summary>'+rec.map(b=>'<div class="lesson"><div class="label"><strong>'+esc(b.title)+'</strong><p class="muted">'+esc(b.reason)+'</p><p>'+b.lessonIds.map(id=>c.lessons.find(l=>l.id===id)).filter(Boolean).map(l=>esc(l.title)+(evidence(state,c,l).practiced?" (практика пройдена)":"")).join(" · ")+'</p></div></div>').join("")+'</details>';
}
function coursePage(c){
 const session=sessionForDate(state,c,courses),current=(session.items[0]||optionalCourseAction(state,c))?.lessonId;
 return header(c.track,c.title,"Следующий шаг, учебная программа и результаты.")+
 '<div class="row"><button id="subject-report" type="button">Экспорт предмета для преподавателя</button><small class="muted">Только этот предмет · JSON</small></div>'+progressPanel(c)+
 guidedSession(c,session)+reviewQueue(c)+diagnosticPanel(c)+mathRoutePanel(c)+foundationPanel(c)+(c.id==="english"?englishExtras()+correctionJournal(c):"")+'<h2>Учебная программа</h2>'+
 curriculumGroups(c).map(g=>'<details class="card course-fold curriculum-group"'+(g.lessons.some(l=>l.id===current)||!["math","physics","english"].includes(c.id)?" open":"")+'><summary><span><strong>'+esc(g.title)+'</strong><small>'+g.lessons.filter(l=>evidence(state,c,l).practiced).length+' / '+g.lessons.length+' практик пройдено</small></span></summary>'+g.lessons.map(l=>{
 const e=evidence(state,c,l),key=c.id+"/"+l.id,feedback=state.teacherReviews?.[key];
 return '<div class="lesson curriculum-lesson'+(l.id===current?" current-lesson":"")+'"><span class="dot" style="background:'+(e.closed?"#9ad5b2":e.controlled?"#e8c287":e.practiced?c.color:"#566070")+'"></span><div class="label"><strong>'+esc(l.title)+'</strong><br><small>'+esc(phaseName(e))+' · '+l.minutes+' мин'+(l.id===current?" · следующий шаг":"")+'</small>'+lessonStages(e)+(feedback?'<p class="muted">'+esc(feedback.feedback)+'</p>':"")+'</div>'+actionFor(c,l)+'</div>';
 }).join("")+'</details>').join("")+
 '<details class="card course-fold"><summary><span><strong>Дальнейшая программа</strong><small>Планируемые темы, ещё не готовые лекции</small></span></summary><ol>'+c.roadmap.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ol></details>';
}
function renderTextbook(l){
 const t=textbook[l.id];
 if(!t)return '<article class="card"><span class="badge">Краткая версия · расширенная глава ещё готовится</span><h2>Теория</h2><p>'+esc(l.theory)+'</p><h3>Разобранный пример</h3><pre>'+esc(l.example)+'</pre></article>';
 return '<article class="card textbook"><div class="eyebrow">РАЗВЁРНУТАЯ ГЛАВА</div><h2>Цель занятия</h2><p>'+esc(t.goal)+'</p>'+t.sections.map(([title,body])=>'<section><h3>'+esc(title)+'</h3><p class="preserve">'+esc(body)+'</p></section>').join("")+'</article>'+
 (t.demo?'<section class="card"><h2>Попробуй сама</h2><div id="demo" data-demo="'+esc(t.demo)+'"></div></section>':"")+(t.listening?'<section class="card"><h2>Аудирование · тренировка</h2><div id="listening" data-text="'+esc(t.listening)+'"></div></section>':"")+
 '<section class="card"><h2>Пошаговые примеры</h2>'+t.examples.map(([title,body],i)=>'<details '+(i===0?"open":"")+'><summary>'+esc(title)+'</summary><pre>'+esc(body)+'</pre></details>').join("")+'</section><section class="card"><h2>Типичные ошибки</h2><ul>'+t.mistakes.map(x=>'<li>'+esc(x)+'</li>').join("")+'</ul><h3>Проверь себя устно</h3><p>'+esc(t.recall)+'</p></section>';
}
function bindDemo(){
 bindListening(document.querySelector("#listening"));const d=document.querySelector("#demo");if(!d)return;
 if(bindFoundationDemo(d))return;
 if(bindMathDemo(d))return;
 if(d.dataset.demo==="fraction"){
  d.innerHTML='<label>Всего равных частей <input id="den" type="range" min="2" max="12" value="8"></label><label>Выбрано частей <input id="num" type="range" min="0" max="8" value="3"></label><div id="demo-out" aria-live="polite"></div>';
  const den=d.querySelector("#den"),num=d.querySelector("#num"),out=d.querySelector("#demo-out");
  const draw=()=>{num.max=den.value;num.value=Math.min(+num.value,+den.value);out.innerHTML='<div class="fraction-strip">'+Array.from({length:+den.value},(_,i)=>'<span class="'+(i<+num.value?"filled":"")+'"></span>').join("")+'</div><p>'+num.value+'/'+den.value+' ≈ '+(+num.value/+den.value).toLocaleString("ru-RU",{maximumFractionDigits:4})+'</p>'};den.oninput=num.oninput=draw;draw();
 }else if(d.dataset.demo==="number-line"){
  d.innerHTML='<label>Начальная точка <input id="line-start" type="range" min="-10" max="10" value="-3"></label><label>Изменение <input id="line-delta" type="range" min="-10" max="10" value="5"></label><div id="demo-out" aria-live="polite"></div>';
  const a=d.querySelector("#line-start"),b=d.querySelector("#line-delta"),out=d.querySelector("#demo-out");const draw=()=>{const x=+a.value,y=x+Number(b.value),step=10;out.innerHTML='<svg viewBox="0 0 430 84" width="100%" role="img" aria-label="Числовая прямая"><line x1="15" y1="45" x2="415" y2="45" stroke="currentColor"/>'+Array.from({length:41},(_,i)=>'<line x1="'+(15+i*step)+'" x2="'+(15+i*step)+'" y1="40" y2="50" stroke="currentColor"/>'+((i%5===0)?'<text x="'+(15+i*step)+'" y="67" text-anchor="middle" fill="currentColor" font-size="10">'+(i-20)+'</text>':"")).join("")+'<line x1="'+(215+x*step)+'" x2="'+(215+y*step)+'" y1="26" y2="26" stroke="#9ad5b2" stroke-width="3"/><circle cx="'+(215+x*step)+'" cy="26" r="4" fill="currentColor"/><circle cx="'+(215+y*step)+'" cy="26" r="5" fill="#9ad5b2"/></svg><p>'+x+' + ('+b.value+') = '+y+'</p>'};a.oninput=b.oninput=draw;draw();
 }else if(d.dataset.demo==="speed"){
  d.innerHTML='<label>Скорость, км/ч <input id="kmh" type="range" min="0" max="144" step="9" value="72"></label><div id="demo-out" aria-live="polite"></div>';
  const r=d.querySelector("#kmh"),out=d.querySelector("#demo-out");const draw=()=>{out.textContent=r.value+" км/ч ÷ 3,6 = "+(+r.value/3.6).toLocaleString("ru-RU",{maximumFractionDigits:2})+" м/с"};r.oninput=draw;draw();
 }else if(d.dataset.demo==="binary"){
  d.innerHTML='<div class="row">'+[8,4,2,1].map(n=>'<button type="button" class="bit" data-weight="'+n+'" aria-pressed="false">0 · '+n+'</button>').join("")+'</div><p id="demo-out" aria-live="polite"></p>';
  const bs=[...d.querySelectorAll(".bit")],out=d.querySelector("#demo-out");const draw=()=>{const v=bs.map(b=>b.getAttribute("aria-pressed")==="true"?1:0);out.textContent=v.join("")+"₂ = "+v.reduce((sum,x,i)=>sum+x*Number(bs[i].dataset.weight),0)+"₁₀"};bs.forEach(b=>b.onclick=()=>{const on=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",String(on));b.textContent=(on?"1":"0")+" · "+b.dataset.weight;draw()});draw();
 }
}

function theoryPage(c,lid){const l=c.lessons.find(x=>x.id===lid);if(!l||!access(state,c,l,"practice").ok)return missing();const key=c.id+"/"+l.id,e=evidence(state,c,l),r=state.teacherReviews?.[key];return button("‹ "+c.title,"#course/"+c.id)+header("ТЕОРИЯ · БЕЗ ИЗМЕНЕНИЯ ОЦЕНКИ",l.title,"Повторение главы не сбрасывает контрольную или отложенную проверку.")+renderTextbook(l)+'<details class="card course-fold"><summary><span><strong>Мой конспект и работа</strong><small>Сохранённые материалы</small></span></summary><label>Личный конспект<textarea id="notes" maxlength="20000">'+esc(state.notes[key])+'</textarea></label>'+(e.written?'<p class="preserve">'+esc(state.homework[key])+'</p>':"")+(r?'<p>'+esc(r.feedback)+'</p>':"")+(e.practiced?button("Открыть письменную работу","#written/"+c.id+"/"+l.id):"")+'</details>';}
function correctionView(r){
 return '<p class="preserve">'+esc(r.feedback)+'</p><details class="review-original"><summary>Исходный ответ преподавателю</summary><p class="preserve">'+esc(r.response)+'</p></details>'+
 (r.corrections?.length?'<div class="correction-list">'+r.corrections.map(x=>'<article class="correction-item"><small>'+esc(correctionLabels[x.category])+'</small><div class="correction-pair"><div><small>Было</small><del>'+esc(x.original)+'</del></div><div><small>Стало</small><ins>'+esc(x.corrected)+'</ins></div></div><p>'+esc(x.explanation)+'</p></article>').join("")+'</div>':"")+
 (r.correctedText?'<details class="review-corrected" open><summary>Исправленный вариант целиком</summary><p class="preserve">'+esc(r.correctedText)+'</p></details>':"");
}
function reviewHistory(key){
 const rows=state.teacherReviewHistory?.[key]||[];
 return rows.length?'<details class="card course-fold"><summary>История проверок · '+rows.length+'</summary>'+[...rows].reverse().map(r=>'<details class="review-history-entry"><summary>'+esc(dateTime(r.at))+' · '+(r.status==="accepted"?"Принято":"На доработку")+'</summary>'+correctionView(r)+'</details>').join("")+'</details>':"";
}
function correctionJournal(c){
 const reviewed=[...c.lessons,...(c.id==="english"?productionCatalog:[])].filter(l=>state.teacherReviews?.[c.id+"/"+l.id]);
 if(!reviewed.length)return "";
 return '<details class="card course-fold"><summary><span><strong>Журнал исправлений</strong><small>'+reviewed.length+' проверенных работ · включая принятые</small></span></summary>'+reviewed.map(l=>{const key=c.id+"/"+l.id,r=state.teacherReviews[key];return '<div class="lesson"><div class="label"><strong>'+esc(l.title)+'</strong><p class="muted">'+esc(findProduction(l.id)&&c.id==="english"?productionStatusLabels[productionStatus(state,l)]:reviewStatus(state,c,l))+' · '+(r.corrections?.length||0)+' исправлений · '+(state.teacherReviewHistory?.[key]?.length||0)+' предыдущих проверок</p></div>'+button("Разобрать исправления",(findProduction(l.id)&&c.id==="english"?"#production/":"#written/")+c.id+"/"+l.id)+'</div>';}).join("")+'</details>';
}
function englishRoutePanel(c){
 const session=sessionForDate(state,c,courses),p=englishStudyRoute(state,session.minutes);
 return '<section class="card"><div class="eyebrow">МАРШРУТ ЯЗЫКОВОЙ ПРАКТИКИ</div><h2>'+p.minutes+' мин · гибкий ориентир</h2><p class="muted">Альтернативный маршрут, а не ещё один обязательный план. Время входит в общий учёт английского. Галочка означает, что сегодня была практика, не зачёт навыка.</p><ol class="session-steps">'+p.slots.map(x=>'<li><span class="step-index">'+(x.done?"✓":"○")+'</span><div><strong>'+esc(x.title)+'</strong><small>'+esc(x.detail)+' · '+x.minutes+' мин</small></div>'+button(x.done?"Повторить":"Открыть",x.href)+'</li>').join("")+'</ol>'+(p.next?button("Начать / продолжить маршрут",p.next.href,true):'<p class="good">Сегодня попробованы все четыре направления.</p>')+'</section>';
}
function productionMenu(){
 return '<div class="skill-grid">'+Object.entries(productionKinds).filter(([kind])=>!kind.startsWith("ielts-")&&kind!=="speaking").map(([kind,title])=>{const tasks=productionCatalog.filter(t=>t.kind===kind),accepted=tasks.filter(t=>productionStatus(state,t)==="accepted").length;return '<section class="skill-tile"><h3>'+esc(title)+'</h3><p>'+accepted+' / '+tasks.length+' принято преподавателем</p>'+button("Открыть практику","#production/english/"+kind)+'</section>';}).join("")+'</div>';
}
function productionPage(id){
 const t=findProduction(id);
 if(!t){
  if(!Object.hasOwn(productionKinds,id||""))return missing();
  return button("‹ Английский","#course/english")+header("АНГЛИЙСКИЙ",productionKinds[id],"Самостоятельный письменный ответ. Автоматической оценки открытого текста нет.")+productionCatalog.filter(x=>x.kind===id).map(x=>'<section class="card"><small>'+x.level+'</small><h2>'+esc(x.title)+'</h2><p>'+esc(x.focus)+'</p><p class="muted">'+esc(productionStatusLabels[productionStatus(state,x)])+'</p>'+button("Открыть","#production/english/"+x.id)+'</section>').join("");
 }
 const key=productionKey(id),x=state.englishProduction?.[id],r=state.teacherReviews?.[key],sub=x?.submission;
 return button("‹ "+productionKinds[t.kind],"#production/english/"+t.kind)+header("АНГЛИЙСКИЙ · "+t.level,t.title,"Пиши своими словами. Черновик сохраняется локально; отправка фиксирует версию для преподавателя.")+
 '<section class="card"><h2>Задание</h2><p class="preserve">'+esc(t.task)+'</p><p class="muted">Цель: '+esc(t.focus)+'</p></section>'+(chatTopic(id)?'<section class="card"><h2>Занятие с преподавателем</h2><p>Обсуди эту тему в ChatGPT, а не с таймером. Самостоятельный письменный ответ ниже остаётся дополнительной практикой.</p>'+button("Перейти к диалогу","#teacher/english/"+id,true)+'</section>':"")+rehearsalPanel(t)+
 (r?'<section class="card"><h2>Замечания преподавателя</h2><p class="muted">'+esc(r.response===sub?.response?(r.status==="accepted"?"Принято":"На доработку"):"Замечания к предыдущей отправленной версии")+'</p>'+correctionView(r)+'</section>':"")+reviewHistory(key)+
 '<section class="card"><label>Твой ответ<textarea id="production-answer" maxlength="20000" spellcheck="false">'+esc(x?.draft||"")+'</textarea></label><p id="production-word-count" class="muted">'+wordCount(x?.draft||"")+' слов'+(t.minWords?' · ориентир от '+t.minWords:"")+'</p><p id="production-status" class="muted">'+esc(productionStatusLabels[productionStatus(state,t)])+'</p><button id="production-submit" type="button" class="primary">Сохранить версию для проверки</button><p class="muted">После сохранения экспортируй английский и передай преподавателю. Если изменишь ответ, отправь новую версию.</p></section>'+
 (sub?'<details class="card course-fold"><summary>Последняя отправленная версия</summary><p class="preserve">'+esc(sub.response)+'</p></details>':"")+
 (r?.response===sub?.response&&sub?'<details class="card course-fold"><summary>Учебный пример · не единственный правильный вариант</summary><p class="preserve">'+esc(t.example)+'</p></details>':"");
}
function bindProduction(id){
 const t=findProduction(id),el=document.querySelector("#production-answer"),btn=document.querySelector("#production-submit"),status=document.querySelector("#production-status");if(!t||!el||!btn)return;
 cleanupRehearsal=bindRehearsal(t);const count=document.querySelector("#production-word-count");
 el.oninput=()=>{if(count)count.textContent=wordCount(el.value)+" слов"+(t.minWords?" · ориентир от "+t.minWords:"");try{if(change(s=>saveProduction(s,id,el.value)))status.textContent=productionStatusLabels[productionStatus(state,t)];}catch(e){notify(e.message)}};
 btn.onclick=()=>{try{let fresh=false;if(change(s=>{fresh=submitProduction(s,id,el.value); })){sampleStudy({save:true});notify(fresh?"Версия сохранена для преподавателя":"Эта версия уже сохранена");render();}}catch(e){notify(e.message)}};
}

function examPanel(){
 return '<section class="card"><div class="eyebrow">IELTS · ПОДГОТОВКА</div><h2>Знакомство с форматом экзамена</h2><p>Учебные мини-задания, не официальный пробный экзамен и не прогноз band. Academic и General Training различаются чтением и письмом; Listening и Speaking общие.</p><div class="skill-grid"><div class="skill-tile"><h3>Reading</h3><p>Информация в тексте, True / False / Not Given.</p>'+button("B2 · чтение","#skills/english/r-b2-library")+' '+button("C1 · чтение","#skills/english/r-c1-evidence")+'</div><div class="skill-tile"><h3>Listening</h3><p>Заполнение заметок по локальной озвучке.</p>'+button("B2 · аудирование","#skills/english/l-b2-research")+' '+button("C1 · аудирование","#skills/english/l-c1-policy")+'</div><div class="skill-tile"><h3>Writing</h3><p>Academic: Task 1 от 150 слов, Task 2 от 250. General Training: письмо и эссе.</p>'+button("Открыть задания","#production/english/ielts-writing")+'</div><div class="skill-tile"><h3>Speaking</h3><p>Три части. Общение с преподавателем в ChatGPT. Таймер только для экзаменационной подготовки.</p>'+button("Занятие с преподавателем","#teacher/english/ep-ielts-speaking-1")+'</div></div><details><summary>Как будем оценивать</summary><p>Writing: выполнение задания, связность, словарь, грамматический диапазон и точность. Speaking: беглость и связность, словарь, грамматика, произношение. По письменному ответу нельзя оценить произношение и реальную беглость. Без проверенного аудио балл Speaking не выставляется.</p><p><a href="https://ielts.org/take-a-test/test-types/ielts-academic-test" target="_blank" rel="noopener noreferrer">Официальный формат IELTS</a> · <a href="https://ielts.org/take-a-test/preparation-resources/sample-test-questions/academic-test" target="_blank" rel="noopener noreferrer">Официальные образцы</a></p></details></section>';
}
function rehearsalPanel(t){
 if(!t.seconds||!t.kind.startsWith("ielts-"))return "";
 return '<section class="card rehearsal"><h2>'+(t.kind.includes("speaking")?"Репетиция вслух · по желанию":"Экзаменационный ориентир")+'</h2><p class="muted">'+(t.kind.includes("speaking")?"Необязательный экзаменационный таймер. Основной разговор проходит в ChatGPT.":"Таймер добровольный, ответ можно сохранить после его окончания.")+'</p>'+(t.prepare?'<button type="button" id="rehearsal-prepare">Подготовка · '+t.prepare+' с</button>':"")+'<div class="rehearsal-clock" id="rehearsal-clock" aria-live="off"></div><div class="row"><button id="rehearsal-start" type="button">Начать '+(t.kind.includes("speaking")?"ответ":"таймер")+'</button><button id="rehearsal-pause" type="button">Пауза</button><button id="rehearsal-reset" type="button">Сброс</button></div><p id="rehearsal-status" class="muted" aria-live="polite"></p></section>';
}
let cleanupRehearsal=()=>{};
function bindRehearsal(t){
 const clock=document.querySelector("#rehearsal-clock");if(!clock)return ()=>{};
 const start=document.querySelector("#rehearsal-start"),pause=document.querySelector("#rehearsal-pause"),reset=document.querySelector("#rehearsal-reset"),prep=document.querySelector("#rehearsal-prepare"),status=document.querySelector("#rehearsal-status");
 let phase="answer",remaining=t.seconds*1000,deadline=null,interval=null;
 function show(){const n=Math.max(0,Math.ceil(remaining/1000));clock.textContent=Math.floor(n/60)+":"+String(n%60).padStart(2,"0");}
 function halt(){if(deadline!==null)remaining=Math.max(0,deadline-performance.now());deadline=null;if(interval!==null)clearInterval(interval);interval=null;show();}
 function tick(){if(deadline===null)return;remaining=Math.max(0,deadline-performance.now());show();if(!remaining){halt();status.textContent=phase==="prepare"?"Подготовка закончилась. Начни ответ, когда будешь готова.":"Ориентир достигнут. Можно спокойно закончить ответ.";}}
 function run(next){if(deadline!==null&&phase===next)return;if(phase!==next||remaining<=0){halt();phase=next;remaining=(next==="prepare"?t.prepare:t.seconds)*1000;}deadline=performance.now()+remaining;status.textContent=next==="prepare"?"Подготовка":"Время ответа";if(interval!==null)clearInterval(interval);interval=setInterval(tick,200);show();}
 start.onclick=()=>run("answer");if(prep)prep.onclick=()=>run("prepare");pause.onclick=()=>{halt();status.textContent="Пауза";};reset.onclick=()=>{halt();phase="answer";remaining=t.seconds*1000;status.textContent="Сброшено";show();};
 const away=()=>{if(document.hidden&&deadline!==null){halt();status.textContent="Пауза: приложение не видно.";}};document.addEventListener("visibilitychange",away);show();return ()=>{halt();document.removeEventListener("visibilitychange",away);};
}
function wordCount(value){return (String(value).trim().match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)||[]).length;}

function teacherChatCard(){
 const rows=Object.values(state.englishChats||{}),done=rows.filter(x=>x.result).length;
 return '<section class="skill-tile teacher-chat-card"><h3>Занятие с преподавателем · ChatGPT</h3><p>Живой диалог в чате, сначала текстом. Голос — только по твоему желанию.</p><p>'+done+' проверенных занятий · '+(rows.length-done)+' открытых</p>'+button("Выбрать тему","#teacher/english",true)+'</section>';
}
function teacherPage(id){
 const session=state.englishChats?.[id],topic=chatTopic(id);
 if(session){
  const t=chatTopic(session.topicId),r=session.result;
  return button("‹ Занятия с преподавателем","#teacher/english")+header("АНГЛИЙСКИЙ · "+t.level,t.title,session.mode==="text"?"Текстовый диалог в ChatGPT":"Голосовой диалог в ChatGPT · по желанию")+
 '<section class="card"><h2>Тема</h2><p class="preserve">'+esc(chatTask(t))+'</p><p class="muted">Цель: '+esc(t.focus)+'</p></section>'+
 (!r?'<section class="card"><h2>Перенеси занятие в чат</h2><p>Скачай задание и прикрепи JSON в разговоре с преподавателем. Общайтесь там; после завершения попроси файл проверки atlas-conversation-review. Ничего не отправляется автоматически.</p><div class="row"><button id="chat-export" class="primary">Скачать задание JSON</button><button id="chat-copy">Копировать задание</button><a class="button" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">Открыть ChatGPT</a></div><p>Верни файл проверки через импорт ниже.</p><button id="chat-import">Импорт результата занятия</button><input id="chat-file" type="file" accept=".json,application/json" hidden></section>':
 '<section class="card"><h2>Разбор занятия</h2><p class="muted">Импортировано из чата · '+esc(dateTime(r.completedAt))+' · '+(session.mode==="text"?"письменная речь, не Speaking band":"голосовое занятие по отчёту преподавателя; аудио не хранится")+'</p>'+correctionView({...r,response:learnerText(r.turns)})+'</section><section class="card"><h2>Диалог</h2>'+r.turns.map(turn=>'<div class="chat-turn"><small>'+ (turn.role==="teacher"?"Преподаватель":"Ты")+'</small><p class="preserve">'+esc(turn.text)+'</p></div>').join("")+'</section><section class="card"><h2>Новая лексика</h2>'+r.vocabulary.map(v=>'<div class="vocab-reference"><strong>'+esc(v.word)+'</strong> — '+esc(v.meaning)+'<p>'+esc(v.example)+'</p></div>').join("")+button("Повторить слова","#vocab/english")+'</section>');
 }
 const topics=topic?[topic]:chatTopics,rows=Object.values(state.englishChats||{}).sort((a,b)=>b.createdAt-a.createdAt);
 return button("‹ Английский","#course/english")+header("АНГЛИЙСКИЙ","Занятие с преподавателем","Выбери тему. Диалог проходит в ChatGPT; ATLAS хранит задание, проверку и лексику. Голос необязателен.")+
 '<section class="card"><h2>Новое занятие</h2><label>Тема<select id="chat-topic">'+topics.map(t=>'<option value="'+esc(t.id)+'">'+esc(t.level+" · "+t.title)+'</option>').join("")+'</select></label><label>Формат<select id="chat-mode"><option value="text">Письменный диалог</option><option value="voice">Голосовой диалог (по желанию)</option></select></label><button id="chat-create" class="primary">Подготовить занятие</button>'+(topic?button("Все темы","#teacher/english"):"")+'</section>'+
 '<section class="card"><h2>История занятий</h2>'+(rows.length?rows.map(x=>'<div class="lesson"><div class="label"><strong>'+esc(chatTopic(x.topicId).title)+'</strong><p class="muted">'+esc(dateTime(x.createdAt))+' · '+(x.mode==="text"?"Текст":"Голос")+' · '+(x.result?"Проверено":"Ожидает результата")+'</p></div>'+button("Открыть","#teacher/english/"+x.id)+'</div>').join(""):'<p class="muted">Пока нет занятий.</p>')+'</section>';
}
function downloadChatBrief(session){
 const payload=buildChatBrief(session),a=document.createElement("a"),url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));
 a.href=url;a.download="ATLAS-conversation-"+session.id+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function bindTeacherPage(id){
 const create=document.querySelector("#chat-create"),session=state.englishChats?.[id];
 if(create)create.onclick=()=>{try{const sid=crypto.randomUUID?.()||"session-"+Date.now()+"-"+Math.random().toString(36).slice(2);if(change(s=>createChatSession(s,document.querySelector("#chat-topic").value,document.querySelector("#chat-mode").value,sid)))go("#teacher/english/"+sid)}catch(e){notify(e.message)}};
 if(!session||session.result)return;
 document.querySelector("#chat-export").onclick=()=>downloadChatBrief(session);
 document.querySelector("#chat-copy").onclick=async()=>{try{await navigator.clipboard.writeText(JSON.stringify(buildChatBrief(session),null,2));notify("Задание скопировано")}catch(e){notify("Копирование недоступно. Скачай JSON.")}};
 const f=document.querySelector("#chat-file");document.querySelector("#chat-import").onclick=()=>f.click();
 f.onchange=async()=>{try{const file=f.files[0];if(!file)return;if(file.size>5*1024*1024)throw Error("Файл больше 5 МБ");const obj=JSON.parse(await file.text());if(obj.sessionId!==id)throw Error("Файл относится к другому занятию");const next=applyChatReview(state,obj);if(persist(next)){notify("Занятие сохранено");render()}}catch(e){notify(e.message)}finally{f.value=""}};
}

function englishExtras(){
 const q=vocabularyQueue(state),c=courses.find(c=>c.id==="english");
 return englishRoutePanel(c)+'<section class="card"><h2>Языковая практика</h2><p>Грамматика — только часть курса. Словарь: ввод слов по памяти, устойчивые выражения и интервальное повторение.</p><p><strong>'+q.seen+' / '+q.total+'</strong> изучено · '+q.due.length+' к повторению · '+q.learned+' закрепляются (3 успешных проверки подряд)</p>'+button("Словарь и повторение","#vocab/english",true)+'<p class="muted">Дополнительно к дневному плану. Чтение и аудирование — самостоятельные короткие ответы.</p>'+skillMenu(state)+teacherChatCard()+productionMenu()+'<p class="muted">Общение с преподавателем проходит в ChatGPT. Уровни ориентировочные; это не полный IELTS-курс.</p></section>'+examPanel();
}
let vocabGroup="all";
function vocabularyPage(c){
 const q=vocabularyQueue(state,vocabGroup),cards=allVocabularyCards(state),groups=[...vocabularyGroups,...(cards.some(c=>c.group==="teacher-chat")?[{id:"teacher-chat",title:"Из наших занятий"}]:[])];
 return button("‹ "+c.title,"#course/english")+header("АНГЛИЙСКИЙ · СЛОВАРЬ","Активный словарь","Вспоминай изученное английское выражение самостоятельно, не выбирая из вариантов. Другие правильные переводы здесь не оцениваются. Ошибки не влияют на зачёт курса.")+
 '<section class="card"><label>Тема<select id="vocab-group"><option value="all"'+(vocabGroup==="all"?" selected":"")+'>Все темы</option>'+groups.map(g=>'<option value="'+g.id+'"'+(vocabGroup===g.id?" selected":"")+'>'+esc(g.title)+'</option>').join("")+'</select></label><p>'+q.seen+' / '+q.total+' начато · '+q.due.length+' к повторению · '+q.learned+' закрепляются</p></section><section id="vocab-card" class="card"></section><details class="card course-fold"><summary>Словарь темы · справочник</summary>'+cards.filter(x=>vocabGroup==="all"||x.group===vocabGroup).map(x=>'<div class="vocab-reference"><strong>'+esc(x.word)+'</strong> — '+esc(x.meaning)+'<p class="muted">'+esc(x.example)+'</p></div>').join("")+'</details>';
}
function bindVocabulary(){
 const group=document.querySelector("#vocab-group"),root=document.querySelector("#vocab-card");
 group.onchange=()=>{vocabGroup=group.value;render()};
 function draw(){
  const q=vocabularyQueue(state,vocabGroup),c=q.next;
  if(!c){root.innerHTML='<h2>На сегодня достаточно</h2><p>В этой теме нет новых слов или слов к повторению. Можно выбрать другую тему.</p>';return;}
  const fresh=!state.englishVocabulary?.[c.id];
  root.innerHTML='<small class="muted">'+(fresh?"НОВОЕ СЛОВО":"ПОВТОРЕНИЕ")+'</small><h2>'+esc(c.meaning)+'</h2><div id="vocab-example"></div><div id="vocab-action"></div>';
  const example=root.querySelector("#vocab-example"),action=root.querySelector("#vocab-action");
  function showRecall(){
   example.innerHTML="";action.innerHTML='<form id="vocab-form"><label>Введи английское слово или выражение<input name="word" maxlength="160" autocomplete="off" spellcheck="false"></label><div class="row"><button class="primary">Проверить</button><button type="button" id="vocab-unknown">Не помню</button></div></form>';
   const form=action.querySelector("form");
   function finish(answer){
    const ok=checkWord(c,answer);
    try{if(!change(s=>recordWord(s,c.id,answer)))return;}catch(e){notify(e.message);return;}
    sampleStudy({save:true});
    const v=state.englishVocabulary[c.id];
    example.innerHTML='<p><strong>'+esc(c.word)+'</strong> — '+esc(c.meaning)+'</p><p>'+esc(c.example)+'</p>';
    action.innerHTML='<p class="'+(ok?"good":"muted")+'">'+(ok?"Верно.":"Твой ответ: "+esc(answer||"Не помню")+". Повторим через 10 минут.")+'</p><p class="muted">Следующая проверка: '+esc(dateTime(v.dueAt))+'</p><button id="vocab-next" class="primary">Следующее слово</button>';
    action.querySelector("#vocab-next").onclick=()=>render();
   }
   form.onsubmit=e=>{e.preventDefault();const answer=form.elements.word.value.trim();if(!answer){notify("Введи ответ или выбери «Не помню»");return;}finish(answer);};
   action.querySelector("#vocab-unknown").onclick=()=>finish("");
   form.elements.word.focus();
  }
  if(fresh){example.innerHTML='<p class="vocab-word">'+esc(c.word)+'</p><p>'+esc(c.example)+'</p>';action.innerHTML='<button class="primary" id="vocab-recall">Скрыть и вспомнить</button>';action.querySelector("#vocab-recall").onclick=showRecall;}else showRecall();
 }
 draw();
}

function writtenPage(c,lid){
 const l=c.lessons.find(x=>x.id===lid);if(!l||!access(state,c,l,"practice").ok)return missing();
 const key=c.id+"/"+l.id,e=evidence(state,c,l),r=state.teacherReviews?.[key];if(!e.practiced)return study(c,l.id);
 return button("‹ "+c.title,"#course/"+c.id)+header("ПИСЬМЕННАЯ РАБОТА",l.title,"Запиши решение своими словами. Ответ сохраняется локально. Изменение принятой работы отменяет её прежнее принятие.")+
 (r?'<section class="card"><h2>Замечания преподавателя</h2><p class="muted">'+esc(e.approved?"Работа принята":reviewStatus(state,c,l))+'</p>'+correctionView(r)+button("Открыть объяснение",theoryRoute(c,l.id))+'</section>':"")+reviewHistory(key)+'<section class="card"><h2>Задание</h2><p>'+esc(l.homework)+'</p><label>Решение / код<textarea id="homework" maxlength="20000" spellcheck="false">'+esc(state.homework[key])+'</textarea></label><button id="finish-written" class="primary">Сохранить работу и продолжить</button></section>'+button("Повторить теорию",theoryRoute(c,l.id));
}
function study(c,lid){
 const diagnostic=diagnosticStage(c,lid),diag=!!diagnostic,stage=parseStage(lid),l=diag?null:c.lessons.find(x=>x.id===stage.id);if(!diag&&!l)return missing();
 if(l){const gate=access(state,c,l,stage.stage);if(!gate.ok)return header(c.title,"Этап пока закрыт",gate.reason)+button("Вернуться к курсу","#course/"+c.id,true)}
 if(diag&&pendingDiagnostic(state,c)&&latest(state,c.id,lid))return header(c.title,"Блок уже пройден","Разбор и повтор будут доступны после остальных блоков этого предмета.")+button("К курсу","#course/"+c.id,true);
 const qs=questionSet(c,lid),key=c.id+"/"+lid,draft=state.drafts[key]||{},practice=!diag&&stage.stage==="practice";
 let html=button("‹ "+c.title,"#course/"+c.id)+header(diag?"ДИАГНОСТИКА":practice?"УРОК":stage.stage==="control"?"КОНТРОЛЬНАЯ":"ПРОВЕРКА ЧЕРЕЗ СУТКИ",diag?diagnostic.title:l.title,diag?"Не подсматривай. Если не знаешь ответ, выбери «Не знаю / не помню» или оставь поле пустым. Если отвечаешь неуверенно, отметь догадку.":practice?l.minutes+" мин ориентировочно · теория, примеры, практика":"Реши без учебника и подсказок. Все ответы должны быть верны.");
 if(practice)html+='<div class="study-sequence"><span class="active">1 · Теория</span><span>2 · Практика</span><span>3 · Письменная работа</span><span>4 · Контроль</span><span>5 · Повтор</span></div>'+renderTextbook(l);
 html+='<h2>'+ (diag?"Вопросы":practice?"Самопроверка":"Независимые задания")+'</h2><form id="quiz">';
 for(const [i,q] of qs.entries()){
  html+='<fieldset class="card"><legend>'+ (i+1)+'. '+esc(q.prompt)+'</legend>';
  if(q.type==="choice")html+=shuffled(q,state.attempts.filter(a=>a.course===c.id&&a.lesson===lid).length).map(j=>'<label class="option"><input type="radio" name="'+q.id+'" value="'+j+'" '+(draft[q.id]===j?"checked":"")+'><span>'+esc(q.options[j])+'</span></label>').join("");
  else html+='<label><small>Число или дробь (без единиц измерения)</small><input inputmode="text" autocomplete="off" name="'+q.id+'" value="'+esc(draft[q.id])+'" placeholder="Ответ"></label>';
  if(q.type==="choice")html+='<label class="option"><input type="radio" name="'+q.id+'" value="-" '+(draft[q.id]==="-"?"checked":"")+'><span>Не знаю / не помню</span></label>';
   else html+='<button type="button" class="unknown-answer" data-question="'+esc(q.id)+'">Не знаю / не помню</button>';
   if(practice&&textbook[l.id]?.hints?.[i])html+='<details><summary>Подсказка к упражнению</summary><p>'+esc(textbook[l.id].hints[i])+'</p></details>';
  if(diag||["math","physics","english"].includes(c.id))html+='<label class="option confidence"><input type="checkbox" name="guess-'+q.id+'" '+((state.diagnosticFlags[key]||[]).includes(q.id)?"checked":"")+'><span>Не уверена / догадка</span></label>';
  html+='</fieldset>';
 }
 html+='<div class="row"><button class="primary" type="submit">Проверить ответы</button><button type="button" id="save-exit">Сохранить и выйти</button></div></form><section id="feedback" aria-live="polite"></section>';
 if(practice)html+='<h2>Практическая работа · проверка преподавателем</h2><div class="card"><p>'+esc(l.homework)+'</p><label>Решение / код<textarea id="homework" spellcheck="false" placeholder="Напиши решение, объяснение или код…">'+esc(state.homework[key])+'</textarea></label><small>Сохранится в отчёте. Для допуска к контрольной нужен непустой ответ. Полностью закрыть тему можно только после проверки преподавателем. Контрольные других изученных тем не блокируются ожиданием отзыва или проверки через сутки.</small><div class="row"><button id="finish-written" type="button" class="primary">Сохранить работу и продолжить</button></div></div><h2>Личный конспект</h2><div class="card"><textarea id="notes" placeholder="Что важно запомнить…">'+esc(state.notes[key])+'</textarea></div>';
 return html;
}
function review(){
 let html=header("КОНТРОЛЬ ПРОБЕЛОВ","Повторение","Неправильный ответ — это конкретная тема для работы. Отложенная проверка открывается через 24 часа после успешной контрольной.");
 let n=0;
 const math=courses.find(c=>c.id==="math"),recalls=math?dueMathRecall(state,math):[];
 if(recalls.length){n++;html+='<section class="card"><h2>Математика · интервальное повторение</h2><p>Добровольная самопроверка после зачёта, отдельно от оценки. Сначала реши самостоятельно, затем открой ответ. Вспоминаем на 3, 7, 14 и 30-й день после контрольной; если не получилось — завтра.</p>'+recalls.slice(0,8).map(r=>{const q=r.lesson.retention[r.index%r.lesson.retention.length];return '<div class="lesson"><div class="label"><strong>'+esc(r.lesson.title)+' · день '+r.day+'</strong><p>'+esc(q.prompt)+'</p><details><summary>Показать ответ</summary><p>'+esc(q.type==="choice"?q.options[q.answer]:q.answer)+'</p><p>'+esc(q.explanation)+'</p><div class="row"><button type="button" class="recall-result" data-lesson="'+esc(r.lesson.id)+'" data-result="yes">Вспомнила</button><button type="button" class="recall-result" data-lesson="'+esc(r.lesson.id)+'" data-result="no">Повторить завтра</button></div></details></div>'+button("Теория",theoryRoute(math,r.lesson.id))+'</div>'}).join("")+(recalls.length>8?'<p>Осталось ещё '+(recalls.length-8)+' тем.</p>':"")+'</section>';}
 for(const c of courses){
  const diagnosticMisses=diagnosticSummary(state,c).filter(b=>b.completed&&b.status!=="strong"),misses=gaps(state,c),pending=c.lessons.filter(l=>{const e=evidence(state,c,l);return !!e.practice&&!e.closed});
  if(!pending.length&&!misses.length&&!diagnosticMisses.length)continue;n++;
  html+='<div class="card"><h2>'+esc(c.title)+'</h2>'+pending.map(l=>{const e=evidence(state,c,l);return '<div class="lesson"><div class="label"><strong>'+esc(l.title)+'</strong><br><small>'+esc(phaseName(e))+'</small></div>'+actionFor(c,l)+'</div>'}).join("");
  if(diagnosticMisses.length&&!pendingDiagnostic(state,c))html+='<details><summary>Пробелы входной диагностики · '+diagnosticMisses.length+'</summary>'+diagnosticMisses.map(b=>'<p><strong>'+esc(b.title)+'</strong><br>'+esc(b.remedy)+'</p><ul>'+b.misses.map(x=>'<li>'+esc(x.prompt)+' · '+({blank:"пропуск",unknown:"не знаю",guess:"догадка",wrong:"ошибка"})[x.reason]+'</li>').join("")+'</ul>').join("")+'</details>';
  if(misses.length)html+='<details><summary>Ошибки последних попыток · '+misses.length+'</summary><ul>'+misses.map(x=>'<li>'+esc(x.lesson)+': '+esc(x.prompt)+'</li>').join("")+'</ul></details>';
  html+='</div>';
 }
 return html+(n?'':'<div class="card">Пока нет начатых незакрытых тем. Начни с входной диагностики.</div>');
}
function grades(){const rows=[...state.attempts].reverse();return header("РЕЗУЛЬТАТЫ","Зачётная книжка","Сохраняются все попытки. Практика, контрольная и отложенная проверка — 100%. Полностью закрытая тема требует ещё и принятой письменной работы.")+'<div class="gradebook-grid">'+courses.map(c=>{const p=courseProgress(state,c);return '<section class="card gradebook-card"><div class="gradebook-heading"><div><small>'+esc(c.track)+'</small><h2>'+esc(c.title)+'</h2></div><div class="gradebook-percent"><strong>'+Math.round(100*p.practiced/Math.max(1,p.total))+'%</strong><small>Практика</small></div></div>'+progressPanel(c,p)+button("Открыть курс","#course/"+c.id)+'</section>';}).join("")+'</div><h2>Последние попытки</h2>'+(rows.length?rows.slice(0,100).map(a=>{const c=courses.find(x=>x.id===a.course),l=c?.lessons.find(x=>x.id===parseStage(a.lesson).id);return '<div class="card attempt-row"><div class="attempt-description"><strong>'+esc(c?.title)+' · '+esc(l?l.title+" · "+({practice:"практика",control:"контрольная",retention:"через сутки"})[parseStage(a.lesson).stage]:"Диагностика · "+(c?diagnosticStage(c,a.lesson)?.title||"Обзор":"Обзор"))+'</strong><br><small>'+dateTime(a.at)+' · '+(a.activeSeconds===undefined?formatStudyTime(a.seconds*1000)+' (старый учёт: экран открыт)':formatStudyTime(a.activeSeconds*1000)+' активно (оценка) · '+formatStudyTime(a.foregroundSeconds*1000)+' в фокусе · '+formatStudyTime(a.seconds*1000)+' от открытия')+'</small></div><strong class="attempt-score'+(a.correct===a.total?" good":"")+'">'+a.correct+'/'+a.total+' · '+a.percent+'%</strong></div>'}).join(""):'<div class="card">Попыток пока нет.</div>')+'<p class="muted">Все попытки, включая старые, попадут в экспорт.</p><button id="report" class="primary">Экспорт отчёта JSON</button>'}
function calendarOverrides(){
 const rows=Object.entries(state.dayOverrides||{}).sort(([a],[b])=>a.localeCompare(b));
 return '<section class="card"><h2>Исключения из расписания</h2><p>Для смен, праздников или отдельного занятия. Обычный график не меняется.</p><form id="calendar-override"><label>Дата<input type="date" name="date" required></label><label>Режим на эту дату<select name="override"><option value="off">Без обязательных занятий</option><option value="math">Только математика · 60 мин</option><option value="">Вернуть обычный график</option></select></label><button class="primary">Сохранить исключение</button></form>'+rows.map(([d,v])=>'<p>'+esc(d)+' · '+(v==="off"?"Без обязательных занятий":"Только математика · 60 мин")+'</p>').join("")+'</section>';
}
function settings(){return header("УПРАВЛЕНИЕ","Сервис","Локальные данные не отправляются на сервер. У браузерного хранения есть ограничения: делай резервные копии.")+'<div class="card"><h2>Расписание</h2><form id="schedule"><label>Режим<select name="mode"><option value="shift" '+(state.scheduleMode==="shift"?"selected":"")+'>2 рабочих / 2 выходных</option><option value="weekly" '+(state.scheduleMode==="weekly"?"selected":"")+'>Обычная неделя</option></select></label><div id="shift-settings"><label>Дата первого из двух выходных<input type="date" name="anchor" value="'+esc(state.shiftAnchor)+'"></label><label>Минут учёбы в выходной<select name="shiftMinutes">'+[60,90,120,150,180,210,240,270,300].map(m=>'<option value="'+m+'" '+(state.shiftMinutes===m?"selected":"")+'>'+m+'</option>').join("")+'</select></label><p class="muted">Дата — первый выходной, не первый рабочий день. Цикл повторяется автоматически.</p></div><div id="weekly-settings"><label>Часов в неделю<input type="number" min="3" max="35" step="0.5" name="hours" value="'+state.weeklyMinutes/60+'" required></label><label>Учебных дней (с понедельника)<select name="days">'+[3,4,5,6,7].map(d=>'<option '+(state.studyDays===d?"selected":"")+'>'+d+'</option>').join("")+'</select></label></div><button class="primary">Сохранить</button></form></div>'+calendarOverrides()+'<div class="card"><h2>Курсы и данные</h2><p>Импорт нового курса добавляет дисциплину. Новые уроки можно добавлять в существующий курс. Старые задания и ключи не перезаписываются.</p><div class="row"><button id="import-course">Импорт курса</button><button id="report">Экспорт отчёта</button><button id="backup">Резервная копия</button><button id="restore">Восстановить копию</button><button id="teacher-import">Импорт проверки преподавателя</button></div><input hidden type="file" id="file" accept=".json,application/json"></div><div class="card"><h2>Установка и обновления</h2><p class="muted">Текущая версия: ATLAS Alpha 06.8 · 0.6.8</p><p>В Chrome на Android: меню ⋮ → «Добавить на главный экран» или «Установить приложение». На ПК — значок установки в адресной строке (если доступен). После первого успешного кеширования учебные материалы работают офлайн.</p><p id="offline-state" class="muted"></p><button id="update">Проверить обновления</button></div><div class="card"><h2>Учебные ориентиры</h2><p>Авторские материалы. Программа не является официальным курсом ЦТ; спецификации конкретного года надо сверять отдельно.</p><ul class="source-list"><li><a href="https://adu.by/" target="_blank" rel="noopener noreferrer">Национальный образовательный портал Беларуси</a></li><li><a href="https://e-padruchnik.adu.by/" target="_blank" rel="noopener noreferrer">Электронные школьные учебники</a></li><li><a href="https://rikc.by/" target="_blank" rel="noopener noreferrer">РИКЗ: экзамены и репетиционное тестирование</a></li><li><a href="https://docs.python.org/3/tutorial/" target="_blank" rel="noopener noreferrer">Официальный Python Tutorial</a></li><li><a href="https://www.coe.int/en/web/common-European-framework-reference-languages/table-1-cefr-3.3-common-reference-levels-global-scale" target="_blank" rel="noopener noreferrer">CEFR: уровни английского</a></li></ul></div>'}
function missing(){return header("ATLAS","Раздел не найден","Вернись к списку курсов.")+button("Курсы","#courses")}
function exportFile(type,subjectId=null){
 if(storageBroken){notify("Сначала восстанови читаемые локальные данные.");return;}
 sampleStudy({save:true});flushStudyTime();const now=Date.now(),payload=type==="backup"?{format:"atlas-backup",version:1,exportedAt:now,state}:buildReport(state,courses,subjectId,now);
 const a=document.createElement("a"),url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:"application/json"}));a.href=url;a.download="ATLAS-"+type+(subjectId?"-"+subjectId:"")+"-"+localDay(new Date(now))+".json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function bindStudy(c,lid){
 const form=document.querySelector("#quiz");if(!form){bindWritten(c,lid);return;}
 const key=c.id+"/"+lid,qs=questionSet(c,lid);
 const answers=()=>{const out={};for(const q of qs){const v=new FormData(form).get(q.id);if(v!==null&&String(v).trim()!=="")out[q.id]=v==="-"?"-":q.type==="choice"?Number(v):String(v).slice(0,200)}return out};
 const guessIds=()=>qs.filter(q=>form.elements["guess-"+q.id]?.checked).map(q=>q.id);
 const save=()=>change(s=>{s.drafts[key]=answers();if(isDiagnostic(c,lid)||["math","physics","english"].includes(c.id))s.diagnosticFlags[key]=guessIds()});
 form.addEventListener("input",save);
 for(const btn of form.querySelectorAll(".unknown-answer"))btn.onclick=()=>{const el=form.elements[btn.dataset.question];el.value="-";save();el.focus()};
 document.querySelector("#save-exit").onclick=()=>{if(save())go("#course/"+c.id)};
 form.onsubmit=e=>{
  e.preventDefault();if(!isDiagnostic(c,lid)){const p=parseStage(lid),l=c.lessons.find(x=>x.id===p.id);if(!access(state,c,l,p.stage).ok){notify("Этап больше недоступен");return}}if(state.attempts.length>=MAX_ATTEMPTS){notify("Достигнут предел истории. Экспортируй данные.");return}
  const a=answers();if(Object.keys(a).length<qs.length&&!confirm("Некоторые ответы пустые. Сохранить их как пропуски?"))return;
  sampleStudy({save:true});const timing=lessonClock?.totals(),seconds=Math.max(0,Math.round((Date.now()-clockStart)/1000)),g=grade(qs,a),attempt={id:crypto.randomUUID?.()||Date.now()+"-"+Math.random(),course:c.id,lesson:lid,at:Date.now(),seconds,...(timing?{foregroundSeconds:Math.min(seconds,Math.round(timing.foregroundMs/1000)),activeSeconds:Math.min(seconds,Math.round(timing.activeMs/1000))}:{}),...g};
  if(isDiagnostic(c,lid)||["math","physics","english"].includes(c.id))attempt.guessIds=guessIds().filter(id=>Object.hasOwn(a,id)&&a[id]!=="-");
  if(!change(s=>{s.attempts.push(attempt);delete s.drafts[key];delete s.diagnosticFlags[key]}))return;
  form.querySelectorAll("input,button").forEach(el=>el.disabled=true);
  const target=document.querySelector("#feedback");
  const nextBlock=isDiagnostic(c,lid)&&pendingDiagnostic(state,c);
  if(nextBlock){target.innerHTML='<div class="card"><h2>Блок сохранён</h2><p>Разбор ответов появится после завершения диагностики предмета, чтобы не подсказывать следующие ответы.</p>'+button("Следующий блок",route(c,nextBlock.id),true)+' '+button("К курсу","#course/"+c.id)+'</div>';target.scrollIntoView({block:"start"});return;}
  target.innerHTML='<div class="card"><h2>Результат: '+g.correct+'/'+g.total+' ('+g.percent+'%)</h2><p>'+esc(isDiagnostic(c,lid)?"Первый результат сохраняется. Неуверенные ответы и пропуски помогут составить план. Это не прогноз ЦТ и не определение уровня CEFR.":g.correct===g.total&&!attempt.guessIds?.length?"Все ответы верны. Проверь следующий обязательный этап в курсе.":g.correct===g.total?"Ответы верны, но есть догадки. Повтори материал и реши самостоятельно.":"Есть пробелы. Разбери ошибки. После провала контрольной вернись к практике; после провала отложенной проверки повтор доступен через сутки. Набор при повторе тот же.")+'</p>'+qs.map((q,i)=>'<div class="divider"></div><p class="'+(g.details[i].correct?"good":"bad")+'">'+(g.details[i].correct?"Верно":g.details[i].answer==="-"?"Не знаю":g.details[i].answer===null?"Пропуск":"Неверно")+' · '+esc(q.prompt)+'</p><p>Твой ответ: '+esc(g.details[i].answer===null?"Пропуск":g.details[i].answer==="-"?"Не знаю":q.type==="choice"?q.options[g.details[i].answer]:g.details[i].answer)+'</p><p>Правильный ответ: '+esc(q.type==="choice"?q.options[q.answer]:q.answer)+'</p><p class="muted">'+esc(q.explanation)+'</p>'+(attempt.guessIds?.includes(q.id)?'<p class="muted">Ответ отмечен как догадка — не засчитывается как самостоятельное владение.</p>':"")).join("")+'<div id="next-after-check" class="row"></div></div>';
  const next=document.querySelector("#next-after-check"),action=afterCheckAction(state,c,lid,attempt);next.innerHTML=action?button(action.label+" · "+action.title,actionHref(c,action),true):nextActionHtml(c);if(!next.querySelector('a[href="#course/'+c.id+'"]'))next.innerHTML+=button("К плану занятия","#course/"+c.id);target.scrollIntoView({block:"start",behavior:"smooth"});
 };
 bindWritten(c,lid);
}
function nextActionHtml(c){const next=sessionForDate(state,c,courses).items[0];return next?button(next.label+" · "+next.title,actionHref(c,next),true):button("Вернуться к плану","#course/"+c.id,true);}
function bindWritten(c,lid){const key=c.id+"/"+lid;for(const name of ["homework","notes"]){const el=document.querySelector("#"+name);if(el){el.maxLength=20000;el.oninput=()=>change(s=>s[name][key]=el.value)}}const btn=document.querySelector("#finish-written"),hw=document.querySelector("#homework");if(btn&&hw)btn.onclick=()=>{if(!hw.value.trim()){notify("Запиши решение перед продолжением.");hw.focus();return;}if(!change(s=>s.homework[key]=hw.value))return;const feedback=state.teacherReviews?.[key];if(feedback?.status==="revise"&&feedback.response===hw.value){notify("Ответ не изменён. Исправь замечания или вернись к плану.");return;}const l=c.lessons.find(x=>x.id===lid);if(l&&!evidence(state,c,l).practiced){notify("Сначала выполни самостоятельную практику.");document.querySelector("#quiz")?.scrollIntoView();return;}const next=sessionForDate(state,c,courses).items[0];if(next&&!(next.kind==="written"&&next.id===lid))go(actionHref(c,next));else go("#course/"+c.id);};
}
function bindSettings(){
 const cal=document.querySelector("#calendar-override");cal.onsubmit=e=>{e.preventDefault();const d=new FormData(cal),date=String(d.get("date")),mode=String(d.get("override"));try{const next=structuredClone(state);next.dayOverrides??={};if(mode)next.dayOverrides[date]=mode;else delete next.dayOverrides[date];validateState(next,base);if(persist(next)){notify("Исключение сохранено");render()}}catch(e){notify(e.message)}};
 const form=document.querySelector("#schedule"),modeField=form.elements.mode;
 const update=()=>{const shift=modeField.value==="shift";document.querySelector("#shift-settings").hidden=!shift;document.querySelector("#weekly-settings").hidden=shift;form.elements.hours.disabled=shift;form.elements.anchor.required=shift};
 modeField.onchange=update;update();
 form.onsubmit=e=>{e.preventDefault();const d=new FormData(form),mode=d.get("mode");
 try{const next=structuredClone(state);next.scheduleMode=mode;if(mode==="shift"){next.shiftAnchor=String(d.get("anchor"));next.shiftMinutes=Number(d.get("shiftMinutes"));}else{next.weeklyMinutes=Math.round(Number(d.get("hours"))*60);next.studyDays=Number(d.get("days"))}
 validateState(next,base);if(persist(next))notify("Расписание сохранено");
 }catch(e){notify(e.message)}};

 document.querySelector("#backup").onclick=()=>exportFile("backup");
 const f=document.querySelector("#file");let mode;
 for(const [id,m] of [["import-course","course"],["restore","restore"],["teacher-import","teacher"]])document.querySelector("#"+id).onclick=()=>{mode=m;f.click()};
 f.onchange=async()=>{try{const file=f.files[0];if(!file)return;if(file.size>5*1024*1024)throw new Error("Файл больше 5 МБ");const obj=JSON.parse(await file.text());
  if(mode==="course"){const p=validatePack(obj);const merged=mergeCourses(courses,p.courses);const next=structuredClone(state);next.imported=merged.filter(c=>!base.some(b=>b.id===c.id&&JSON.stringify(b)===JSON.stringify(c)));validateState(next,base);if(persist(next)){courses=merged;notify("Курс добавлен");render()}}
  else if(mode==="teacher"){const chat=obj.format==="atlas-conversation-review",next=chat?applyChatReview(state,obj):applyTeacherReviews(state,courses,obj);if(persist(next)){notify(chat?"Занятие сохранено":"Письменные работы проверены");render()}}
  else {if(obj.format!=="atlas-backup"||obj.version!==1)throw new Error("Нужна резервная копия ATLAS");const next=validateState(obj.state,base);if(!confirm("Заменить текущий прогресс и импортированные курсы данными копии? Сначала сохрани текущий архив."))return;
   const before=storageBroken;storageBroken=false;if(persist(next)){courses=mergeCourses(base,state.imported);notify("Копия восстановлена");render()}else storageBroken=before}
 }catch(e){notify(e.message||"Не удалось импортировать")}finally{f.value=""}};
 const offline=document.querySelector("#offline-state");offline.textContent=navigator.serviceWorker?.controller?"Офлайн-кеш подключён.":"Офлайн-кеш пока не активирован; дождись первого успешного запуска.";
 document.querySelector("#update").onclick=async()=>{
  const btn=document.querySelector("#update");btn.disabled=true;btn.textContent="Проверяю…";
  try{
   const r=await navigator.serviceWorker?.getRegistration();
   if(!r){notify("Офлайн-режим недоступен. Обнови страницу обычным способом.");return}
   await r.update();
   const w=r.installing||r.waiting;
   if(w){
    await new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>{w.removeEventListener("statechange",check);reject(Error("Обновление ещё загружается. Попробуй позже."))},20000);
     function check(){if(w.state==="activated"||w.state==="redundant"){clearTimeout(timer);w.removeEventListener("statechange",check);w.state==="activated"?resolve():reject(Error("Обновление не установилось."))}}
     w.addEventListener("statechange",check);check();
    });
   }
   location.reload();
  }catch(e){notify(e.message||"Нет сети или обновление недоступно")}finally{btn.disabled=false;btn.textContent="Проверить обновления"}
 };

}
let cleanupSkill=()=>{};
function render(){
 cleanupSkill();cleanupSkill=()=>{};cleanupRehearsal();cleanupRehearsal=()=>{};endStudyClock();
 const parts=(location.hash.slice(1)||"home").split("/"),[page,cid,lid]=parts;
 document.querySelectorAll("#nav a").forEach(a=>a.setAttribute("aria-current",a.hash==="#"+(page==="course"||page==="study"||page==="theory"||page==="written"||page==="vocab"||page==="skills"||page==="production"||page==="teacher"?"courses":page)?"page":"false"));
 if(page==="literature"){mountLiterature(app,notify);window.scrollTo(0,0);return;}
 const c=courses.find(x=>x.id===cid);clockStart=Date.now();
 const targets=page==="home"?dailyPlan(state,courses).map(x=>x.course):c&&["course","study","written"].includes(page)?[c]:[];
 if(targets.some(x=>state.dailySessions?.[x.id]?.day!==localDay(new Date()))&&!storageBroken)change(s=>{for(const x of targets)ensureDailySession(s,x,courses)});
 app.innerHTML=(page==="home"?home():page==="courses"?listCourses():page==="course"&&c?coursePage(c):page==="study"&&c&&lid?study(c,lid):page==="theory"&&c&&lid?theoryPage(c,lid):page==="written"&&c&&lid?writtenPage(c,lid):page==="vocab"&&c?.id==="english"?vocabularyPage(c):page==="skills"&&c?.id==="english"?comprehensionPage(state,lid):page==="production"&&c?.id==="english"?productionPage(lid):page==="teacher"&&c?.id==="english"?teacherPage(lid):page==="review"?review():page==="grades"?grades():page==="settings"?settings():missing());
 if(storageBroken)app.insertAdjacentHTML("afterbegin",'<div class="card bad">Локальные данные не удалось прочитать. Не перезаписываем их автоматически. В сервисе можно восстановить копию.</div>');
 if((page==="study"||page==="written")&&c&&lid){bindStudy(c,lid);bindDemo();}
 if(page==="theory"&&c&&lid){bindDemo();bindWritten(c,lid);}
 if(page==="review"){const math=courses.find(c=>c.id==="math");for(const el of document.querySelectorAll(".recall-result"))el.onclick=()=>{try{if(change(s=>finishMathRecall(s,math,el.dataset.lesson,el.dataset.result==="yes")))render()}catch(e){notify(e.message)}};}
 if(page==="settings")bindSettings();
 if(page==="teacher"&&c?.id==="english")bindTeacherPage(lid);
 if(page==="production"&&c?.id==="english"&&findProduction(lid)){bindProduction(lid);if(!storageBroken)mountStudyClock(c);}
 if(page==="vocab"&&c?.id==="english"){bindVocabulary();if(!storageBroken)mountStudyClock(c);}
 if(page==="skills"&&c?.id==="english"&&app.querySelector("#skill-form")){cleanupSkill=bindComprehension({id:lid,root:app,getState:()=>state,change,notify,flush:()=>sampleStudy({save:true})});if(!storageBroken)mountStudyClock(c);}
 if(c&&lid&&!storageBroken&&["study","theory","written"].includes(page)&&app.querySelector("#quiz,#homework,#notes"))mountStudyClock(c);
 document.querySelector("#report")?.addEventListener("click",()=>exportFile("report"));
 document.querySelector("#subject-report")?.addEventListener("click",()=>exportFile("report",c.id));
 window.scrollTo(0,0);
}
// The existing single-writer storage guard also stops timing in stale tabs.
for(const type of ["pointerdown","keydown","input","wheel","touchstart","scroll"])window.addEventListener(type,()=>sampleStudy({activity:true}),{passive:true,capture:true});
document.addEventListener("visibilitychange",()=>sampleStudy({save:true}));
window.addEventListener("blur",()=>sampleStudy({save:true,away:true}));
window.addEventListener("focus",()=>sampleStudy({activity:true,save:true}));
window.addEventListener("pagehide",()=>sampleStudy({save:true,away:true}));
window.addEventListener("pageshow",()=>sampleStudy({activity:true}));
setInterval(()=>sampleStudy(),5000);
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;document.querySelector("#install").hidden=false});
document.querySelector("#install").onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;document.querySelector("#install").hidden=true}};
navigator.serviceWorker?.addEventListener("controllerchange",()=>notify("Новая версия готова. После сохранения занятия обнови страницу."));
window.addEventListener("storage",e=>{if(e.key===KEY){storageBroken=true;sampleStudy({away:true});notify("Прогресс изменён в другой вкладке. Перезагрузи страницу перед продолжением.")}});
(async()=>{
 try{const response=await fetch("./courses.json");if(!response.ok)throw Error("Курсы недоступны");base=validatePack(await response.json()).courses;
  try{const r=await fetch("./textbook.json");if(r.ok)textbook=await r.json()}catch(e){console.warn("Expanded textbook unavailable",e)}
  try{const raw=localStorage.getItem(KEY);if(raw)state=validateState(JSON.parse(raw),base)}catch(e){storageBroken=true;state=blank();console.error(e)}
  courses=mergeCourses(base,state.imported);bindSameRouteNavigation(app,()=>location.hash,go);render();window.addEventListener("hashchange",render);
  if("serviceWorker" in navigator)navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).catch(e=>console.warn(e));
 }catch(e){app.textContent="Не удалось загрузить учебную программу. Проверь интернет и обнови страницу.";console.error(e)}
})();
