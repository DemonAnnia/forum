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
const curTheme = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
// ссылка на рейтинг берёт тему в момент нажатия; при возврате «назад» тему перечитываем
document.addEventListener("click", e=>{ const a=e.target.closest && e.target.closest("a.rk-all"); if(a){ const u=new URL(a.href, location.href); u.searchParams.set("theme", curTheme()); a.href=u.toString(); } }, true);
addEventListener("pageshow", ()=>applyTheme(safeGet(THEME_KEY)));
function toggleTheme(){
  const cur = document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const next = cur==="dark" ? "light" : "dark"; applyTheme(next); safeSet(THEME_KEY,next);
}
const randHero = () => HEROES[Math.floor(Math.random()*HEROES.length)].id;
function fresh(){ return {name:"", surname:"", school:"", ava:randHero(), blocks:{}, view:{screen:"start"}, startedAt:null, finishedAt:null}; }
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
  let scr;
  if (allDone()){ if(!S.finishedAt){ S.finishedAt=Date.now(); save(); Rank.submit(); } scr="final"; }
  else if (!S.name || S.view.screen==="start") scr="start";
  else scr = S.view.screen==="block" ? "block" : "hub";
  document.body.dataset.screen = scr;
  renderProgress(scr);
  // «Начать заново» — только на карте и финале (чтобы не нажать случайно во время задачи)
  closeMenu();
  if (scr==="hub" || (scr==="block" && !S.blocks[S.view.block])) maybeHint();
  if (scr==="final") return renderFinal();
  if (scr==="start") return renderStart();
  if (scr==="block") return renderBlock(S.view.block);
  return renderHub();
}
/* Прогресс по островам в шапке: три кружка + «1/3» */
function renderProgress(scr){
  const el_=document.getElementById("prog");
  if (scr==="start"){ el_.classList.add("hidden"); return; }
  el_.classList.remove("hidden");
  const done=BLOCKS.filter(b=>blockDone(b.key)).length;
  el_.innerHTML = BLOCKS.map(b=>{ const d=blockDone(b.key), on=!!S.blocks[b.key];
      return `<i class="${d?"done":on?"on":""}" title="${b.title}">${d?"✓":esc(b.ico)}</i>`; }).join("") +
    `<b>${done}/3</b>`;
  el_.setAttribute("aria-label",`Пройдено островов: ${done} из 3`);
}
/* Масштаб меток на карте: на узком экране метки крупнее, чтобы попадать пальцем */
function mapScale(box, base){ const w=box.clientWidth||base; return Math.max(1, Math.min(1.9, base/ w * 0.62)); }
function go(view, push=true){
  S.view=view; save();
  try{ if (push) history.pushState({v:view},""); }catch(e){}
  render(); window.scrollTo({top:0,behavior:"smooth"});
}
/* Кнопка «Назад» телефона: возвращаемся по экранам квеста, а не выходим с сайта */
try{ history.replaceState({v:S.view},""); }catch(e){}
window.addEventListener("popstate", e=>{
  if (drawer.classList.contains("open")){            // сначала просто закрываем меню
    closeMenu(); try{ history.pushState({v:S.view},""); }catch(_){} return;
  }
  let v = e.state && e.state.v;
  if (!v || (v.screen==="start" && S.name)) v={screen:"hub"};   // на ввод имени назад не возвращаем
  S.view=v; save(); render(); window.scrollTo(0,0);
});

