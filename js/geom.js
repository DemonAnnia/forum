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

/* повороты: матрица ↔ углы d3 (rotate [λ, φ, γ]); вращение «как трекбол» — во все стороны без упора */
const RAD = Math.PI / 180;
const mmul = (A, B) => A.map(r => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return [[c, -s, 0], [s, c, 0], [0, 0, 1]]; };
const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [[c, 0, -s], [0, 1, 0], [s, 0, c]]; };
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; };
const matFromEuler = ([l, p, g]) => mmul(rotX(g * RAD), mmul(rotY(p * RAD), rotZ(l * RAD)));
const eulerFromMat = M => [Math.atan2(-M[0][1], M[0][0]) / RAD, Math.asin(Math.max(-1, Math.min(1, -M[0][2]))) / RAD, Math.atan2(-M[1][2], M[2][2]) / RAD];
function orth(M) { const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, a = n(M[0]), d = a[0] * M[1][0] + a[1] * M[1][1] + a[2] * M[1][2], b = n(M[1].map((x, i) => x - d * a[i]));
  return [a, b, [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]]; }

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
    const vis = V.map(v => d3.geoRotation(rot)(v) && Math.abs(d3.geoRotation(rot)(v)[0]) < 90);
    const P = V.map(v => proj(v));
    if (vis.every(Boolean)) { el("path", { d: "M" + P.map(p => p.join(",")).join("L") + "Z", class: "g3-ghost", fill: "none" }, g); angleLabels(g, P, ang, col); }
    P.forEach((p, i) => { if (vis[i]) el("circle", { cx: p[0], cy: p[1], r: 9, class: "g3-v", fill: col }, g); });
    const s = ang.reduce((a, b) => a + b, 0), ex = s - 180;
    const area = ex / deg * 6371 * 6371 / 1e6;   // если шар — Земля, площадь треугольника в млн км²
    setOut("g3SphereOut", s, `${ints(ang).join(" + ")} = ${Math.round(s)}°<br>Лишние <b>${f1(ex)}°</b> растут вместе с площадью: на Земле такой треугольник — ≈ ${area < 10 ? f1(area) : Math.round(area)} млн км².`);
  }
  draggable(svg,
    p => { const pts = V.map(v => Math.abs(d3.geoRotation(rot)(v)[0]) < 90 ? proj(v) : null); return nearest(pts, p, 28); },
    (i, p) => { const ll = proj.invert(p); if (ll && Math.abs(d3.geoRotation(rot)(ll)[0]) < 88) { V[i] = ll; draw(); } },
    (dx, dy) => { rot = eulerFromMat(orth(mmul(rotY(-dy * 0.45 * RAD), mmul(rotZ(dx * 0.45 * RAD), matFromEuler(rot))))); draw(); });
  document.querySelector('[data-g3reset="sphere"]').onclick = () => { V = START.map(v => v.slice()); rot = [0, -38, 0]; draw(); };
  draw();
}

