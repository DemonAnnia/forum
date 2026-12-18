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
    if (vis.every(Boolean)) angleLabels(g, P, ang, col);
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

/* ---------- 3. Плоскость Лобачевского (модель Пуанкаре в круге) ---------- */
function hyper() {
  const svg = document.getElementById("g3Hyper"), col = "var(--g3-orange)", R = S / 2 - 10, C = S / 2;
  const TA = 2 * Math.PI / 7, TR = Math.tanh(Math.acosh(Math.cos(TA) / (1 - Math.cos(TA))) / 2);                        // правильные треугольники {3,7}: по 7 у каждой вершины
  const START = [[0, 0], [TR * Math.cos(-Math.PI / 2 - TA / 2), TR * Math.sin(-Math.PI / 2 - TA / 2)], [TR * Math.cos(-Math.PI / 2 + TA / 2), TR * Math.sin(-Math.PI / 2 + TA / 2)]];
  let Z = START.map(z => z.slice()), seed = START.map(z => z.slice()), seedPar = 0;
  const g = el("g", {}, svg);
  // сдвиг плоскости Лобачевского (преобразование Мёбиуса): z → (z + b) / (1 + b̄z). Прямые переходят в прямые, углы и размеры сохраняются
  const mob = (z, b) => { const nx = z[0] + b[0], ny = z[1] + b[1], dx = 1 + b[0] * z[0] + b[1] * z[1], dy = b[0] * z[1] - b[1] * z[0], d = dx * dx + dy * dy;
    let r = [(nx * dx + ny * dy) / d, (ny * dx - nx * dy) / d]; const l = Math.hypot(...r); if (l > 0.9999) r = [r[0] / l * 0.9999, r[1] / l * 0.9999]; return r; };
  function shift(b) {
    Z = Z.map(z => mob(z, b)); seed = seed.map(z => mob(z, b));
    const cen = t => Math.hypot((t[0][0] + t[1][0] + t[2][0]) / 3, (t[0][1] + t[1][1] + t[2][1]) / 3);
    for (let k = 0; k < 30; k++) { let best = null, bc = cen(seed);                 // держим «затравочную» плитку у центра
      for (let i = 0; i < 3; i++) { const p = seed[i], q = seed[(i + 1) % 3], nt = [p, q, reflect(seed[(i + 2) % 3], p, q)]; const c = cen(nt); if (c < bc - 1e-9) { bc = c; best = nt; } }
      if (!best) break; seed = best; seedPar = 1 - seedPar; }
    tiles = null;
  }
  let raf = 0; const redraw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };
  const toS = z => [C + z[0] * R, C + z[1] * R], toZ = p => [(p[0] - C) / R, (p[1] - C) / R];
  // окружность-«прямая» через p и q: перпендикулярна краю круга (или диаметр)
  function geo(p, q) {
    const cr = p[0] * q[1] - p[1] * q[0];
    if (Math.abs(cr) < 1e-6) return null;                         // p, q и центр на одной прямой — это диаметр
    const pp = p[0] ** 2 + p[1] ** 2 + 1, qq = q[0] ** 2 + q[1] ** 2 + 1; // центр c: |c|² = r² + 1, c·p = (|p|²+1)/2, c·q = (|q|²+1)/2
    const cx = (pp * q[1] - qq * p[1]) / (2 * cr), cy = (qq * p[0] - pp * q[0]) / (2 * cr);
    return { c: [cx, cy], r: Math.sqrt(cx * cx + cy * cy - 1) };
  }
  function tangentAt(p, q) {                                       // направление «прямой» из p в сторону q
    const G = geo(p, q); let t;
    if (!G) t = [q[0] - p[0], q[1] - p[1]];
    else { const n = [p[0] - G.c[0], p[1] - G.c[1]]; t = [-n[1], n[0]]; if (t[0] * (q[0] - p[0]) + t[1] * (q[1] - p[1]) < 0) t = [-t[0], -t[1]]; }
    const l = Math.hypot(...t) || 1; return [t[0] / l, t[1] / l];
  }
  function seg(p, q) {
    const G = geo(p, q), a = toS(p), b = toS(q);
    if (!G) return `L${b[0]},${b[1]}`;
    const cr = (p[0] - G.c[0]) * (q[1] - G.c[1]) - (p[1] - G.c[1]) * (q[0] - G.c[0]);
    return `A${G.r * R},${G.r * R} 0 0 ${cr > 0 ? 1 : 0} ${b[0]},${b[1]}`;
  }
  function draw() {
    g.innerHTML = "";
    el("circle", { cx: C, cy: C, r: R, class: "g3-sea" }, g);
    if (!tiles) tiles = mosaic();
    el("path", { d: tiles[1], class: "g3-tile", fill: "var(--g3-orange)", opacity: .13 }, g);
    el("path", { d: tiles[0] + tiles[1], class: "g3-tileln", fill: "none" }, g);
    const E = Z.map(toS);                                         // «обычный» треугольник через те же точки — для сравнения
    el("path", { d: "M" + E.map(p => p.join(",")).join("L") + "Z", class: "g3-ghost", fill: "none" }, g);
    const A = toS(Z[0]);
    el("path", { d: `M${A[0]},${A[1]}${seg(Z[0], Z[1])}${seg(Z[1], Z[2])}${seg(Z[2], Z[0])}Z`, class: "g3-tri", fill: "var(--g3-orange-soft)", stroke: col }, g);
    el("circle", { cx: C, cy: C, r: R, class: "g3-rim" }, g);
    const ang = Z.map((p, i) => { const u = tangentAt(p, Z[(i + 1) % 3]), v = tangentAt(p, Z[(i + 2) % 3]);
      return Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]))) * deg; });
    const P = Z.map(toS), big = Math.max(...P.map((p, i) => Math.hypot(p[0] - P[(i + 1) % 3][0], p[1] - P[(i + 1) % 3][1]))) > 45;
    if (big) angleLabels(g, P, ang, col); vertices(g, P, col);
    const s = ang.reduce((a, b) => a + b, 0);
    setOut("g3HyperOut", s, `${ints(ang).join(" + ")} = ${Math.round(s)}°<br>Не хватает <b>${f1(180 - s)}°</b>. Когда двигаешь плоскость, треугольник рисуется то крупно, то мелко, а углы не меняются: это тот же самый треугольник.`);
  }
  // мозаика: отражаем исходный треугольник через его стороны, пока плитки не станут меньше пикселя
  let tiles = null;
  function reflect(x, p, q) {
    const G = geo(p, q);
    if (!G) { const u = Math.hypot(...p) > Math.hypot(...q) ? p : q, l = Math.hypot(...u), e = [u[0] / l, u[1] / l], d = x[0] * e[0] + x[1] * e[1]; return [2 * d * e[0] - x[0], 2 * d * e[1] - x[1]]; }
    const dx = x[0] - G.c[0], dy = x[1] - G.c[1], k = G.r * G.r / (dx * dx + dy * dy); return [G.c[0] + dx * k, G.c[1] + dy * k];
  }
  function mosaic() {
    const seen = new Set(), out = ["", ""], key = t => t.map(v => v.map(x => Math.round(x * 1e4)).join(",")).sort().join(";");
    const queue = [[seed, seedPar]]; seen.add(key(seed)); let n = 0;
    while (queue.length && n < 6000) { const [t, par] = queue.shift(); n++;
      const a = toS(t[0]); out[par] += `M${a[0].toFixed(1)},${a[1].toFixed(1)}${seg(t[0], t[1])}${seg(t[1], t[2])}${seg(t[2], t[0])}Z`;
      for (let i = 0; i < 3; i++) { const p = t[i], q = t[(i + 1) % 3], o = t[(i + 2) % 3];
        const nt = [p, q, reflect(o, p, q)]; const per = Math.max(...[0, 1, 2].map(j => Math.hypot(nt[j][0] - nt[(j + 1) % 3][0], nt[j][1] - nt[(j + 1) % 3][1])));
        if (per * R < 6) continue; const k = key(nt); if (seen.has(k)) continue; seen.add(k); queue.push([nt, 1 - par]); } }
    return out;
  }
  // тянешь за пустое место — едет вся плоскость: точка под пальцем следует за пальцем
  function pan(z0, z1) {
    const dz = [z1[0] - z0[0], z1[1] - z0[1]], u = z0[0] * z0[0] - z0[1] * z0[1], v = 2 * z0[0] * z0[1], det = 1 - u * u - v * v;
    if (det < 0.02 || Math.hypot(...z0) > 0.97) return;
    let b = [((1 + u) * dz[0] + v * dz[1]) / det, (v * dz[0] + (1 - u) * dz[1]) / det]; const l = Math.hypot(...b); if (l > 0.25) b = [b[0] / l * 0.25, b[1] / l * 0.25];
    shift(b); redraw();
  }
  let walkT = 0;
  const walkBtn = document.getElementById("g3Walk");
  function stopWalk() { if (walkT) { cancelAnimationFrame(walkT); walkT = 0; walkBtn.textContent = "▶ Идти к краю"; } }
  walkBtn.onclick = () => { if (walkT) return stopWalk(); walkBtn.textContent = "⏸ Стоп"; const t0 = performance.now();
    const step = now => { if (now - t0 > 6000) return stopWalk(); shift([-0.012, 0]); draw(); walkT = requestAnimationFrame(step); }; walkT = requestAnimationFrame(step); };
  svg.addEventListener("g3grab", stopWalk);
  draggable(svg, p => nearest(Z.map(toS), p, 28), (i, p) => { let z = toZ(p); const l = Math.hypot(...z); if (l > 0.93) z = [z[0] / l * 0.93, z[1] / l * 0.93]; Z[i] = z; redraw(); },
    (dx, dy, p, last) => pan(toZ(last), toZ(p)));
  document.querySelector('[data-g3reset="hyper"]').onclick = () => { stopWalk(); Z = START.map(z => z.slice()); seed = START.map(z => z.slice()); seedPar = 0; tiles = null; draw(); };
  draw();
}

let ready = false;
window.initGeom = () => { if (ready) return; ready = true;
  ["g3Plane", "g3Sphere", "g3Hyper"].forEach(id => document.getElementById(id).setAttribute("viewBox", `0 0 ${S} ${S}`));
  plane(); sphere(); hyper(); };
})();