function renderStart(){
  app.innerHTML = `
  <section class="card hero-card">
    <picture><source media="(min-width:760px)" srcset="${IMG.coverWide}"><img class="cover" src="${IMG.cover}" alt=""></picture>
    <div class="hero-text">
      <span class="kicker">СТАНЦИЯ ИМИ · ШТАМП ДЛЯ ПРИЗА</span>
      <h1>Три острова — один штамп</h1>
    </div>
  </section>
  <section class="card">
    <h2 style="margin-bottom:.4em">Давай знакомиться</h2>
    <div class="fields">
      <label class="fld"><span>Имя</span><input type="text" id="nm" maxlength="30" autocomplete="given-name" enterkeyhint="next" placeholder="Имя" value="${esc(S.name)}"></label>
      <label class="fld"><span>Фамилия</span><input type="text" id="sn" maxlength="40" autocomplete="family-name" enterkeyhint="next" placeholder="Фамилия" value="${esc(S.surname||"")}"></label>
      <label class="fld wide"><span>Школа</span><input type="text" id="sc" maxlength="60" autocomplete="off" enterkeyhint="go" role="combobox" aria-autocomplete="list" aria-controls="scList" placeholder="Номер или название школы" value="${esc(S.school||"")}"><div class="sc-list hidden" id="scList" role="listbox"></div><small class="sc-hint" id="scHint"></small></label>
    </div>
    <h3 class="ava-q">Выбери героя</h3>
    <div class="heroes" role="radiogroup" aria-label="Аватарка">${HEROES.map(h=>`<button type="button" class="hero${h.id===S.ava?" on":""}" role="radio" aria-checked="${h.id===S.ava}" data-h="${h.id}" title="${h.name}"><img src="${heroImg(h.id)}" alt="${h.name}" width="64" height="64"></button>`).join("")}</div>
    <div id="nmErr" class="msg bad hidden">Заполни имя, фамилию и школу — их увидит волонтёр, когда будет ставить штамп.</div>
    <div style="margin-top:12px"><button class="btn big" id="goBtn">Поехали →</button></div>
    <details class="privacy"><summary>🔒 Данные — только для рейтинга, удалим 20.12</summary>
      <p>Имя, фамилию и школу видят организаторы ИМИ МПГУ и экран рейтинга у стойки. Они нужны для рейтинга квеста и выдачи призов. <b>После 19 декабря 2026 года все данные будут удалены.</b> Нажимая «Поехали», ты соглашаешься с этим.</p></details>
  </section>
  <section class="card how">
    <h2>Как это работает</h2>
    <ol class="steps3">
      <li><span class="ic">🗺</span><div><b>Три острова</b><small>Математика, Информатика, Логика — в любом порядке</small></div></li>
      <li><span class="ic">🥾</span><div><b>На каждом выбираешь тропу</b><small><i class="dot hard"></i>1 сложная · <i class="dot mid"></i>2 средние · <i class="dot easy"></i>3 лёгкие</small></div></li>
      <li><span class="ic">⭐</span><div><b>Прошёл все три — покажи экран</b><small>волонтёру на стойке ИМИ и получи штамп</small></div></li>
    </ol>
  </section>`;
  const nm=document.getElementById("nm"), sn=document.getElementById("sn"), sc=document.getElementById("sc"), err=document.getElementById("nmErr");
  [nm,sn,sc].forEach(i=>i.addEventListener("input",()=>{ err.classList.add("hidden"); i.classList.remove("bad"); }));
  const scHint=document.getElementById("scHint");
  const scList=document.getElementById("scList");
  const showSc=()=>{ const n=normSchool(sc.value); scHint.textContent = n && n!==sc.value.trim() ? "Запишем как: "+n : ""; };
  const hideList=()=>scList.classList.add("hidden");
  const fillList=()=>{ const v=sc.value.trim(); const sug=v?suggestSchools(v):[];
    if(!sug.length || (sug.length===1 && sug[0]===v)){ hideList(); return; }
    scList.innerHTML=sug.map(x=>`<button type="button" role="option" class="sc-opt">${esc(x)}</button>`).join("")+`<div class="sc-note">Нет в списке? Просто допиши свою школу</div>`;
    scList.classList.remove("hidden");
    scList.querySelectorAll(".sc-opt").forEach(b=>b.onpointerdown=e=>{ e.preventDefault(); sc.value=b.textContent; hideList(); showSc(); sc.classList.remove("bad"); err.classList.add("hidden"); });
  };
  sc.addEventListener("input",()=>{ showSc(); fillList(); });
  sc.addEventListener("focus",fillList); sc.addEventListener("blur",()=>setTimeout(hideList,150));
  showSc();
  if(!HEROES.some(h=>h.id===S.ava)) S.ava=randHero();
  app.querySelectorAll(".hero").forEach(b=>b.onclick=()=>{ S.ava=b.dataset.h; save();
    app.querySelectorAll(".hero").forEach(x=>{ const on=x===b; x.classList.toggle("on",on); x.setAttribute("aria-checked",on); }); });
  const start=()=>{
    const empty=[nm,sn,sc].filter(i=>!i.value.trim());
    if(empty.length){ empty.forEach(i=>i.classList.add("bad")); err.classList.remove("hidden"); empty[0].focus(); return; }
    if(isRude(nm.value, sn.value, sc.value)){ err.textContent="Похоже на шутку 🙂 Введи, пожалуйста, настоящие имя, фамилию и школу — их увидит волонтёр."; err.classList.remove("hidden"); const badF=[nm,sn,sc].filter(i=>isRude(i.value)); (badF.length?badF:[nm,sn,sc]).forEach(i=>i.classList.add("bad")); (badF[0]||nm).focus(); return; }
    err.textContent="Заполни имя, фамилию и школу — их увидит волонтёр, когда будет ставить штамп.";
    S.name=nm.value.trim(); S.surname=sn.value.trim(); S.school=normSchool(sc.value);
    if(!S.startedAt) S.startedAt=Date.now(); go({screen:"hub"}); };
  document.getElementById("goBtn").onclick=start;
  nm.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); sn.focus(); } };
  sn.onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); sc.focus(); } };
  sc.onkeydown=e=>{ if(e.key==="Enter") start(); };
}

function pill(parent,x,y,text,opts={}){
  const g=el("g",{},parent); const fs=opts.fs||30, padX=fs*0.75, h=fs+18;
  const sh=el("rect",{rx:6,fill:"rgba(15,35,60,.25)"},g);
  const bg=el("rect",{rx:6,fill:opts.bg||"var(--parch)",stroke:opts.bg?"var(--parch)":"var(--ink)","stroke-width":opts.bg?3:2.5},g);
  const t=txt(g,x,y+1,text,{"font-size":fs,"font-weight":700,fill:opts.fg||"var(--ink)"});
  // ширину считаем по реальному тексту: шрифты на телефонах разные
  let tw=0; try{ tw=t.getComputedTextLength(); }catch(e){}
  if (!tw) tw=text.length*fs*0.62;
  const w=tw+padX*2;
  // не даём табличке вылезти за край карты
  const vb=(parent.ownerSVGElement||parent).viewBox; const W=vb&&vb.baseVal?vb.baseVal.width:0;
  if (W){ const nx=Math.min(Math.max(x, w/2+10), W-w/2-10); if (nx!==x){ t.setAttribute("x",nx); x=nx; } }
  for (const [r,dx,dy] of [[sh,3,4],[bg,0,0]]){ r.setAttribute("x",x-w/2+dx); r.setAttribute("y",y-h/2+dy); r.setAttribute("width",w); r.setAttribute("height",h); }
  return g;
}
function medal(parent,x,y,r,opts={}){
  const g=el("g",{},parent);
  el("circle",{cx:x+3,cy:y+5,r:r,fill:"rgba(15,35,60,.28)"},g);
  el("circle",{cx:x,cy:y,r:r,fill:opts.fill||"var(--parch)",stroke:"var(--gold)","stroke-width":opts.sw||6},g);
  el("circle",{cx:x,cy:y,r:r-8,fill:"none",stroke:"var(--ink)","stroke-width":1.5,opacity:.5},g);
  if (opts.text!==undefined) txt(g,x,y+2,opts.text,{"font-size":opts.fs||r,"font-weight":700,fill:opts.fg||"var(--ink)"});
  return g;
}