/* ---------- 3. Седло (геометрия Лобачевского): z = a(x² − y²), кривизна везде отрицательная ---------- */
function saddle() {
  const cv = document.getElementById("g3Hyper"), ctx = cv.getContext("2d"), AS = 0.5, C = S / 2, K = 132;
  const START = [[0.74 * Math.cos(1.75), 0.74 * Math.sin(1.75)], [0.74 * Math.cos(-0.35), 0.74 * Math.sin(-0.35)], [0.74 * Math.cos(-2.45), 0.74 * Math.sin(-2.45)]];
  let cur = null, V = START.map(v => v.slice()), az = 0.35, el = 0.72, auto = true, M = null, ox = 0, oy = 0, fitOnce = true, sides = null, dpr = 1;
  const P = (x, y) => [x, y, AS * (x * x - y * y)];
  // камера: строки матрицы — экранные «вправо», «вверх» и глубина (больше — дальше)
  const camInit = () => { const ca = Math.cos(az), sa = Math.sin(az), ce = Math.cos(el), se = Math.sin(el); return [[ca, -sa, 0], [sa * se, ca * se, ce], [sa * ce, ca * ce, -se]]; };
  M = camInit();
  const view = q => [C + ox + K * (M[0][0] * q[0] + M[0][1] * q[1] + M[0][2] * q[2]), C + oy - K * (M[1][0] * q[0] + M[1][1] * q[1] + M[1][2] * q[2]), M[2][0] * q[0] + M[2][1] * q[1] + M[2][2] * q[2]];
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
  const LC = (() => { const l = [-0.4, 0.55, 0.73], n = Math.hypot(...l); return l.map(x => x / n); })();   // свет сверху-слева от зрителя
  function fit() { dpr = Math.min(3, window.devicePixelRatio || 1); cv.width = S * dpr; cv.height = S * dpr; }
  function draw() {
    if (!pal) theme(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, S, S);
    // держим седло по центру рисунка (плавно, чтобы не дёргалось при вращении)
    if (cur === null) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const sx = ox, sy = oy; ox = oy = 0;
      for (let k = 0; k < 48; k++) { const t = k / 48 * 2 * Math.PI; for (const r of [1, .5]) { const q = view(P(r * Math.cos(t), r * Math.sin(t))); x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); } }
      const tx = C - (x0 + x1) / 2, ty = C - (y0 + y1) / 2, e = fitOnce ? 1 : .12; ox = sx + (tx - sx) * e; oy = sy + (ty - sy) * e; fitOnce = false; }
    const NR = 22, NT = 72, quads = [];
    const ringXY = sides[0].concat(sides[1].slice(1), sides[2].slice(1));
    const inside = (x, y) => { let c = false; for (let i = 0, j = ringXY.length - 1; i < ringXY.length; j = i++) { const [xi, yi] = ringXY[i], [xj, yj] = ringXY[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
    const pt = (i, j) => { const r = i / NR, t = j / NT * 2 * Math.PI; return [r * Math.cos(t), r * Math.sin(t)]; };
    for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) {
      const cs = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], m = [(cs[0][0] + cs[2][0]) / 2, (cs[0][1] + cs[2][1]) / 2];
      const n0 = [-2 * AS * m[0], 2 * AS * m[1], 1], nl = Math.hypot(...n0), n = n0.map(x => x / nl);
      const pr = cs.map(c => view(P(...c))), d = (pr[0][2] + pr[1][2] + pr[2][2] + pr[3][2]) / 4;
      const cn = [0, 1, 2].map(k => M[k][0] * n[0] + M[k][1] * n[1] + M[k][2] * n[2]);   // нормаль в координатах камеры
      if (cn[2] > 0) { cn[0] = -cn[0]; cn[1] = -cn[1]; cn[2] = -cn[2]; }                    // свет на ту сторону, что к нам
      const lam = cn[0] * LC[0] + cn[1] * LC[1] - cn[2] * LC[2];
      quads.push([d, 0, pr, Math.max(0, lam), inside(m[0], m[1]), i, j]); }
    // стороны треугольника — кусочками, чтобы складки седла их честно закрывали
    sides.forEach(sd => { for (let k = 0; k < sd.length - 1; k++) { const a = view(P(...sd[k])), b = view(P(...sd[k + 1])); quads.push([(a[2] + b[2]) / 2 - 0.1, 1, [a, b]]); } });
    quads.sort((a, b) => b[0] - a[0]);
    const triCol = mix(pal.base, pal.or, .7);
    const gridC = css(pal.line);
    for (const [, kind, pr, lam, inT, qi, qj] of quads) {
      if (kind) { ctx.strokeStyle = css(pal.or); ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(pr[0][0], pr[0][1]); ctx.lineTo(pr[1][0], pr[1][1]); ctx.stroke(); continue; }
      const t = Math.pow(lam, .9), base = inT ? triCol : pal.base, c = mix(mix(pal.shade, base, Math.min(1, t * 1.5)), pal.hi, Math.max(0, (t - .6) / .4) * (inT ? .35 : .7));
      ctx.fillStyle = ctx.strokeStyle = css(c); ctx.lineWidth = .7; ctx.beginPath(); pr.forEach((p, k) => k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); ctx.stroke();
      // сетка и край — прямо по кусочкам поверхности, чтобы складки их закрывали
      ctx.strokeStyle = gridC; ctx.lineWidth = qi === NR - 1 ? 1.6 : 1; ctx.globalAlpha = qi === NR - 1 ? 1 : .5; ctx.beginPath();
      if ((qi + 1) % 4 === 0 || qi === NR - 1) { ctx.moveTo(pr[1][0], pr[1][1]); ctx.lineTo(pr[2][0], pr[2][1]); }
      if (qj % 6 === 0) { ctx.moveTo(pr[0][0], pr[0][1]); ctx.lineTo(pr[1][0], pr[1][1]); }
      ctx.stroke(); ctx.globalAlpha = 1; }
    const ang = [0, 1, 2].map(i => { const u = tan(sides[i]), w = tan(sides[(i + 2) % 3].slice().reverse()); return Math.acos(Math.max(-1, Math.min(1, u[0] * w[0] + u[1] * w[1] + u[2] * w[2]))) * deg; });
    const Pv = V.map(v => view(P(...v))), cx = (Pv[0][0] + Pv[1][0] + Pv[2][0]) / 3, cy = (Pv[0][1] + Pv[1][1] + Pv[2][1]) / 3, iv = ints(ang);
    ctx.font = "900 17px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const hidden = p => quads.some(q => !q[1] && q[0] < p[2] - 0.12 && (() => { let c = false, P4 = q[2]; for (let a = 0, b = 3; a < 4; b = a++) { if ((P4[a][1] > p[1]) !== (P4[b][1] > p[1]) && p[0] < (P4[b][0] - P4[a][0]) * (p[1] - P4[a][1]) / (P4[b][1] - P4[a][1]) + P4[a][0]) c = !c; } return c; })());
    Pv.forEach((p, i) => { ctx.globalAlpha = hidden(p) ? .35 : 1; ctx.beginPath(); ctx.arc(p[0], p[1], 9, 0, 7); ctx.fillStyle = css(pal.or); ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = css(pal.card); ctx.stroke();
      const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; let x = p[0] + dx / l * 27, y = p[1] + dy / l * 27;
      x = Math.max(18, Math.min(S - 18, x)); y = Math.max(12, Math.min(S - 12, y));
      ctx.lineWidth = 4; ctx.strokeStyle = css(pal.card); ctx.strokeText(iv[i] + "°", x, y); ctx.fillStyle = css(pal.ink); ctx.fillText(iv[i] + "°", x, y); ctx.globalAlpha = 1; });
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
  let last = null, raf = 0;
  const redraw = (it = 40) => { solve(it); if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  cv.addEventListener("pointerdown", e => { auto = false; const p = pos(e); cur = pick(p); last = p; try { cv.setPointerCapture(e.pointerId); } catch (_) {} e.preventDefault(); });
  cv.addEventListener("pointermove", e => { if (cur === null) return; const p = pos(e);
    if (cur >= 0) { const q = onSurface(p); if (q) { V[cur] = q; redraw(60); } }
    else { const dx = (p[0] - last[0]) * 0.012, dy = (p[1] - last[1]) * 0.012;      // вращение во все стороны
      const Ry = [[Math.cos(dx), 0, -Math.sin(dx)], [0, 1, 0], [Math.sin(dx), 0, Math.cos(dx)]], Rx = [[1, 0, 0], [0, Math.cos(dy), Math.sin(dy)], [0, -Math.sin(dy), Math.cos(dy)]];
      M = orth(mmul(Rx, mmul(Ry, M))); redraw(0); }
    last = p; });
  const up = () => { cur = null; redraw(200); }; cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  function spin() { if (auto && !document.getElementById("tabGeom").hidden) { M = orth(mmul(M, rotZ(-0.006))); draw(); } requestAnimationFrame(spin); }
  document.querySelector('[data-g3reset="hyper"]').onclick = () => { V = START.map(v => v.slice()); sides = null; M = camInit(); auto = true; fitOnce = true; solve(600); draw(); };
  new MutationObserver(() => { pal = null; draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  fit(); solve(600); draw(); requestAnimationFrame(spin);
}

let ready = false;
window.initGeom = () => { if (ready) return; ready = true;
  ["g3Plane", "g3Sphere"].forEach(id => document.getElementById(id).setAttribute("viewBox", `0 0 ${S} ${S}`));
  plane(); sphere(); saddle(); };
})();
