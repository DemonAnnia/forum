/* Вкладка «Три геометрии»: треугольник на плоскости, на шаре и на плоскости Лобачевского (круг Пуанкаре).
   Вершины тянутся пальцем/мышью, сумма углов считается вживую. Нужен d3-geo (для глобуса). */
(() => {
const NS = "http://www.w3.org/2000/svg", S = 320, deg = 180 / Math.PI;
const el = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (p) p.appendChild(e); return e; };
// целые углы, которые в сумме дают округлённую сумму (чтобы «57 + 58 + 65 = 180» всегда сходилось)
const ints = a => { const t = Math.round(a.reduce((x, y) => x + y, 0)), f = a.map(Math.floor); let d = t - f.reduce((x, y) => x + y, 0);
  a.map((x, i) => [x - Math.floor(x), i]).sort((p, q) => q[0] - p[0]).forEach(([, i]) => { if (d > 0) { f[i]++; d--; } }); return f; };
const f1 = x => (Math.round(x * 10) / 10).toLocaleString("ru-RU", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const svgPt = (svg, e) => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * S / r.width, (e.clientY - r.top) * S / r.height]; };

/* общая логика перетаскивания: hit(x,y) → индекс вершины или -1; move(i,x,y); bg(dx,dy) — фон */
function draggable(svg, hit, move, bg) {
  let cur = null, last = null;
  svg.addEventListener("pointerdown", e => { const p = svgPt(svg, e); cur = hit(p); svg.dispatchEvent(new Event("g3grab")); last = p; try { svg.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  svg.addEventListener("pointermove", e => { if (cur === null) return; const p = svgPt(svg, e);
    if (cur >= 0) move(cur, p); else if (bg) bg(p[0] - last[0], p[1] - last[1], p, last); last = p; });
  const up = () => { cur = null; }; svg.addEventListener("pointerup", up); svg.addEventListener("pointercancel", up);
}
function nearest(pts, p, r) { let b = -1, bd = r * r; pts.forEach((q, i) => { if (!q) return; const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd) { bd = d; b = i; } }); return b; }
function angleLabels(g, P, angs, col) {
  const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3;
  P.forEach((p, i) => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1;
    let x = p[0] + dx / l * 26, y = p[1] + dy / l * 26;
    if (x < 16 || x > S - 16 || y < 12 || y > S - 12) { x = p[0] - dx / l * 30; y = p[1] - dy / l * 30; } // у края — подпись внутрь
    x = Math.max(16, Math.min(S - 16, x)); y = Math.max(12, Math.min(S - 12, y));
    const t = el("text", { x, y, class: "g3-ang", fill: col, "text-anchor": "middle", "dominant-baseline": "middle" }, g);
    t.textContent = ints(angs)[i] + "°"; });
}
function vertices(g, P, col) { P.forEach(p => el("circle", { cx: p[0], cy: p[1], r: 9, class: "g3-v", fill: col }, g)); }
function setOut(id, sum, extra) { const o = document.getElementById(id); o.querySelector(".g3-sum b").textContent = f1(sum) + "°"; o.querySelector(".g3-extra").innerHTML = extra; }

/* ---------- 1. Плоскость ---------- */
function plane() {
  const svg = document.getElementById("g3Plane"), col = "var(--g3-blue)";
  let P = [[70, 240], [260, 220], [150, 80]];
  const g = el("g", {}, svg);
  function draw() {
    g.innerHTML = "";
    for (let x = 20; x < S; x += 20) el("line", { x1: x, y1: 0, x2: x, y2: S, class: "g3-gl" }, g);
    for (let y = 20; y < S; y += 20) el("line", { x1: 0, y1: y, x2: S, y2: y, class: "g3-gl" }, g);
    el("path", { d: "M" + P.map(p => p.join(",")).join("L") + "Z", class: "g3-tri", fill: "var(--g3-blue-soft)", stroke: col }, g);
    const ang = P.map((p, i) => { const a = P[(i + 1) % 3], b = P[(i + 2) % 3];
      const u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]];
      return Math.acos(Math.max(-1, Math.min(1, (u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v) || 1)))) * deg; });
    angleLabels(g, P, ang, col); vertices(g, P, col);
    const s = ang.reduce((a, b) => a + b, 0);
    setOut("g3PlaneOut", s, `${ints(ang).join(" + ")} = ${Math.round(s)}°<br>Как ни тяни — ровно 180°.<br>Вокруг точки помещается ровно 6 правильных треугольников: 6 × 60° = 360°.`);
  }
  draggable(svg, p => nearest(P, p, 28), (i, p) => { P[i] = [Math.max(12, Math.min(S - 12, p[0])), Math.max(12, Math.min(S - 12, p[1]))]; draw(); });
  document.querySelector('[data-g3reset="plane"]').onclick = () => { P = [[70, 240], [260, 220], [150, 80]]; draw(); };
  draw();
}

