/* ============================================================
   Логика квеста: состояние, проверка ответов, экраны и карты.
   Зависит от config.js, maps.js и tasks.js (подключаются раньше).
   ============================================================ */
const STORE = "imi_quest_v2", THEME_KEY = "imi_quest_theme";
const SVGNS = "http://www.w3.org/2000/svg";
document.documentElement.style.setProperty("--hero-img", `url("${IMG.bld}")`);

/* ---------- хранилище и тема ---------- */
function safeGet(k){ try{return localStorage.getItem(k)}catch(e){return null} }
function safeSet(k,v){ try{localStorage.setItem(k,v)}catch(e){} }
function safeDel(k){ try{localStorage.removeItem(k)}catch(e){} }
function applyTheme(t){ if(t) document.documentElement.dataset.theme=t; else delete document.documentElement.dataset.theme; }
applyTheme(safeGet(THEME_KEY));
document.getElementById("themeBtn").onclick = () => {
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = cur==="dark" ? "light" : "dark"; applyTheme(next); safeSet(THEME_KEY,next);
};
function fresh(){ return {name:"", blocks:{}, view:{screen:"start"}, finishedAt:null}; }
let S; try{ S = JSON.parse(safeGet(STORE)) || fresh(); }catch(e){ S = fresh(); }
function save(){ safeSet(STORE, JSON.stringify(S)); }

/* ---------- проверка ответа ---------- */
function norm(s){
  s = String(s).trim().toLowerCase().replace(/ё/g,"е").replace(/,/g,".").replace(/[\s ]/g,"").replace(/°$/,"").replace(/\.$/,"");
  if (/^-?\d+(\.\d+)?$/.test(s)) { const f = Number(s); return String(f); }
  return s;
}
function hash(s){
  let x = 0x811c9dc5; const str = "imi2026" + s;
  for (let i=0;i<str.length;i++){ x ^= str.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; }
  return x.toString(16).padStart(8,"0");
}
const byId = Object.fromEntries(TASKS.map(t => [t.id, t]));
function pick(block, level, n){
  const pool = TASKS.filter(t => t.id.startsWith(block+"-") && t.level===level).map(t=>t.id);
  for (let i=pool.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [pool[i],pool[j]]=[pool[j],pool[i]]; }
  return pool.slice(0,n);
}
const solvedCount = b => { const st=S.blocks[b]; return st ? st.solved.filter(Boolean).length : 0; };
const blockDone = b => { const st=S.blocks[b]; return !!(st && st.solved.every(Boolean)); };
const allDone = () => BLOCKS.every(b => blockDone(b.key));

/* ---------- svg-помощники ---------- */
function el(tag, attrs={}, parent){ const e=document.createElementNS(SVGNS,tag); for(const k in attrs) e.setAttribute(k,attrs[k]); if(parent) parent.appendChild(e); return e; }
function txt(parent, x, y, s, attrs={}){ const t=el("text",{x,y,"text-anchor":"middle","dominant-baseline":"central",...attrs},parent); if(attrs.fill) t.style.fill=attrs.fill; t.textContent=s; return t; }
function bez(p0,p1,p2,p3,t){ const u=1-t; return [u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0], u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1]]; }
function keyActivate(node, fn){ node.setAttribute("tabindex","0"); node.setAttribute("role","button"); node.addEventListener("click",fn); node.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){e.preventDefault();fn();} }); }

/* ---------- экраны ---------- */
const app = document.getElementById("app");
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let timers = [];
function render(){
  timers.forEach(clearInterval); timers=[];
  if (allDone()){ if(!S.finishedAt){ S.finishedAt=Date.now(); save(); } return renderFinal(); }
  if (!S.name || S.view.screen==="start") return renderStart();
  if (S.view.screen==="block") return renderBlock(S.view.block);
  return renderHub();
}
function go(view){ S.view=view; save(); render(); window.scrollTo({top:0,behavior:"smooth"}); }

