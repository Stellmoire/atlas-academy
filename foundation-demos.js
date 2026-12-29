// All models are local arithmetic; no sensor, network, or external media required.
const fmt=n=>n.toLocaleString("ru-RU",{maximumFractionDigits:2});
const configs={
 "physics-motion":{labels:["Скорость, м/с","Время, с"],limits:[[1,10,3],[1,10,4]],out:(v,t)=>"Путь = "+fmt(v*t)+" м",picture:(v,t)=>'<svg viewBox="0 0 320 60" width="100%" role="img" aria-label="Путь при равномерном движении"><line x1="20" y1="30" x2="'+(20+v*t*2.7)+'" y2="30" stroke="#9ad5b2" stroke-width="4"/><circle cx="20" cy="30" r="5" fill="currentColor"/><circle cx="'+(20+v*t*2.7)+'" cy="30" r="6" fill="#9ad5b2"/></svg>'},
 "physics-density":{labels:["Масса, г","Объём, см³"],limits:[[20,200,100],[10,100,50]],out:(m,v)=>"Плотность = "+fmt(m/v)+" г/см³"},
 "physics-forces":{labels:["Сила вправо, Н","Сила влево, Н"],limits:[[0,15,8],[0,15,3]],out:(r,l)=>"Равнодействующая: "+Math.abs(r-l)+" Н"+(r===l?" (равновесие)":r>l?" вправо":" влево"),picture:(r,l)=>'<svg viewBox="0 0 320 90" width="100%" role="img" aria-label="Противоположные силы"><rect x="145" y="30" width="30" height="30" rx="4" fill="currentColor"/><line x1="175" y1="45" x2="'+(175+r*8)+'" y2="45" stroke="#9ad5b2" stroke-width="4"/><line x1="145" y1="45" x2="'+(145-l*8)+'" y2="45" stroke="#e8c287" stroke-width="4"/><text x="225" y="23" fill="currentColor" text-anchor="middle" font-size="12">→ '+r+' Н</text><text x="85" y="23" fill="currentColor" text-anchor="middle" font-size="12">'+l+' Н ←</text></svg>'},
 "physics-pressure":{labels:["Сила, Н","Площадь, м²"],limits:[[10,100,60],[1,10,3]],out:(f,s)=>"Давление = "+fmt(f/s)+" Па"},
 "physics-ohm":{labels:["Напряжение, В","Сопротивление, Ом"],limits:[[1,24,12],[1,12,4]],out:(u,r)=>"Ток = "+fmt(u/r)+" А"},
 "physics-waves":{labels:["Частота, Гц"],limits:[[1,10,4]],out:f=>"Период = "+fmt(1/f)+" с",picture:f=>'<svg viewBox="0 0 320 80" width="100%" role="img" aria-label="Колебания за одну секунду"><line x1="0" x2="320" y1="40" y2="40" stroke="currentColor" opacity=".3"/><polyline fill="none" stroke="#9ad5b2" stroke-width="2" points="'+Array.from({length:321},(_,i)=>i+","+(40-25*Math.sin(i/320*f*2*Math.PI))).join(" ")+'"/></svg>'},
 "physics-optics":{labels:["Угол падения к нормали, °"],limits:[[0,80,35]],out:a=>"Угол отражения = "+a+"°",picture:a=>{const x=75*Math.sin(a*Math.PI/180),y=75*Math.cos(a*Math.PI/180);return '<svg viewBox="0 0 320 125" width="100%" role="img" aria-label="Падение и отражение луча"><line x1="35" y1="100" x2="285" y2="100" stroke="currentColor" stroke-width="3"/><line x1="160" y1="15" x2="160" y2="110" stroke="currentColor" stroke-dasharray="4 4"/><path d="M'+(160-x)+' '+(100-y)+' L160 100 L'+(160+x)+' '+(100-y)+'" fill="none" stroke="#e8c287" stroke-width="3"/><text x="160" y="122" text-anchor="middle" fill="currentColor" font-size="11">Зеркало</text></svg>'}}
};
export function bindFoundationDemo(root){
 const c=configs[root.dataset.demo];if(!c)return false;
 root.innerHTML=c.labels.map((label,i)=>'<label>'+label+' <input type="range" min="'+c.limits[i][0]+'" max="'+c.limits[i][1]+'" value="'+c.limits[i][2]+'"></label><output></output>').join("")+'<div class="foundation-picture"></div><p class="foundation-result" aria-live="polite"></p>';
 const inputs=[...root.querySelectorAll("input")],outputs=[...root.querySelectorAll("output")];
 const draw=()=>{const v=inputs.map(x=>Number(x.value));outputs.forEach((o,i)=>o.textContent=v[i]);root.querySelector(".foundation-result").textContent=c.out(...v);root.querySelector(".foundation-picture").innerHTML=c.picture?.(...v)||"";};
 inputs.forEach(x=>x.oninput=draw);draw();return true;
}
export function bindListening(root){
 if(!root)return;
 const text=root.dataset.text||"";
 root.innerHTML='<p>Сначала прослушай, затем открой текст. При отсутствии локального английского голоса используй чтение.</p><div class="row"><button type="button" class="listen-play">Прослушать</button><button type="button" class="listen-stop">Остановить</button></div><p class="listen-status muted" aria-live="polite"></p><details><summary>Расшифровка</summary><p></p></details>';
 root.querySelector("details p").textContent=text;
 const status=root.querySelector(".listen-status"),play=root.querySelector(".listen-play"),stop=root.querySelector(".listen-stop");
 play.onclick=()=>{const synth=globalThis.speechSynthesis,voice=synth?.getVoices().find(v=>v.localService===true&&/^en([-_]|$)/i.test(v.lang));if(!voice||typeof SpeechSynthesisUtterance!=="function"){status.textContent="Локальный английский голос не найден. Можно открыть расшифровку.";return;}synth.cancel();const u=new SpeechSynthesisUtterance(text);u.voice=voice;u.lang=voice.lang;u.rate=0.85;u.onend=()=>status.textContent="Прослушивание завершено.";u.onerror=()=>status.textContent="Озвучка недоступна. Открой расшифровку.";status.textContent="Воспроизведение локальным голосом.";synth.speak(u);};
 stop.onclick=()=>{globalThis.speechSynthesis?.cancel();status.textContent="Остановлено.";};
}