/* Общая карта: картинка архипелага + метки + крупные кнопки островов под картой */
function renderHub(){
  const done = BLOCKS.filter(b=>blockDone(b.key)).length;
  const left = 3-done;
  app.innerHTML = `
    <div class="layout hub">
      <div class="hello"><h1>Привет, ${esc(S.name)}!</h1>
        <p class="muted">${done===0 ? "Выбирай любой остров — порядок не важен." : `Осталось ${left} ${left===1?"остров":"острова"} до штампа. Так держать!`}</p></div>
      <div class="map pic" id="map"></div>
      <div class="isl-list">${BLOCKS.map(b=>{
        const st=S.blocks[b.key], d=blockDone(b.key);
        const status = d ? "пройден" : st ? `${PATHS[st.path].label} · решено ${solvedCount(b.key)} из ${st.solved.length}` : "3 тропы на выбор";
        return `<button class="isl${d?" done":st?" on":""}" data-b="${b.key}">
          <span class="isl-ic">${d?"✓":esc(b.ico)}</span>
          <span class="isl-t"><b>${b.title}</b><small>${status}</small></span>
          <span class="isl-go" aria-hidden="true">${d?"":"→"}</span></button>`; }).join("")}
        <div class="isl summit-row"><span class="isl-ic">🔒</span><span class="isl-t"><b>Вершина со штампом</b><small>откроется после трёх островов</small></span></div>
      </div>
    </div>`;
  app.querySelectorAll("[data-b]").forEach(x=>x.onclick=()=>go({screen:"block",block:x.dataset.b}));
  const box=document.getElementById("map");
  const svg = el("svg",{viewBox:`0 0 ${HUB.w} ${HUB.h}`,"aria-label":"Карта квеста",class:"mapfont"}, box);
  el("image",{href:IMG.hub,x:0,y:0,width:HUB.w,height:HUB.h},svg);
  const k = Math.min(mapScale(box, HUB.w), 1.6), kl = Math.min(k, 1.3);
  // только подписи под островами — сами рисунки ничем не закрыты
  pill(svg,HUB.lock[0],HUB.lock[1],"🔒 Штамп",{fs:24*kl});
  for (const b of BLOCKS){
    const [x,y]=HUB.isl[b.key], [px,py]=HUB.labels[b.key], st=S.blocks[b.key], d=blockDone(b.key);
    const g=el("g",{class:"node","aria-label":b.title},svg);
    el("circle",{cx:x,cy:y,r:190,class:"hit"},g);          // весь остров кликабелен
    const text = d ? b.title : st ? `${b.title} · ${solvedCount(b.key)}/${st.solved.length}` : b.title;
    pill(g,px,py,text,d?{fs:28*kl,fg:"#fff",bg:"var(--sage)"}:{fs:28*kl});
    keyActivate(g,()=>go({screen:"block",block:b.key}));
  }
}