function renderStart(){
  app.innerHTML = `
  <section class="card" style="padding:0;overflow:hidden"><img class="cover" src="${IMG.cover}" alt="Карта трёх островов"></section>
  <section class="card">
    <span class="kicker">КАРЬЕРНЫЙ ФОРУМ · СТАНЦИЯ ИМИ</span>
    <h1>Три острова — один штамп</h1>
    <p>На карте три острова: <b>Математика</b>, <b>Информатика</b> и <b>Логика</b>. К каждому ведут три тропы — выбирай свою:</p>
    <div class="legend">
      <span><i style="background:var(--hard)"></i>1 сложная задача</span>
      <span><i style="background:var(--mid)"></i>2 средние</span>
      <span><i style="background:var(--easy)"></i>3 лёгкие</span>
    </div>
    <p class="muted" style="margin-top:12px">Пройди все три острова — и вершина со штампом откроется. Около 15–20 минут. Нужны логика и смекалка, а не формулы.</p>
  </section>
  <section class="card">
    <label for="nm"><h2>Как тебя зовут?</h2></label>
    <input type="text" id="nm" maxlength="40" autocomplete="given-name" placeholder="Имя" value="${esc(S.name)}">
    <div id="nmErr" class="msg bad hidden">Введи имя — его увидит волонтёр, когда будет ставить штамп.</div>
    <div style="margin-top:14px"><button class="btn" id="goBtn">Открыть карту</button></div>
  </section>`;
  const nm=document.getElementById("nm"), err=document.getElementById("nmErr");
  nm.oninput=()=>err.classList.add("hidden");
  const start=()=>{ const v=nm.value.trim(); if(!v){ err.classList.remove("hidden"); nm.focus(); return; } S.name=v; go({screen:"hub"}); };
  document.getElementById("goBtn").onclick=start; nm.onkeydown=e=>{ if(e.key==="Enter") start(); };
}

function pill(parent,x,y,text,opts={}){
  const g=el("g",{},parent); const fs=opts.fs||30, padX=18, w=text.length*fs*0.55+padX*2, h=fs+16;
  el("rect",{x:x-w/2+3,y:y-h/2+4,width:w,height:h,rx:6,fill:"rgba(60,40,15,.28)"},g);
  el("rect",{x:x-w/2,y:y-h/2,width:w,height:h,rx:6,fill:"var(--parch)",stroke:"var(--ink)","stroke-width":2.5},g);
  txt(g,x,y+1,text,{"font-size":fs,"font-weight":700,fill:opts.fg||"var(--ink)"}); return g;
}
function medal(parent,x,y,r,opts={}){
  const g=el("g",{},parent);
  el("circle",{cx:x+3,cy:y+5,r:r,fill:"rgba(60,40,15,.3)"},g);
  el("circle",{cx:x,cy:y,r:r,fill:opts.fill||"var(--parch)",stroke:"var(--gold)","stroke-width":opts.sw||6},g);
  el("circle",{cx:x,cy:y,r:r-8,fill:"none",stroke:"var(--ink)","stroke-width":1.5,opacity:.5},g);
  if (opts.text!==undefined) txt(g,x,y+2,opts.text,{"font-size":opts.fs||r,"font-weight":700,fill:opts.fg||"var(--ink)"});
  return g;
}

