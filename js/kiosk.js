/* Режим стенда (?stand=1): весь экран без вкладок и адресной строки, без меню и внешних ссылок,
   экран не гаснет, курсор прячется, по простою страница сама возвращается в исходный вид.
   Выход для ведущего: держать палец/мышь 3 секунды в левом верхнем углу (или Esc на клавиатуре). */
(() => {
  const qs = new URLSearchParams(location.search);
  if (!qs.has('stand')) return;
  const me = document.currentScript, IDLE = +(me && me.dataset.idle || 0);   // секунд до сброса, 0 — не сбрасывать
  const root = document.documentElement; root.classList.add('kiosk');
  const css = document.createElement('style');
  css.textContent = `
  html.kiosk, html.kiosk body{overscroll-behavior:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
  html.kiosk .kiosk-hide{display:none!important}
  html.kiosk.idle-cursor, html.kiosk.idle-cursor *{cursor:none!important}
  .kz-start{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;
    background:rgba(11,22,38,.86);color:#fff;font:600 20px/1.35 Inter,system-ui,sans-serif;text-align:center;padding:24px;cursor:pointer}
  .kz-start b{font-size:34px;font-weight:900}
  .kz-start span.kz-btn{background:#1f9e97;border-radius:99px;padding:16px 34px;font-size:24px;font-weight:800;box-shadow:0 8px 30px rgba(0,0,0,.35)}
  .kz-start small{opacity:.7;font-size:15px;max-width:560px}
  .kz-fs{position:fixed;right:14px;bottom:14px;z-index:9998;width:52px;height:52px;border-radius:50%;border:0;background:rgba(31,158,151,.92);color:#fff;font-size:24px;box-shadow:0 6px 18px rgba(0,0,0,.3);cursor:pointer}
  .kz-corner{position:fixed;left:0;top:0;width:70px;height:70px;z-index:9997}
  .kz-ring{position:fixed;left:10px;top:10px;width:50px;height:50px;border-radius:50%;border:4px solid #1f9e97;border-right-color:transparent;z-index:9999;animation:kzspin 1s linear infinite;display:none}
  @keyframes kzspin{to{transform:rotate(360deg)}}`;
  document.head.appendChild(css);
  // без масштабирования щипком — чтобы страницу не «уронили» на стенде
  const vp = document.querySelector('meta[name=viewport]'); if (vp) vp.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover';

  const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement;
  async function goFull(){
    try { const el = root; await (el.requestFullscreen ? el.requestFullscreen({navigationUI: 'hide'}) : el.webkitRequestFullscreen && el.webkitRequestFullscreen()); } catch(e){}
    try { screen.orientation && screen.orientation.lock && await screen.orientation.lock(screen.orientation.type).catch(() => {}); } catch(e){}
    wake();
  }
  let lock = null;
  async function wake(){ try { if ('wakeLock' in navigator && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } } catch(e){} }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  // стартовый экран: полноэкранный режим можно включить только касанием
  const start = document.createElement('div'); start.className = 'kz-start';
  start.innerHTML = '<b>Режим стенда</b><span class="kz-btn">Нажми, чтобы начать</span><small>Страница развернётся на весь экран. Выход для ведущего — подержать палец 3 секунды в левом верхнем углу.</small>';
  start.onclick = async () => { await goFull(); start.remove(); };
  const fsBtn = document.createElement('button'); fsBtn.className = 'kz-fs'; fsBtn.type = 'button'; fsBtn.textContent = '⛶'; fsBtn.title = 'На весь экран'; fsBtn.hidden = true;
  fsBtn.onclick = goFull;
  const syncFs = () => { fsBtn.hidden = !!fsOn() || !!start.isConnected; };
  document.addEventListener('fullscreenchange', syncFs); document.addEventListener('webkitfullscreenchange', syncFs);

  // выход для ведущего: удержание в левом верхнем углу
  const corner = document.createElement('div'); corner.className = 'kz-corner';
  const ring = document.createElement('div'); ring.className = 'kz-ring';
  let holdT = 0;
  const holdStart = e => { e.preventDefault(); ring.style.display = 'block'; holdT = setTimeout(() => {
    try { (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch(e){}
    qs.delete('stand'); location.replace(location.pathname + (qs.toString() ? '?' + qs : '') + location.hash); }, 3000); };
  const holdEnd = () => { clearTimeout(holdT); ring.style.display = 'none'; };
  corner.addEventListener('pointerdown', holdStart); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => corner.addEventListener(t, holdEnd));

  // никуда не уходим со страницы: ссылки на другие страницы и наружу не работают
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]'); if (!a) return;
    const u = new URL(a.getAttribute('href'), location.href);
    if (u.origin !== location.origin || u.pathname !== location.pathname) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  document.addEventListener('contextmenu', e => e.preventDefault());

  // курсор прячется, если мышь не двигалась 3 секунды; по простою — сброс в исходный вид
  let curT = 0, last = Date.now(), touched = false;
  const act = () => { last = Date.now(); touched = true; root.classList.remove('idle-cursor'); clearTimeout(curT); curT = setTimeout(() => root.classList.add('idle-cursor'), 3000); };
  ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'].forEach(t => addEventListener(t, act, {passive: true}));
  act(); touched = false;
  if (IDLE > 0) setInterval(() => {
    if (!touched || Date.now() - last < IDLE * 1000) return;
    sessionStorage.setItem('kz_resume', '1'); location.reload();
  }, 5000);

  const mount = () => {
    document.body.append(corner, ring, fsBtn);
    // после автосброса страница сама остаётся в режиме стенда; если полный экран слетел — покажется кнопка ⛶
    if (sessionStorage.getItem('kz_resume')) { sessionStorage.removeItem('kz_resume'); wake(); }
    else document.body.appendChild(start);
    syncFs();
  };
  if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);
})();