/* Карта острова: картинка + три тропы с остановками */
function renderBlock(bk){
  const b = BLOCKS.find(x=>x.key===bk); const st = S.blocks[bk];
  const idx = st ? st.solved.findIndex(x=>!x) : -1;
  if (st && idx===-1){ go({screen:"hub"}); return; }
  const M = ISL[bk];
  const choose = !st;
  app.innerHTML = `
    <div class="topbar"><button class="btn ghost back" id="back">← Карта</button>
      <div class="where"><span class="where-ic">${esc(b.ico)}</span><b>${b.title}</b></div></div>
    <div class="layout ${choose?"choose":"solve"}">
      ${choose
        ? `<div class="map pic" id="map"></div><div id="taskArea"></div>`
        : `<div id="taskArea"></div><div class="map pic" id="map"></div>`}
    </div>`;
  document.getElementById("back").onclick=()=>go({screen:"hub"});
  const box=document.getElementById("map");
  const svg = el("svg",{viewBox:"0 0 1200 896","aria-label":"Тропы острова",class:"mapfont"}, box);
  el("image",{href:IMG[bk],x:0,y:0,width:1200,height:896},svg);
  const k = Math.min(mapScale(box, 1200), 1.55), kl = Math.min(k,1.25);
  for (const pk of ["easy","mid","hard"]){
    const P=PATHS[pk], chosen=st&&st.path===pk, dim=false;
    if (st && !chosen) continue;   // выбрана тропа — остальные не показываем
    const pts=[M.entry,...M[pk],M.goal];
    const d="M"+pts.map(p=>p.join(" ")).join(" L ");
    const g=el("g",{opacity:dim?0.22:1},svg);
    el("path",{d,fill:"none",stroke:"rgba(255,250,235,.9)","stroke-width":13*kl,"stroke-linecap":"round","stroke-linejoin":"round"},g);
    el("path",{d,fill:"none",stroke:`var(--t-${pk})`,"stroke-width":7*kl,"stroke-linecap":"round","stroke-linejoin":"round","stroke-dasharray":`${22*kl} ${10*kl}`},g);
    const hit=el("path",{d,fill:"none",stroke:"transparent","stroke-width":70,style:"cursor:pointer"},g);
    M[pk+"Stops"].forEach((pi,j)=>{
      const [x,y]=M[pk][pi];
      const sg=el("g",{},g);
      el("circle",{cx:x,cy:y,r:60*k,class:"hit"},sg);
      if (chosen && j===idx) el("circle",{cx:x,cy:y,r:32*k,class:"pulse-ring",stroke:"var(--gold)"},sg);
      const solved = chosen && st.solved[j], R0 = (pk==="hard"?34:29)*k, cur = chosen && j===idx;
      medal(sg,x,y,R0,{text:solved?"✓":String(j+1),fs:(pk==="hard"?32:27)*k,fill:cur?"#fff":`var(--t-${pk})`,fg:cur?`var(--t-${pk})`:"#fff",sw:(chosen&&j===idx?8:6)*Math.min(k,1.4)});
      if (choose) keyActivate(sg,()=>choosePath(bk,pk));
    });
    if (choose && k<1.3){ const lp=M.labels[pk]; const lab=pill(g, lp[0], lp[1], P.label, {fs:28,fg:"#fff",bg:`var(--t-${pk})`});
      if (choose) keyActivate(lab,()=>choosePath(bk,pk)); }
    if (choose) hit.addEventListener("click",()=>choosePath(bk,pk));
  }
  medal(svg,M.entry[0],M.entry[1],18*kl,{text:"▲",fs:15*kl,sw:4});
  medal(svg,M.goal[0],M.goal[1],22*kl,{text:"★",fs:24*kl,fill:"var(--gold)",fg:"#fff",sw:4});
  if (st) return renderTask(bk, st, idx, b);
  const opts = [
    ["hard","1 сложная","одна задача — подумать подольше"],
    ["mid","2 средние","две задачи среднего уровня"],
    ["easy","3 лёгкие","три быстрые задачи"]];
  document.getElementById("taskArea").innerHTML = `<section class="card compact">
    <h2>Выбери тропу</h2>
    <div class="paths">${opts.map(([pk,l,sub])=>`<button class="pathbtn ${pk}" data-p="${pk}"><span class="pb-n">${PATHS[pk].n}</span><span class="pb-t"><b>${l.split(" ")[1]}</b><small>${sub}</small></span><span aria-hidden="true">→</span></button>`).join("")}</div>
  </section>`;
  document.querySelectorAll("[data-p]").forEach(x=>x.onclick=()=>choosePath(bk,x.dataset.p));
}

/* формулы в задачах записаны в LaTeX: $...$ → KaTeX (если библиотека не загрузилась, остаётся текст) */
function renderMath(node){
  if (!node || typeof renderMathInElement!=="function") return;
  try{ renderMathInElement(node,{delimiters:[{left:"$$",right:"$$",display:true},{left:"$",right:"$",display:false}],throwOnError:false,strict:false}); }catch(e){}
}