/* Общая карта: картинка архипелага + интерактивные метки */
function renderHub(){
  const done = BLOCKS.filter(b=>blockDone(b.key)).length;
  app.innerHTML = `
    <section class="card"><h1>${esc(S.name)}, вот твоя карта</h1>
    <p class="muted">Островов пройдено: <b>${done} из 3</b>. Нажми на любой остров — порядок не важен. Когда пройдёшь все три, откроется вершина со штампом.</p></section>
    <div class="map pic" id="map"></div>`;
  const svg = el("svg",{viewBox:`0 0 ${HUB.w} ${HUB.h}`,"aria-label":"Карта квеста",class:"mapfont"}, document.getElementById("map"));
  el("image",{href:IMG.hub,x:0,y:0,width:HUB.w,height:HUB.h},svg);
  // вершина
  const [sx,sy]=HUB.summit, open=done===3;
  medal(svg,sx,sy+38,32,{text:open?"★":"🔒",fs:open?36:26,fill:open?"var(--gold)":"var(--parch)",fg:open?"#fff":"var(--ink)"});
  pill(svg,sx+140,sy+38,open?"Штамп открыт!":"Штамп",{fs:28});
  // старт
  pill(svg,HUB.start[0]+110,HUB.start[1]-8,"Старт",{fs:24});
  // острова
  for (const b of BLOCKS){
    const [x,y]=HUB.isl[b.key], st=S.blocks[b.key], d=blockDone(b.key);
    const g=el("g",{class:"node","aria-label":b.title},svg);
    el("circle",{cx:x,cy:y,r:150,class:"hit"},g);
    const C=2*Math.PI*46, frac = st ? solvedCount(b.key)/st.solved.length : 0;
    medal(g,x,y-68,46,{text:d?"✓":b.ico,fs:b.ico.length>1&&!d?28:40,fill:d?"var(--sage)":"var(--parch)",fg:d?"#fff":"var(--ink)"});
    if (frac>0 && !d) el("circle",{cx:x,cy:y-68,r:46,fill:"none",stroke:"var(--sage)","stroke-width":7,"stroke-linecap":"round","stroke-dasharray":C,"stroke-dashoffset":C*(1-frac),transform:`rotate(-90 ${x} ${y-68})`},g);
    pill(g,x,y+6,b.title,{fs:32});
    const status = d ? "пройден ✓" : st ? `${PATHS[st.path].label}: ${solvedCount(b.key)}/${st.solved.length}` : "войти";
    pill(g,x,y+56,status,{fs:22,fg:d?"var(--sage)":"var(--ink)"});
    keyActivate(g,()=>go({screen:"block",block:b.key}));
  }
}