/* ---------- 2. Шар ---------- */
function sphere() {
  const svg = document.getElementById("g3Sphere"), col = "var(--g3-teal)";
  const proj = d3.geoOrthographic().scale(S / 2 - 10).translate([S / 2, S / 2]).clipAngle(90).precision(.3);
  const path = d3.geoPath(proj), grat = d3.geoGraticule10();
  const START = [[-45, 0], [45, 0], [0, 90]];
  let V = START.map(v => v.slice()), rot = [0, -38, 0];
  const defs = el("defs", {}, svg), rg = el("radialGradient", { id: "g3shade", cx: "38%", cy: "32%", r: "72%" }, defs);
  [["0", "#fff", .55], [".45", "#fff", 0], [".8", "#0b2540", .12], ["1", "#0b2540", .32]].forEach(([o, c, a]) => el("stop", { offset: o, "stop-color": c, "stop-opacity": a }, rg));
  const g = el("g", {}, svg);
  const vec = ([lo, la]) => { lo /= deg; la /= deg; return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)]; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const tang = (a, b) => { const d = dot(a, b), t = [b[0] - d * a[0], b[1] - d * a[1], b[2] - d * a[2]], l = Math.hypot(...t) || 1; return t.map(x => x / l); };
  function draw() {
    proj.rotate(rot); g.innerHTML = "";
    el("path", { d: path({ type: "Sphere" }), class: "g3-sea" }, g);
    el("path", { d: path(grat), class: "g3-grat" }, g);
    const edge = (a, b) => { const it = d3.geoInterpolate(a, b); return d3.range(41).map(k => it(k / 40)); };
    const ring = edge(V[0], V[1]).concat(edge(V[1], V[2]).slice(1), edge(V[2], V[0]).slice(1));
    // треугольник на шаре: заливка — меньшая из двух частей сферы
    const poly = { type: "Polygon", coordinates: [ring] };
    const P2 = d3.geoArea(poly) > 2 * Math.PI ? { type: "Polygon", coordinates: [ring.slice().reverse()] } : poly;
    el("path", { d: path(P2) || "", class: "g3-tri", fill: "var(--g3-teal-soft)", stroke: col }, g);
    el("path", { d: path({ type: "Sphere" }), class: "g3-sun", fill: "url(#g3shade)" }, g);
    el("path", { d: path({ type: "Sphere" }), class: "g3-rim" }, g);
    const U = V.map(vec);
    const ang = U.map((a, i) => Math.acos(Math.max(-1, Math.min(1, dot(tang(a, U[(i + 1) % 3]), tang(a, U[(i + 2) % 3]))))) * deg);
    const center = [-rot[0], -rot[1]], vis = V.map(v => d3.geoDistance(v, center) < Math.PI / 2);
    const P = V.map(v => proj(v));
    if (vis.every(Boolean)) { el("path", { d: "M" + P.map(p => p.join(",")).join("L") + "Z", class: "g3-ghost", fill: "none" }, g); angleLabels(g, P, ang, col); }
    P.forEach((p, i) => { if (vis[i]) el("circle", { cx: p[0], cy: p[1], r: 9, class: "g3-v", fill: col }, g); });
    const s = ang.reduce((a, b) => a + b, 0), ex = s - 180;
    const area = ex / deg * 6371 * 6371 / 1e6;   // если шар — Земля, площадь треугольника в млн км²
    setOut("g3SphereOut", s, `${ints(ang).join(" + ")} = ${Math.round(s)}°<br>Лишние <b>${f1(ex)}°</b> растут вместе с площадью: на Земле такой треугольник — ≈ ${area < 10 ? f1(area) : Math.round(area)} млн км².`);
  }
  draggable(svg,
    p => { const pts = V.map(v => d3.geoDistance(v, [-rot[0], -rot[1]]) < Math.PI / 2 ? proj(v) : null); return nearest(pts, p, 28); },
    (i, p) => { const ll = proj.invert(p); if (ll && d3.geoDistance(ll, [-rot[0], -rot[1]]) < Math.PI / 2 * 0.98) { V[i] = ll; draw(); } },
    (dx, dy) => { rot = [rot[0] + dx * 0.45, Math.max(-89, Math.min(89, rot[1] - dy * 0.45)), 0]; draw(); });
  document.querySelector('[data-g3reset="sphere"]').onclick = () => { V = START.map(v => v.slice()); rot = [0, -38, 0]; draw(); };
  draw();
}