/* длинное условие: вопрос — отдельной строкой */
function fmtQ(q){
  if (q.replace(/<[^>]+>/g,"").length < 80) return q;
  const m = q.match(/^([\s\S]*[.!»)>])\s+((?=[А-ЯЁA-Z«])(?:[^.!?<>]|<[^>]+>)*\?(?:\s*\([^)]*\))?)\s*$/);
  if (!m || m[1].replace(/<[^>]+>/g,"").length < 25) return q;
  return `${m[1]}<span class="ask">${m[2]}</span>`;
}
/* «Быки и коровы»: ходы из условия — табличкой, по строке на ход */
function bcTable(q){
  const re=/(\d{3,4})\s*→\s*(\d+)\s*бык[а-яё]*,\s*(\d+)\s*коров[а-яё]*/g, mv=[...q.matchAll(re)];
  if (mv.length<2) return q;
  const last=mv[mv.length-1], intro=q.slice(0,mv[0].index).trim(), tail=q.slice(last.index+last[0].length).replace(/^[\s.;]+/,"");
  return `${intro}<table class="bc"><tr><th>Ход</th><th>🐂 быки</th><th>🐄 коровы</th></tr>${mv.map(m=>`<tr><td>${m[1]}</td><td>${m[2]}</td><td>${m[3]}</td></tr>`).join("")}</table>${tail}`;
}
function renderTask(bk, st, idx, b){
  const t = byId[st.tasks[idx]], wrong = st.wrong[idx];
  const dots = st.solved.map((v,j)=>`<i class="${v?"done":j===idx?"cur":""} ${st.path}"></i>`).join("");
  document.getElementById("taskArea").innerHTML = `
  <section class="card task" id="taskCard">
    <div class="task-head"><span class="tag ${st.path}">${PATHS[st.path].label}</span><span class="tdots">${dots}</span></div>
    ${/Быки и коровы/.test(t.q) ? `<div class="rules"><b>Как играть в «Быки и коровы»</b>
      <div class="rules-row"><span class="rb bull">🐂 бык</span><span>цифра есть в числе и стоит <b>на своём месте</b></span></div>
      <div class="rules-row"><span class="rb cow">🐄 корова</span><span>цифра есть в числе, но <b>на другом месте</b></span></div>
      <div class="rules-ex">Загадано <code>482</code>, ход <code>418</code> → 1 бык (4) и 1 корова (8)</div></div>` : ""}
    <div class="task-q">${fmtQ(bcTable(t.q))}</div>
    <div class="answer-row">
      <input type="text" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"
        inputmode="${t.n?"decimal":"text"}" placeholder="${t.n?"Ответ — число":"Ответ — одно слово"}" aria-label="Ответ">
      <button class="btn" id="check">Проверить</button>
    </div>
    <div id="msg" class="msg hidden" role="status"></div>
    <div id="hint" class="hint ${wrong>=CONFIG.hintAfter?"":"hidden"}"><b>Подсказка:</b> ${t.h}</div>
    <div class="task-foot">${(S.swaps||{})[bk] ? "" : `<button class="linkbtn" id="swap" title="Можно один раз на острове">↻ Другая задача · 1 раз</button>`}<button class="linkbtn" id="change">Сменить тропу</button></div>
    <div id="changeBox" class="confirm hidden"><p>Решённые задачи этого острова не сохранятся. Сменить тропу?</p>
      <div class="row"><button class="btn" id="chYes">Да, сменить</button><button class="btn secondary" id="chNo">Остаться</button></div></div>
  </section>`;
  renderMath(document.getElementById("taskCard"));
  const ans=document.getElementById("ans"), msg=document.getElementById("msg");
  ans.oninput=()=>msg.classList.add("hidden");
  const check=()=>{
    const v=ans.value.trim();
    if(!v){ msg.className="msg bad"; msg.textContent="Сначала введи ответ."; ans.focus(); return; }
    if (hash(norm(v))===t.k){
      st.solved[idx]=true; save();
      const last = st.solved.every(Boolean);
      msg.className="msg ok"; msg.textContent = last ? `Верно! Остров «${b.title}» пройден 🎉` : "Верно! Следующая задача открыта ✨";
      ans.disabled=true; document.getElementById("check").disabled=true;
      burst(document.getElementById("taskCard")); try{ navigator.vibrate && navigator.vibrate(40); }catch(e){}
      setTimeout(()=> last ? go({screen:"hub"}) : render(), last?1500:1000);
    } else {
      st.wrong[idx]++; save();
      const left=CONFIG.hintAfter-st.wrong[idx];
      msg.className="msg bad"; msg.textContent = left>0 ? `Пока неверно — попробуй ещё! До подсказки: ${left}` : "Пока неверно. Загляни в подсказку ниже 👇";
      if (st.wrong[idx]>=CONFIG.hintAfter) document.getElementById("hint").classList.remove("hidden");
      const c=document.getElementById("taskCard"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake");
      ans.select();
    }
  };
  document.getElementById("check").onclick=check; ans.onkeydown=e=>{ if(e.key==="Enter") check(); };
  // «Другая задача»: меняем только текущую нерешённую на случайную того же уровня; решённые остаются
  const swapBtn=document.getElementById("swap");
  if(swapBtn) swapBtn.onclick=()=>{
    if((S.swaps||{})[bk]) return;
    st.seen = st.seen || [...st.tasks];
    let pool = TASKS.filter(x=>x.id.startsWith(bk+"-") && x.level===st.path && !st.tasks.includes(x.id) && !st.seen.includes(x.id)).map(x=>x.id);
    if (!pool.length){ st.seen=[...st.tasks]; pool = TASKS.filter(x=>x.id.startsWith(bk+"-") && x.level===st.path && !st.tasks.includes(x.id)).map(x=>x.id); }
    if (!pool.length) return;
    const nid = pool[Math.floor(Math.random()*pool.length)];
    st.tasks[idx]=nid; st.seen.push(nid); st.wrong[idx]=0;
    S.swaps=S.swaps||{}; S.swaps[bk]=1;
    S.dealt=S.dealt||{}; S.dealt[bk]=S.dealt[bk]||{}; S.dealt[bk][st.path]=[...st.tasks];
    save(); render();
  };
  document.getElementById("change").onclick=()=>document.getElementById("changeBox").classList.remove("hidden");
  document.getElementById("chNo").onclick=()=>document.getElementById("changeBox").classList.add("hidden");
  document.getElementById("chYes").onclick=()=>{ delete S.blocks[bk]; save(); render(); };
}

/* Маленький салют из конфетти при верном ответе */
function burst(host){
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colors=["var(--gold)","var(--teal)","var(--t-easy)","var(--t-mid)","var(--t-hard)"];
  for (let i=0;i<22;i++){
    const p=document.createElement("i"); p.className="spark";
    const a=Math.random()*Math.PI*2, r=60+Math.random()*90;
    p.style.cssText=`background:${colors[i%5]};--dx:${Math.cos(a)*r}px;--dy:${Math.sin(a)*r-40}px`;
    host.appendChild(p); setTimeout(()=>p.remove(),900);
  }
}

function choosePath(bk, pk){
  const P=PATHS[pk];
  S.dealt=S.dealt||{}; S.dealt[bk]=S.dealt[bk]||{};
  const tasks = S.dealt[bk][pk] || pick(bk,pk,P.n);
  S.dealt[bk][pk]=tasks;
  S.blocks[bk]={path:pk, tasks:[...tasks], solved:Array(P.n).fill(false), wrong:Array(P.n).fill(0)};
  save(); render();
if ("serviceWorker" in navigator && location.protocol==="https:"){
  navigator.serviceWorker.register("sw.js", {updateViaCache:"none"}).then(r=>r.update()).catch(()=>{});
  // пришла новая версия сайта — один раз тихо перезагружаем страницу (прогресс хранится отдельно и не теряется)
  let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(!reloaded && navigator.serviceWorker.controller){ reloaded=true; location.reload(); } });
}
  window.scrollTo({top:0,behavior:"smooth"});
}