/* Карта острова: картинка + три тропы с остановками */
function renderBlock(bk){
  const b = BLOCKS.find(x=>x.key===bk); const st = S.blocks[bk];
  const idx = st ? st.solved.findIndex(x=>!x) : -1;
  if (st && idx===-1){ go({screen:"hub"}); return; }
  const M = ISL[bk];
  app.innerHTML = `
    <div class="row" style="margin-bottom:14px"><button class="btn ghost" style="flex:0 0 auto;width:auto" id="back">← Карта</button></div>
    <section class="card"><h1>Остров «${b.title}»</h1>
      <p class="muted">${st ? `Тропа <b>${PATHS[st.path].label}</b>. Каждая решённая задача открывает следующую остановку — карта ниже.` : "От входа к вершине ведут три тропы. Выбери свою — нажми на тропу на карте или на кнопку ниже. Все тропы ≈ 6 минут."}</p></section>
    ${st?'<div id="taskArea"></div><div class="map pic" id="map"></div>':'<div class="map pic" id="map"></div><div id="taskArea"></div>'}`;
  document.getElementById("back").onclick=()=>go({screen:"hub"});
  const svg = el("svg",{viewBox:"0 0 1200 896","aria-label":"Тропы острова",class:"mapfont"}, document.getElementById("map"));
  el("image",{href:IMG[bk],x:0,y:0,width:1200,height:896},svg);
  for (const pk of ["easy","mid","hard"]){
    const P=PATHS[pk], chosen=st&&st.path===pk, dim=st&&!chosen;
    const pts=[M.entry,...M[pk],M.goal];
    const d="M"+pts.map(p=>p.join(" ")).join(" L ");
    const g=el("g",{opacity:dim?0.22:1},svg);
    el("path",{d,fill:"none",stroke:"rgba(246,234,208,.55)","stroke-width":13,"stroke-linecap":"round","stroke-linejoin":"round"},g);
    el("path",{d,fill:"none",stroke:`var(--t-${pk})`,"stroke-width":6,"stroke-linecap":"round","stroke-linejoin":"round","stroke-dasharray":"16 12"},g);
    const hit=el("path",{d,fill:"none",stroke:"transparent","stroke-width":70,style:"cursor:pointer"},g);
    M[pk+"Stops"].forEach((pi,k)=>{
      const [x,y]=M[pk][pi];
      const sg=el("g",{},g);
      el("circle",{cx:x,cy:y,r:60,class:"hit"},sg);
      if (chosen && k===idx) el("circle",{cx:x,cy:y,r:36,class:"pulse-ring",stroke:"var(--gold)"},sg);
      const solved = chosen && st.solved[k], R0 = pk==="hard"?40:33;
      medal(sg,x,y,R0,{text:solved?"✓":String(k+1),fs:pk==="hard"?36:30,fill:solved?`var(--t-${pk})`:"var(--parch)",fg:solved?"#fff":`var(--t-${pk})`,sw:chosen&&k===idx?8:6});
      if (!st) keyActivate(sg,()=>choosePath(bk,pk));
    });
    // подпись у начала тропы
    const lp = M.labels[pk];
    const lab = pill(g, lp[0], lp[1], P.label, {fs:30,fg:`var(--t-${pk})`});
    if (!st){ keyActivate(lab,()=>choosePath(bk,pk)); hit.addEventListener("click",()=>choosePath(bk,pk)); }
  }
  // вход и вершина
  medal(svg,M.entry[0],M.entry[1],24,{text:"▲",fs:20});
  medal(svg,M.goal[0],M.goal[1],30,{text:"★",fs:34,fill:"var(--gold)",fg:"#fff"});
  if (st) renderTask(bk, st, idx, b);
  else {
    document.getElementById("taskArea").innerHTML = `<div class="row">
      <button class="btn" style="background:var(--t-hard);color:#fff" data-p="hard">1 сложная</button>
      <button class="btn" style="background:var(--t-mid);color:#fff" data-p="mid">2 средние</button>
      <button class="btn" style="background:var(--t-easy);color:#fff" data-p="easy">3 лёгкие</button></div>`;
    document.querySelectorAll("[data-p]").forEach(x=>x.onclick=()=>choosePath(bk,x.dataset.p));
  }
}