/* ---------- 3. Седло (геометрия Лобачевского): z = a(x² − y²), кривизна везде отрицательная ---------- */
function saddle() {
  const cv = document.getElementById("g3Hyper"), ctx = cv.getContext("2d"), AS = 0.5, C = S / 2, K = 132;
  const START = [[0.74 * Math.cos(1.75), 0.74 * Math.sin(1.75)], [0.74 * Math.cos(-0.35), 0.74 * Math.sin(-0.35)], [0.74 * Math.cos(-2.45), 0.74 * Math.sin(-2.45)]];
  let V = START.map(v => v.slice()), az = 0.35, el = 0.72, auto = true, sides = null, dpr = 1;
  const P = (x, y) => [x, y, AS * (x * x - y * y)];
  const view = q => { const ca = Math.cos(az), sa = Math.sin(az), x1 = q[0] * ca - q[1] * sa, y1 = q[0] * sa + q[1] * ca, ce = Math.cos(el), se = Math.sin(el);
    return [C + K * x1, C + 10 - K * (q[2] * ce + y1 * se), y1 * ce - q[2] * se]; };   // экранные x, y и глубина (больше — дальше)
  // кратчайший путь по поверхности: «натягиваем нитку» — минимизируем энергию ломаной
  function relax(pts, it) { const n = pts.length;
    for (let k = 0; k < it; k++) for (let i = 1; i < n - 1; i++) { const [x, y] = pts[i], a = P(...pts[i - 1]), b = P(...pts[i + 1]), c = P(x, y);
      const d = [2 * c[0] - a[0] - b[0], 2 * c[1] - a[1] - b[1], 2 * c[2] - a[2] - b[2]], zx = 2 * AS * x, zy = -2 * AS * y;
      const gx = d[0] + d[2] * zx, gy = d[1] + d[2] * zy, g11 = 1 + zx * zx, g12 = zx * zy, g22 = 1 + zy * zy, det = g11 * g22 - g12 * g12;
      pts[i] = [x - 0.5 * (g22 * gx - g12 * gy) / det, y - 0.5 * (g11 * gy - g12 * gx) / det]; }
    return pts; }
  const line = (p, q, N = 32) => Array.from({ length: N + 1 }, (_, i) => [p[0] + (q[0] - p[0]) * i / N, p[1] + (q[1] - p[1]) * i / N]);
  function solve(it) { sides = [0, 1, 2].map(i => { let sd = sides && sides[i]; if (!sd) sd = line(V[i], V[(i + 1) % 3]); else { sd[0] = V[i]; sd[sd.length - 1] = V[(i + 1) % 3]; } return relax(sd, it); }); }
  const tan = s => { const a = P(...s[0]), b = P(...s[1]), c = P(...s[2]), t = [0, 1, 2].map(k => (-3 * a[k] + 4 * b[k] - c[k]) / 2), l = Math.hypot(...t); return t.map(x => x / l); };
  // цвета из темы
  const probe = document.createElement("span"); document.body.appendChild(probe); probe.hidden = true;
  const rgb = v => { probe.style.color = v; const m = getComputedStyle(probe).color.match(/[\d.]+/g); return m.slice(0, 3).map(Number); };
  const mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t), css = c => `rgb(${c.map(x => Math.round(Math.max(0, Math.min(255, x)))).join(",")})`;
  let pal;
  function theme() { const card = rgb("var(--card)"), or = rgb("var(--g3-orange)"), dark = (card[0] + card[1] + card[2]) / 3 < 120;
    pal = { base: mix(card, or, dark ? .35 : .22), shade: mix(card, or, dark ? .1 : .7).map(x => x * (dark ? .55 : .8)), hi: mix(card, [255, 255, 255], dark ? .25 : .9), line: mix(card, or, dark ? .55 : .45), or, card, ink: rgb("var(--text)") }; }
  const L = (() => { const l = [-0.45, -0.35, 0.82], n = Math.hypot(...l); return l.map(x => x / n); })();
  function fit() { dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = S * dpr; cv.height = S * dpr; }
  function draw() {
    if (!pal) theme(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, S, S);
    const NR = 14, NT = 64, quads = [];
    const pt = (i, j) => { const r = i / NR, t = j / NT * 2 * Math.PI; return [r * Math.cos(t), r * Math.sin(t)]; };
    const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el), cam = [-sa * ce * 0, 0, 0];
    const vdir = [Math.sin(az) * Math.cos(el) * 0 + (-sa) * 0, 0, 0];
    for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) {
      const cs = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], m = [(cs[0][0] + cs[2][0]) / 2, (cs[0][1] + cs[2][1]) / 2];
      const n0 = [-2 * AS * m[0], 2 * AS * m[1], 1], nl = Math.hypot(...n0), n = n0.map(x => x / nl);
      const pr = cs.map(c => view(P(...c))), d = (pr[0][2] + pr[1][2] + pr[2][2] + pr[3][2]) / 4;
      // какая сторона к нам: нормаль в координатах камеры
      const ny1 = n[0] * sa + n[1] * ca, facing = n[2] * se - ny1 * ce;       // >0 — смотрим на верхнюю сторону
      let lam = n[0] * L[0] + n[1] * L[1] + n[2] * L[2]; if (facing < 0) lam = -lam * 0.7;
      quads.push([d, pr, Math.max(0, lam)]); }
    quads.sort((a, b) => b[0] - a[0]);
    for (const [, pr, lam] of quads) { const t = Math.pow(lam, .9), c = mix(mix(pal.shade, pal.base, Math.min(1, t * 1.5)), pal.hi, Math.max(0, (t - .6) / .4) * .7);
      ctx.fillStyle = ctx.strokeStyle = css(c); ctx.lineWidth = .7; ctx.beginPath(); pr.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    // сетка
    ctx.strokeStyle = css(pal.line); ctx.globalAlpha = .55; ctx.lineWidth = 1;
    for (let k = -4; k <= 4; k++) for (const dir of [0, 1]) { const c = k / 5, mm = Math.sqrt(1 - c * c); ctx.beginPath();
      for (let i = 0; i <= 40; i++) { const u = -mm + 2 * mm * i / 40, q = view(P(...(dir ? [c, u] : [u, c]))); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.lineWidth = 1.6; ctx.beginPath();
    for (let i = 0; i <= 120; i++) { const t = i / 120 * 2 * Math.PI, q = view(P(Math.cos(t), Math.sin(t))); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke();
    // треугольник
    const ring = sides[0].concat(sides[1].slice(1), sides[2].slice(1)).map(q => view(P(...q)));
    ctx.beginPath(); ring.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
    ctx.fillStyle = `rgba(${pal.or.join(",")},.28)`; ctx.fill(); ctx.strokeStyle = css(pal.or); ctx.lineWidth = 4; ctx.lineJoin = "round"; ctx.stroke();
    const ang = [0, 1, 2].map(i => { const u = tan(sides[i]), w = tan(sides[(i + 2) % 3].slice().reverse()); return Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))) * deg; });
    const Pv = V.map(v => view(P(...v))), cx = (Pv[0][0] + Pv[1][0] + Pv[2][0]) / 3, cy = (Pv[0][1] + Pv[1][1] + Pv[2][1]) / 3, iv = ints(ang);
    ctx.font = "900 17px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    Pv.forEach((p, i) => { ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, 7); ctx.fillStyle = css(pal.or); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = css(pal.card); ctx.stroke();
      const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; let x = p[0] + dx / l * 27, y = p[1] + dy / l * 27;
      x = Math.max(18, Math.min(S - 18, x)); y = Math.max(12, Math.min(S - 12, y));
      ctx.lineWidth = 4; ctx.strokeStyle = css(pal.card); ctx.strokeText(iv[i] + "°", x, y); ctx.fillStyle = css(pal.ink); ctx.fillText(iv[i] + "°", x, y); });
    const s = ang.reduce((a, b) => a + b, 0);
    setOut("g3HyperOut", s, `${iv.join(" + ")} = ${Math.round(s)}°<br>Не хватает <b>${f1(180 - s)}°</b>. Чем больше треугольник, тем больше не хватает.`);
  }
  // мышь/палец
  const pos = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * S / r.width, (e.clientY - r.top) * S / r.height]; };
  function pick(p) { let best = -1, bd = 28 * 28, bz = 1e9; V.forEach((v, i) => { const q = view(P(...v)), d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; if (d < bd || (d < 400 && q[2] < bz)) { if (d < bd) bd = d; bz = q[2]; best = i; } }); return best; }
  function onSurface(p) { let best = null, bd = 1e9;                // ближайшая видимая точка седла под пальцем
    for (let i = 0; i <= 50; i++) for (let j = 0; j <= 50; j++) { const x = -1 + i / 25, y = -1 + j / 25; if (x * x + y * y > 0.9) continue;
      const q = view(P(x, y)), d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + 0 * q[2]; if (d < bd - 4 || (Math.abs(d - bd) <= 4 && q[2] < (best ? view(P(...best))[2] : 1e9))) { bd = d; best = [x, y]; } }
    if (!best) return null; let [x, y] = best, h = 0.02;
    for (let k = 0; k < 25; k++) { const f = (a, b) => { const q = view(P(a, b)); return (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2; }, f0 = f(x, y);
      const gx = (f(x + 1e-4, y) - f0) / 1e-4, gy = (f(x, y + 1e-4) - f0) / 1e-4, g = Math.hypot(gx, gy) || 1; const nx = x - h * gx / g, ny = y - h * gy / g;
      if (f(nx, ny) < f0) { x = nx; y = ny; } else h /= 2; }
    const r = Math.hypot(x, y); if (r > 0.94) { x *= 0.94 / r; y *= 0.94 / r; } return [x, y]; }
  let cur = null, last = null, raf = 0;
  const redraw = (it = 40) => { solve(it); if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  cv.addEventListener("pointerdown", e => { auto = false; const p = pos(e); cur = pick(p); last = p; try { cv.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  cv.addEventListener("pointermove", e => { if (cur === null) return; const p = pos(e);
    if (cur >= 0) { const q = onSurface(p); if (q) { V[cur] = q; redraw(60); } }
    else { az -= (p[0] - last[0]) * 0.012; el = Math.max(0.45, Math.min(1.25, el + (p[1] - last[1]) * 0.01)); redraw(0); }
    last = p; });
  const up = () => { cur = null; redraw(200); }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  function spin() { if (auto && !document.getElementById("tabGeom").hidden) { az += 0.006; draw(); } requestAnimationFrame(spin); }
  document.querySelector('[data-g3reset="hyper"]').onclick = () => { V = START.map(v => v.slice()); sides = null; az = 0.5; el = 0.62; auto = true; solve(600); draw(); };
  new MutationObserver(() => { pal = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  fit(); solve(600); draw(); requestAnimationFrame(spin);
}

let ready = false;
window.initGeom = () => { if (ready) return; ready = true;
  ["g3Plane", "g3Sphere"].forEach(id => document.getElementById(id).setAttribute("viewBox", `0 0 ${S} ${S}`));
  plane(); sphere(); saddle(); };
})();