function renderFinal(){
  const allHard = BLOCKS.every(b=>S.blocks[b.key] && S.blocks[b.key].path==="hard");
  const fin=new Date(S.finishedAt), two=n=>String(n).padStart(2,"0");
  app.innerHTML = `
  <section class="card final" style="padding:0;overflow:hidden">
    ${innerWidth>=760 ? `
    <svg class="summit-art wide" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Золотая монета с логотипом ИМИ">
      <defs><clipPath id="coinClip"><circle cx="804" cy="414" r="84"/></clipPath></defs>
      <image href="${IMG.finWide}" x="0" y="0" width="1600" height="900"/>
      <image href="${IMG.imi}" x="718" y="328" width="172" height="172" clip-path="url(#coinClip)" class="seal-img"/>
    </svg>` : `
    <svg class="summit-art" viewBox="0 0 1024 1024" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Золотая монета с логотипом ИМИ">
      <defs><clipPath id="coinClip"><circle cx="514" cy="474" r="92"/></clipPath></defs>
      <image href="${IMG.fin}" x="0" y="0" width="1024" height="1024"/>
      <image href="${IMG.imi}" x="420" y="380" width="188" height="188" clip-path="url(#coinClip)" class="seal-img"/>
    </svg>`}
    <div style="padding:clamp(14px,3vw,26px)">
      ${S.ava?`<img class="fin-ava" src="${heroImg(S.ava)}" alt="" width="96" height="96">`:""}
      <div class="big">Квест пройден!</div>
      <div class="name">${esc(S.name)} ${esc(S.surname||"")}</div>
      ${S.school?`<div class="muted">${esc(S.school)}</div>`:""}
      <div class="clock" id="clock"></div>
      <p class="muted">Все три острова пройдены в ${two(fin.getHours())}:${two(fin.getMinutes())}</p>
      ${CONFIG.bonusEnabled && allHard ? `<p><span class="tag hard">★ Все острова — по сложным тропам</span></p>` : ""}
      <p class="show"><b>Покажи этот экран волонтёру на стойке ИМИ — и штамп твой!</b></p>
      <p class="muted small">А потом — на следующую станцию 🏃</p>
    </div>
  </section>
  ${Rank.on()?`<section class="card rank-card hidden" id="rankCard"></section>`:""}
  <a class="card fin-more" href="station.html"><span class="fm-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg></span><span><b>Ещё на станции ИМИ</b><small>карта и глобус · три геометрии · «Быки и коровы»</small></span><span class="fm-go" aria-hidden="true">→</span></a>
  <section class="card"><h2>Оставайся на связи с ИМИ</h2>
    <div class="links">${CONFIG.links.map((l,k)=>`<a class="lnk${k===0?" main":""}" href="${l.url}" target="_blank" rel="noopener">${l.img?`<img class="ava" src="${l.img}" alt="" width="40" height="40" loading="lazy">`:""}<span class="lt"><b>${esc(l.title)}</b><small>${esc(l.sub)}</small></span><span aria-hidden="true">→</span></a>`).join("")}</div>
  </section>`;
  const tick=()=>{ const d=new Date(), c=document.getElementById("clock"); if(c) c.textContent=`${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
  tick(); timers.push(setInterval(tick,1000));
  const drawRank=d=>{ const c=document.getElementById("rankCard"); if(!c||!d||!d.place) return;
    const mmss=s=>`${Math.floor(s/60)}:${two(s%60)}`, medal=["🥇","🥈","🥉"];
    c.innerHTML=`<h2>Рейтинг сегодня</h2>
      <div class="rk-me"><span class="rk-place">${d.place}</span><div><b>Ты ${d.place}-й из ${d.total}</b><small>по времени прохождения: ${mmss(Math.round((S.finishedAt-S.startedAt)/1000))}</small></div></div>
      ${d.school&&d.school.n>0?`<div class="rk-sch">🏫 <b>${esc(fixSchool(d.school.school))}</b>: ${d.school.n>1?`ты ${d.school.place}-й из ${d.school.n} в своей школе`:"ты пока первый из своей школы — зови друзей!"}</div>`:""}
      <ol class="rk-top">${(d.top||[]).map((r,i)=>`<li><span>${medal[i]}</span><img src="${HEROES.some(h=>h.id===r.ava)?heroImg(r.ava):IMG.imi}" alt=""><b>${esc(r.name)}</b><small>${esc(fixSchool(r.school||""))}</small><span class="rk-t">${mmss(r.sec)}</span></li>`).join("")}</ol>
      <a class="btn secondary rk-all" href="board.html?me=${encodeURIComponent(S.rankId)}">Весь рейтинг →</a>`;
    c.classList.remove("hidden"); };
  if(S.rankCache) drawRank(S.rankCache);                       // сразу из памяти — без мигания при возврате назад
  Rank.place(!!S.rankCache).then(d=>{ if(d&&d.place){ S.rankCache=d; save(); drawRank(d); } });
}

/* ---------- рейтинг: отправка результата в Google Таблицу (с очередью, если нет сети) ---------- */
const Rank = {
  QKEY: "imi_rank_queue",
  on(){ return !!(CONFIG.rankUrl); },
  dev(){ let d=safeGet("imi_dev"); if(!d){ d=Math.random().toString(36).slice(2,10); safeSet("imi_dev",d); } return d; },
  submit(){
    if(!this.on() || !S.finishedAt) return;
    const paths = BLOCKS.map(b=>S.blocks[b.key] ? S.blocks[b.key].path : "").join(",");
    const errors = BLOCKS.reduce((a,b)=>a+(S.blocks[b.key]? S.blocks[b.key].wrong.reduce((x,y)=>x+y,0):0),0);
    const row = {id:this.dev()+"-"+S.finishedAt, name:S.name.trim().split(/\s+/)[0].slice(0,20), surname:(S.surname||"").trim().slice(0,40), school:normSchool(S.school).slice(0,60), ava:S.ava||"",
      start:S.startedAt||"", finish:S.finishedAt, sec:S.startedAt?Math.round((S.finishedAt-S.startedAt)/1000):"", paths, errors};
    S.rankId=row.id; save();
    let q=[]; try{ q=JSON.parse(safeGet(this.QKEY)||"[]"); }catch(e){}
    if(!q.some(x=>x.id===row.id)) q.push(row);
    safeSet(this.QKEY, JSON.stringify(q)); this.flush();
  },
  flush(){
    if(!this.on() || !navigator.onLine) return;
    let q=[]; try{ q=JSON.parse(safeGet(this.QKEY)||"[]"); }catch(e){}
    q.forEach(row=>{
      fetch(CONFIG.rankUrl,{method:"POST",mode:"no-cors",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(row)})
        .then(()=>{ let r=[]; try{ r=JSON.parse(safeGet(this.QKEY)||"[]"); }catch(e){} safeSet(this.QKEY, JSON.stringify(r.filter(x=>x.id!==row.id))); })
        .catch(()=>{});
    });
  },
  async place(quick){
    if(!this.on() || !S.rankId || !S.startedAt) return null;
    try{
      if(!quick) await new Promise(r=>setTimeout(r,1500));
      const d = await (await fetch(CONFIG.rankUrl+"?place="+encodeURIComponent(S.rankId))).json();
      return d && d.place ? d : null;
    }catch(e){ return null; }
  }
};
addEventListener("online", ()=>Rank.flush());
setTimeout(()=>Rank.flush(), 3000);

/* ---------- подсказки про меню: всплывают время от времени ---------- */
const HINTS = [
  "Каналы ИМИ — поступление, студсовет, СТЭМ — в меню ☰",
  "Забыл правила? Они в меню ☰",
  "Застрял? Остров можно отложить и вернуться позже — всё сохранится",
  "Через меню ☰ можно быстро перейти на любой остров",
  "В меню ☰ есть тёмная тема"
];
const HINT_EVERY = 75*1000;   // не чаще раза в 75 секунд
function maybeHint(){
  const now=Date.now(), last=+(safeGet("imi_hint_t")||0);
  if (now-last < HINT_EVERY) return;
  const i=+(safeGet("imi_hint_i")||0) % HINTS.length;
  safeSet("imi_hint_t",String(now)); safeSet("imi_hint_i",String(i+1));
  setTimeout(()=>showHint(HINTS[i]), 1200);
}
function showHint(text){
  let t=document.getElementById("toast");
  if (!t){ t=document.createElement("div"); t.id="toast"; t.className="toast"; t.setAttribute("role","status"); document.body.appendChild(t); }
  t.innerHTML=`<span>${esc(text)}</span><button class="toast-btn" id="toastOpen">Открыть</button><button class="toast-x" id="toastX" aria-label="Скрыть">✕</button>`;
  t.classList.add("show"); menuBtn.classList.remove("ping"); void menuBtn.offsetWidth; menuBtn.classList.add("ping");
  const hide=()=>{ t.classList.remove("show"); menuBtn.classList.remove("ping"); };
  document.getElementById("toastOpen").onclick=()=>{ hide(); openMenu(/правил/.test(text)); };
  document.getElementById("toastX").onclick=hide;
  clearTimeout(showHint._t); showHint._t=setTimeout(hide,6500);
}

/* ---------- боковое меню (бургер) ---------- */
const drawer=document.getElementById("drawer"), scrim=document.getElementById("scrim"), menuBtn=document.getElementById("menuBtn");
function openMenu(openHow=false){
  renderDrawer(openHow);
  drawer.classList.add("open"); drawer.removeAttribute("inert"); drawer.setAttribute("aria-hidden","false");
  scrim.classList.remove("hidden"); requestAnimationFrame(()=>scrim.classList.add("show"));
  menuBtn.setAttribute("aria-expanded","true"); document.getElementById("menuClose").focus();
}
function closeMenu(){
  if (!drawer.classList.contains("open")) return;
  drawer.classList.remove("open"); drawer.setAttribute("inert",""); drawer.setAttribute("aria-hidden","true");
  scrim.classList.remove("show"); setTimeout(()=>scrim.classList.add("hidden"),250);
  menuBtn.setAttribute("aria-expanded","false");
}
menuBtn.onclick=()=>openMenu(!S.name); scrim.onclick=closeMenu;
document.getElementById("menuClose").onclick=()=>{ closeMenu(); menuBtn.focus(); };
document.addEventListener("keydown",e=>{ if(e.key==="Escape") closeMenu(); });

function renderDrawer(openHow=false){
  const started = !!S.name, done = BLOCKS.filter(b=>blockDone(b.key)).length;
  const dark = (document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"))==="dark";
  document.getElementById("drawerBody").innerHTML = `
    ${started ? `<div class="dr-sec"><div class="dr-who"><span class="dr-ava">${S.ava?`<img src="${heroImg(S.ava)}" alt="">`:esc(S.name.trim()[0]||"?").toUpperCase()}</span>
        <div><b>${esc(S.name)} ${esc(S.surname||"")}</b><div class="dr-bar">${BLOCKS.map(b=>`<i class="${blockDone(b.key)?"done":S.blocks[b.key]?"on":""}"></i>`).join("")}</div>
        <small>Островов пройдено: ${done} из 3</small></div></div>
      <button class="dr-item" data-go="hub"><span>🗺</span>Карта</button>
      ${BLOCKS.map(b=>{ const st=S.blocks[b.key], d=blockDone(b.key);
        return `<button class="dr-item" data-go="${b.key}"><span class="dr-ic${d?" done":""}">${d?"✓":esc(b.ico)}</span>${b.title}<small>${d?"пройден":st?`${solvedCount(b.key)}/${st.solved.length}`:""}</small></button>`; }).join("")}
    </div>` : ""}
    <details class="dr-sec dr-det" id="drHow"${openHow?" open":""}><summary><h3>Как это работает</h3></summary>
      <ol class="dr-how">
        <li><span class="n">1</span><div><b>Выбери остров</b><small>любой, порядок не важен</small></div></li>
        <li><span class="n">2</span><div><b>Выбери тропу</b><div class="chips"><span class="chip-t hard">1 сложная</span><span class="chip-t mid">2 средние</span><span class="chip-t easy">3 лёгкие</span></div></div></li>
        <li><span class="n">3</span><div><b>Пройди все 3 острова</b><small>покажи финальный экран волонтёру — получи штамп</small></div></li>
      </ol>
      <div class="dr-tip">💡 Остров можно отложить и вернуться — прогресс сохранится</div>
    </details>
    <div class="dr-sec"><h3>Ещё на станции ИМИ</h3>
      <a class="dr-item st-nav" href="station.html"><span class="st-ic st-station"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/></svg></span><span class="st-tx"><b>Интерактивы</b><small>карта и глобус, три геометрии, быки и коровы</small></span></a></div>
    <div class="dr-sec"><h3>ИМИ МПГУ</h3>
      <div class="dr-links">${CONFIG.links.map((l,k)=>`<a class="dr-link${k===0?" main":""}" href="${l.url}" target="_blank" rel="noopener">${l.img?`<img class="ava" src="${l.img}" alt="" width="28" height="28" loading="lazy">`:""}<b>${esc(l.title)}</b><small>${l.sub==="Telegram"?"TG":"VK"}</small></a>`).join("")}</div></div>
    <div class="dr-sec dr-row">
      <button class="dr-mini" id="drTheme">${dark?"☀️ Светлая":"🌙 Тёмная"}</button>
      ${started ? `<button class="dr-mini danger" id="drReset">↺ Заново</button>` : ""}
    </div>
    ${started ? `<div id="drResetBox" class="confirm hidden"><p class="small">Сбросить весь прогресс на этом телефоне?</p>
      <div class="row"><button class="btn" id="resetYes">Да, сбросить</button><button class="btn secondary" id="resetNo">Отмена</button></div></div>` : ""}
    <div class="dr-ver">версия ${VERSION}</div>
    </div>`;
  drawer.querySelectorAll("[data-go]").forEach(x=>x.onclick=()=>{ const g=x.dataset.go; closeMenu();
    go(g==="hub"?{screen:"hub"}:{screen:"block",block:g}); });
  document.getElementById("drTheme").onclick=()=>{ toggleTheme(); renderDrawer(document.getElementById("drHow").open); };
  if (started){
    document.getElementById("drReset").onclick=()=>document.getElementById("drResetBox").classList.remove("hidden");
    document.getElementById("resetNo").onclick=()=>document.getElementById("drResetBox").classList.add("hidden");
    document.getElementById("resetYes").onclick=()=>{ S=fresh(); safeDel(STORE); closeMenu(); try{ history.replaceState({v:S.view},""); }catch(e){} render(); window.scrollTo(0,0); };
  }
}

render();
if ("serviceWorker" in navigator && location.protocol==="https:"){
  navigator.serviceWorker.register("sw.js", {updateViaCache:"none"}).then(r=>r.update()).catch(()=>{});
  // пришла новая версия сайта — один раз тихо перезагружаем страницу (прогресс хранится отдельно и не теряется)
  let reloaded=false;
  navigator.serviceWorker.addEventListener("controllerchange", ()=>{ if(!reloaded && navigator.serviceWorker.controller){ reloaded=true; location.reload(); } });
}

/* если имя ввели ещё на старой версии без фильтра — просим ввести заново */
if(S.name && typeof isRude==="function" && isRude(S.name,S.surname,S.school)){
  S.name=""; S.surname=""; S.school=""; S.finishedAt=null; S.view={screen:"start"}; save(); go({screen:"start"});
}

/* ---------- автообновление: вкладка, открытая давно, сама подтягивает новую версию ---------- */
async function checkUpdate(){
  try{
    const t = await (await fetch("js/config.js?check="+Date.now(), {cache:"no-store"})).text();
    const v = (t.match(/VERSION = "([^"]+)"/)||[])[1];
    if(v && v!==VERSION){
      const scr = S.view && S.view.screen;
      if(scr!=="task" || !S.name){ location.replace(location.pathname+"?v="+encodeURIComponent(v.split(" ")[0])); }   // посреди задачи не дёргаем
    }
  }catch(e){}
}
document.addEventListener("visibilitychange", ()=>{ if(document.visibilityState==="visible") checkUpdate(); });
setInterval(checkUpdate, 3*60*1000);
setTimeout(checkUpdate, 2000);