function renderTask(bk, st, idx, b){
  const t = byId[st.tasks[idx]], wrong = st.wrong[idx];
  document.getElementById("taskArea").innerHTML = `
  <section class="card" id="taskCard">
    <p class="small"><span class="tag ${st.path}">${PATHS[st.path].label}</span> <span class="muted">· остановка ${idx+1} из ${st.solved.length}</span></p>
    <div class="task-q">${t.q}</div>
    <input type="text" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Ответ: число или слово" enterkeyhint="done">
    <div style="margin-top:12px"><button class="btn" id="check">Проверить</button></div>
    <div id="msg" class="msg hidden"></div>
    <div id="hint" class="hint ${wrong>=CONFIG.hintAfter?"":"hidden"}"><b>Подсказка:</b> ${t.h}</div>
  </section>
  <section class="card">
    <button class="btn ghost" id="change">Сменить тропу</button>
    <div id="changeBox" class="confirm hidden"><p>При смене тропы решённые задачи этого острова не сохранятся. Сменить?</p>
      <div class="row"><button class="btn" id="chYes">Да, сменить</button><button class="btn secondary" id="chNo">Остаться</button></div></div>
  </section>`;
  const ans=document.getElementById("ans"), msg=document.getElementById("msg");
  ans.oninput=()=>msg.classList.add("hidden");
  const check=()=>{
    const v=ans.value.trim();
    if(!v){ msg.className="msg bad"; msg.textContent="Сначала введи ответ."; ans.focus(); return; }
    if (hash(norm(v))===t.k){
      st.solved[idx]=true; save(); msg.className="msg ok";
      msg.textContent = st.solved.every(Boolean) ? `Верно! Остров «${b.title}» пройден 🎉` : "Верно! Следующая остановка открыта ✨";
      setTimeout(()=> st.solved.every(Boolean) ? go({screen:"hub"}) : render(), 900);
    } else {
      st.wrong[idx]++; save();
      const left=CONFIG.hintAfter-st.wrong[idx];
      msg.className="msg bad"; msg.textContent = left>0 ? `Пока неверно. Попробуй ещё! (до подсказки: ${left})` : "Пока неверно. Загляни в подсказку ниже.";
      if (st.wrong[idx]>=CONFIG.hintAfter) document.getElementById("hint").classList.remove("hidden");
      const c=document.getElementById("taskCard"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake");
    }
  };
  document.getElementById("check").onclick=check; ans.onkeydown=e=>{ if(e.key==="Enter") check(); };
  document.getElementById("change").onclick=()=>document.getElementById("changeBox").classList.remove("hidden");
  document.getElementById("chNo").onclick=()=>document.getElementById("changeBox").classList.add("hidden");
  document.getElementById("chYes").onclick=()=>{ delete S.blocks[bk]; save(); render(); };
}

function choosePath(bk, pk){
  const P=PATHS[pk];
  S.blocks[bk]={path:pk, tasks:pick(bk,pk,P.n), solved:Array(P.n).fill(false), wrong:Array(P.n).fill(0)};
  save(); render();
  window.scrollTo({top:0,behavior:"smooth"});
}

function renderFinal(){
  const allHard = BLOCKS.every(b=>S.blocks[b.key] && S.blocks[b.key].path==="hard");
  const fin=new Date(S.finishedAt), two=n=>String(n).padStart(2,"0");
  app.innerHTML = `
  <section class="card final" style="padding:0;overflow:hidden">
    <svg class="summit-art" viewBox="0 0 1024 1024" role="img" aria-label="Золотая монета с логотипом ИМИ">
      <defs><clipPath id="coinClip"><circle cx="514" cy="474" r="92"/></clipPath></defs>
      <image href="${IMG.fin}" x="0" y="0" width="1024" height="1024"/>
      <image href="${IMG.imi}" x="420" y="380" width="188" height="188" clip-path="url(#coinClip)" class="seal-img"/>
    </svg>
    <div style="padding:clamp(14px,3vw,26px)">
      <div class="big">Квест пройден!</div>
      <div class="name">${esc(S.name)}</div>
      <div class="clock" id="clock"></div>
      <p class="muted">Все три острова пройдены в ${two(fin.getHours())}:${two(fin.getMinutes())}</p>
      ${CONFIG.bonusEnabled && allHard ? `<p><span class="tag hard">★ Все острова — по сложным тропам</span></p>` : ""}
      <p><b>Покажи этот экран волонтёру на стойке ИМИ, чтобы получить штамп.</b></p>
    </div>
  </section>
  <section class="card"><h2>Оставайся на связи с ИМИ</h2>
    <div class="links">${CONFIG.links.map((l,k)=>`<a class="lnk${k===0?" main":""}" href="${l.url}" target="_blank" rel="noopener"><span><b>${esc(l.title)}</b><small>${esc(l.sub)}</small></span><span aria-hidden="true">→</span></a>`).join("")}</div>
  </section>`;
  const tick=()=>{ const d=new Date(), c=document.getElementById("clock"); if(c) c.textContent=`${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
  tick(); timers.push(setInterval(tick,1000));
}

/* ---------- сброс ---------- */
const rc=document.getElementById("resetConfirm");
document.getElementById("resetBtn").onclick=()=>rc.classList.remove("hidden");
document.getElementById("resetNo").onclick=()=>rc.classList.add("hidden");
document.getElementById("resetYes").onclick=()=>{ S=fresh(); safeDel(STORE); rc.classList.add("hidden"); render(); window.scrollTo(0,0); };
render();
