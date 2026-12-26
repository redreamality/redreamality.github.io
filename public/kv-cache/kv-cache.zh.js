(() => {
if (!document.querySelector(".kvc")) return;

/* ================= 公共 ================= */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const TOK = ["我", "爱", "北京", "天", "安", "门"];
const DIM = 8;
function rng(seed) { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 6; i++) r(); return r; }
const vec = seed => { const r = rng(seed); return Array.from({ length: DIM }, () => +(r() * 2 - 1).toFixed(2)); };
const mat = seed => { const r = rng(seed); return Array.from({ length: DIM }, () => Array.from({ length: DIM }, () => +((r() * 2 - 1) * 0.6).toFixed(2))); };
const X = TOK.map((_, i) => vec(i * 131 + 7));
const W = { Q: mat(11), K: mat(23), V: mat(37) };
const mul = (x, M) => M[0].map((_, j) => x.reduce((s, xi, i) => s + xi * M[i][j], 0));
const pct = (v, scale = 1) => Math.round(8 + 87 * Math.min(1, Math.max(0, (v / scale + 1) / 2)));
const strip = (v, kind, cls = "", scale = 1) =>
  `<span class="strip ${kind} ${cls}">${v.map(n => `<i style="--p:${pct(n, scale)}"></i>`).join("")}</span>`;
const Qv = X.map(x => mul(x, W.Q)), Kv = X.map(x => mul(x, W.K)), Vv = X.map(x => mul(x, W.V));
const SC = Math.max(...[...Qv, ...Kv, ...Vv].flat().map(Math.abs)) * 0.6; // q/k/v 着色的缩放

// 图进入视野时触发一次
function onView(el, fn, once = true) {
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { fn(); if (once) io.disconnect(); }
  }), { threshold: 0.35 });
  io.observe(el);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ================= 1 一次写一个字 ================= */
let arRun = 0;
async function playAR() {
  const id = ++arRun, box = $("#ar");
  box.innerHTML = "";
  for (let k = 0; k < 3; k++) {
    const n = 3 + k;
    const chips = TOK.slice(0, n).map((t, i) => `<span class="chip ${k > 0 && i < n - 1 ? "re" : ""}">${t}</span>`).join("");
    const row = document.createElement("div");
    row.className = "ar-row fade";
    row.innerHTML = `<div class="ar-n">第 ${k + 1} 次</div><div class="ar-line">${chips}
      <span class="ar-arrow">→</span><span class="ar-model">模型</span><span class="ar-arrow">→</span>
      <span class="chip new" style="opacity:0">${TOK[n]}</span></div>`;
    box.appendChild(row);
    await sleep(30); if (id !== arRun) return;
    row.classList.add("show");
    await sleep(700); if (id !== arRun) return;
    row.querySelector(".chip.new").style.opacity = 1;
    await sleep(700);
  }
}
$("[data-play=fig1]").onclick = playAR;
onView($("#fig1"), playAR);

/* ================= 2 字变成数 ================= */
const TABLE = [
  { t: "的", id: 1916 }, { t: "你", id: 2345 }, { t: "我", id: 2769, k: 0 }, { t: "爱", id: 4263, k: 1 },
  { t: "上", id: 5120 }, { t: "北京", id: 7419, k: 2 }, { t: "海", id: 8801 }, { t: "…", id: "…" },
];
TABLE.forEach((r, i) => r.x = r.k !== undefined ? X[r.k] : vec(900 + i * 17));
function renderEmb(on = -1) {
  $("#embToks").innerHTML = [0, 1, 2].map(k =>
    `<div class="emb-tok ${on === k ? "on" : ""}" data-k="${k}"><span class="chip">${TOK[k]}</span></div>`).join("");
  $("#embTable").innerHTML = TABLE.map(r => `<div class="emb-row ${r.k !== undefined ? "hit" : ""} ${r.k === on ? "on" : ""}">
      <span class="id">${r.id}</span><span class="w">${r.t}</span>${r.t === "…" ? "" : strip(r.x, "x", "sm")}</div>`).join("");
  $("#embOut").innerHTML = [0, 1, 2].map(k =>
    `<div style="opacity:${on === -1 || on === k ? 1 : .25}">${strip(X[k], "x")}<span class="note">「${TOK[k]}」的 x</span></div>`).join("");
  $$(".emb-tok").forEach(el => {
    el.onmouseenter = () => renderEmb(+el.dataset.k);
    el.onclick = () => renderEmb(+el.dataset.k);
  });
}
renderEmb();
$("#fig2").addEventListener("mouseleave", () => renderEmb());

/* ================= 3 Q K V ================= */
let qkvPick = 2;
function renderQKV() {
  $("#qkvPick").innerHTML = "<span class='note' style='align-self:center'>选一个字：</span>" + [0, 1, 2].map(k =>
    `<button class="btn ${k === qkvPick ? "on" : ""}" data-k="${k}">${TOK[k]}</button>`).join("");
  $$("#qkvPick button").forEach(b => b.onclick = () => { qkvPick = +b.dataset.k; renderQKV(); });
  const x = X[qkvPick];
  let h = `<div class="src" style="display:flex;align-items:center;justify-content:center;height:100%">
      <div style="position:relative">${strip(x, "x")}
        <span class="chip" style="position:absolute;bottom:44px;left:50%;transform:translateX(-50%)">${TOK[qkvPick]}</span>
        <div class="lab" style="position:absolute;top:34px;width:100%">x</div></div></div>
    <svg style="grid-row:1/4;grid-column:2" width="70" height="276" viewBox="0 0 70 276">
      ${["q", "k", "v"].map((n, r) => `<path d="M0,138 C35,138 35,${46 + r * 92} 70,${46 + r * 92}" fill="none" stroke="var(--${n})" stroke-width="3" stroke-linecap="round"/>`).join("")}
    </svg>`;
  ["Q", "K", "V"].forEach((n, r) => {
    const c = `var(--${n.toLowerCase()})`, row = r + 1;
    const cells = W[n].flat().map(w => `<i style="--p:${pct(w, .6)}"></i>`).join("");
    const out = mul(x, W[n]);
    h += `<div class="mat-wrap" style="grid-row:${row};grid-column:3"><div class="mat" style="--c:${c}">${cells}</div><span class="mat-name" style="color:${c}">W<sub>${n}</sub></span></div>
      <div class="flow" style="grid-row:${row};grid-column:4;--c:${c}"></div>
      <div class="out" style="grid-row:${row};grid-column:5"><span class="big" style="color:${c}">${n.toLowerCase()}</span>${strip(out, n.toLowerCase(), "", SC)}</div>`;
  });
  $("#qkv").innerHTML = h;
  const terms = x.map((xi, i) => `${xi.toFixed(2)}×${W.Q[i][0].toFixed(2)}`).join(" + ");
  $("#calcDetail").innerHTML = `<p style="margin:10px 0 0">「${TOK[qkvPick]}」的 <span class="Q">q</span> 的第 1 个数 = x 的 8 个数，分别乘 W<sub>Q</sub> 第 1 列的 8 个数，再全部加起来：</p>
    <div class="calc-line">${terms}<br>= <b>${mul(x, W.Q)[0].toFixed(2)}</b></div>
    <p style="margin:8px 0 0">q 的第 2 个数用第 2 列，依此类推。k、v 也一样，只是换成 W<sub>K</sub>、W<sub>V</sub>。数字是示意。</p>`;
}
renderQKV();
onView($("#fig3"), () => $("#fig3").classList.add("run"));

/* ================= 4 注意力 ================= */
const SCORE = [0.4, 0.9, 2.3, 1.6];                       // 示意：天 的 q 与各字 k 的匹配分数
const WT = (() => { const e = SCORE.map(Math.exp), s = e.reduce((a, b) => a + b); return e.map(v => v / s); })();
const MIX = Vv[0].map((_, j) => WT.reduce((s, w, i) => s + w * Vv[i][j], 0));
const ROWY = [52, 137, 222, 307], QX = 134, QY = 236, KX = 420, VX = 610, CW = 15;
function svgStrip(x, y, v, kind, cw = CW, ch = 22, scale = SC, id = "") {
  return `<g ${id ? `id="${id}"` : ""} style="transition:opacity .5s">${v.map((n, i) =>
    `<rect x="${x + i * cw}" y="${y}" width="${cw - 2}" height="${ch}" rx="3" style="fill:color-mix(in oklab, var(--${kind}) ${pct(n, scale)}%, #fff)"/>`).join("")}</g>`;
}
const curve = (x1, y1, x2, y2) => { const m = (x1 + x2) / 2; return `M${x1},${y1} C${m},${y1} ${m},${y2} ${x2},${y2}`; };
function buildAttn() {
  let s = `<text x="${KX + 60}" y="18" text-anchor="middle" font-size="14" fill="var(--k)" font-weight="700">每个字的 k（标签）</text>
    <text x="${VX + 60}" y="18" text-anchor="middle" font-size="14" fill="var(--v)" font-weight="700">每个字的 v（内容）</text>
    <rect x="34" y="150" width="76" height="42" rx="10" fill="var(--new)"/>
    <text x="72" y="177" text-anchor="middle" font-size="18" font-weight="700" fill="#fff">天</text>
    <text x="72" y="140" text-anchor="middle" font-size="13" fill="var(--faint)">提问者（最新的字）</text>
    ${svgStrip(16, QY - 11, Qv[3], "q", 15)}
    <text x="72" y="${QY + 32}" text-anchor="middle" font-size="14" fill="var(--q)" font-weight="700">q</text>`;
  ROWY.forEach((y, i) => {
    s += `<path id="lk${i}" d="${curve(QX, QY, KX - 92, y)}" fill="none" stroke="var(--k)" style="stroke-width:0;opacity:0;transition:all .7s"/>
      <rect x="${KX - 90}" y="${y - 17}" width="66" height="34" rx="8" fill="${i === 3 ? "var(--new)" : "#eef0f4"}"/>
      <text x="${KX - 57}" y="${y + 6}" text-anchor="middle" font-size="16" font-weight="700" fill="${i === 3 ? "#fff" : "var(--ink)"}">${TOK[i]}</text>
      ${svgStrip(KX, y - 11, Kv[i], "k")}
      <text id="sc${i}" x="${(KX + 120 + VX) / 2}" y="${y + 6}" text-anchor="middle" font-size="15" font-weight="700" fill="var(--ink)" style="opacity:0;transition:opacity .4s"></text>
      ${svgStrip(VX, y - 11, Vv[i], "v", CW, 22, SC, "vs" + i)}
      <path id="lv${i}" d="${curve(VX + 122, y, 800, 190)}" fill="none" stroke="var(--v)" style="stroke-width:0;opacity:0;transition:all .7s"/>`;
  });
  s += `<g id="mix" style="opacity:0;transition:opacity .6s">
      <text x="868" y="160" text-anchor="middle" font-size="14" fill="var(--soft)" font-weight="700">混合结果</text>
      ${svgStrip(808, 179, MIX, "v")}
      <text x="868" y="236" text-anchor="middle" font-size="15" fill="var(--ink)">↓ 帮助写出「安」</text></g>`;
  $("#attnSvg").innerHTML = s;
}
const ATTN_TXT = ["", "天的 q 和每个字的 k 比一比，得到匹配分数", "分数换算成比例，加起来是 100%，线越粗占比越大", "按比例把每个字的 v 混在一起"];
function attnStage(st) {
  ROWY.forEach((_, i) => {
    const lk = $("#lk" + i), lv = $("#lv" + i), sc = $("#sc" + i);
    lk.style.opacity = st >= 1 ? 0.85 : 0;
    lk.style.strokeWidth = st === 1 ? 2 : st >= 2 ? 1.5 + WT[i] * 22 : 0;
    sc.style.opacity = st >= 1 ? 1 : 0;
    sc.textContent = st === 1 ? SCORE[i].toFixed(1) : st >= 2 ? Math.round(WT[i] * 100) + "%" : "";
    lv.style.opacity = st >= 3 ? 0.85 : 0;
    lv.style.strokeWidth = st >= 3 ? 1.5 + WT[i] * 22 : 0;
    $("#vs" + i).style.opacity = st >= 3 ? 0.3 + 0.7 * WT[i] / Math.max(...WT) : 1;
  });
  $("#mix").style.opacity = st >= 3 ? 1 : 0;
  $$("#attnBtns .btn").forEach(b => b.classList.toggle("on", +b.dataset.a === st));
  $("#attnStatus").textContent = ATTN_TXT[st];
}
buildAttn(); attnStage(0);
$$("#attnBtns .btn").forEach(b => b.onclick = () => attnStage(+b.dataset.a));
onView($("#fig4"), async () => { for (const s of [1, 2, 3]) { await sleep(s === 1 ? 300 : 1600); attnStage(s); } });

/* ================= 5 旧 K V 不变 ================= */
let lockN = 3;
function renderLock() {
  const LAY = [3, 2, 1];
  let h = "";
  LAY.forEach(l => {
    h += `<div class="lrow-h">第 ${l} 层</div>`;
    TOK.forEach((_, c) => {
      const filled = c < lockN, isNew = c === lockN - 1 && lockN > 3, old = lockN > 3 && c < lockN - 1;
      h += `<div class="lk ${filled ? "" : "empty"} ${isNew || (lockN === 3 && filled) ? "pop" : ""}" data-old="${old ? 1 : 0}">
        K V<span class="badge">✓</span></div>`;
    });
  });
  h += `<div></div>` + TOK.map((t, c) => `<div style="text-align:center;font-weight:700;opacity:${c < lockN ? 1 : .25}">${t}</div>`).join("");
  const g = $("#lockGrid");
  g.style.gridTemplateColumns = `70px repeat(${TOK.length}, auto)`;
  g.innerHTML = h;
  requestAnimationFrame(() => requestAnimationFrame(() =>
    $$('#lockGrid .lk[data-old="1"]').forEach((el, i) => setTimeout(() => el.classList.add("locked"), 300 + i * 30))));
  const t = TOK[lockN - 1];
  $("#lockStatus").innerHTML = lockN === 3 ? "先把「我 爱 北京」算好"
    : `写了「${t}」：新算 <b>3</b> 格，旧的 <b>${(lockN - 1) * 3}</b> 格一个没变`;
  $("#lockNext").disabled = lockN === TOK.length;
}
$("#lockNext").onclick = () => { if (lockN < TOK.length) { lockN++; renderLock(); } };
$("#lockReset").onclick = () => { lockN = 3; renderLock(); };
renderLock();

/* ================= 6 缓存对比 ================= */
let cs = 0, cTimer = null;
const MAXS = 3, n0 = 3;
const cumA = s => { let c = 0; for (let i = 0; i <= s; i++) c += n0 + i; return c; };
const cumB = s => n0 + s;
function renderCmp() {
  const n = n0 + cs, newT = TOK[n - 1], ctx = TOK.slice(0, n).join(" ");
  const grid = mode => TOK.map((t, c) => `<div class="h" style="opacity:${c < n ? 1 : .2}">${t}</div>`).join("") +
    TOK.map((_, c) => {
      let k = "e";
      if (c < n) k = cs === 0 || c === n - 1 ? "n" : mode === "A" ? "w" : "c";
      return `<div class="cc ${k}">KV</div>`;
    }).join("");
  $("#gA").innerHTML = grid("A"); $("#gB").innerHTML = grid("B");
  $("#subA").innerHTML = cs === 0 ? `预填充：把「${ctx}」算一遍。`
    : `把「${ctx}」整串重读，${n} 个字全部重算，其中 <b style="color:var(--waste)">${n - 1} 个是白算</b>。`;
  $("#subB").innerHTML = cs === 0 ? `预填充：把「${ctx}」算一遍，<b>存进缓存</b>。`
    : `只算新字「${newT}」，<b style="color:var(--new)">1 个</b>，旧的从缓存读。`;
  $("#cStatus").textContent = cs === 0 ? "预填充" : `解码第 ${cs} 个字「${newT}」`;
  const max = cumA(MAXS);
  $("#mA").textContent = cumA(cs); $("#mB").textContent = cumB(cs);
  $("#bA").style.width = cumA(cs) / max * 100 + "%"; $("#bB").style.width = cumB(cs) / max * 100 + "%";
  $("#cPrev").disabled = cs === 0; $("#cNext").disabled = cs === MAXS;
}
const cGo = d => { cs = Math.max(0, Math.min(MAXS, cs + d)); renderCmp(); };
const cStop = () => { clearInterval(cTimer); cTimer = null; $("#cPlay").textContent = "▶ 自动播放"; };
function cPlay() {
  if (cTimer) return cStop();
  if (cs === MAXS) { cs = 0; renderCmp(); }
  $("#cPlay").textContent = "⏸ 暂停";
  cTimer = setInterval(() => { if (cs === MAXS) return cStop(); cGo(1); }, 1500);
}
$("#cNext").onclick = () => { cStop(); cGo(1); };
$("#cPrev").onclick = () => { cStop(); cGo(-1); };
$("#cPlay").onclick = cPlay;
renderCmp();
onView($("#fig6"), () => { if (!cTimer && cs === 0) cPlay(); });

(function chart() {
  const N = 30, L = 52, R = 540, T = 16, B = 196, maxY = cumA(N);
  const px = i => L + (R - L) * i / N, py = v => B - (B - T) * v / maxY;
  const line = f => Array.from({ length: N + 1 }, (_, i) => `${px(i)},${py(f(i))}`).join(" ");
  $("#chart").innerHTML = `
    <line x1="${L}" y1="${B}" x2="${R}" y2="${B}" stroke="var(--rule)"/><line x1="${L}" y1="${T}" x2="${L}" y2="${B}" stroke="var(--rule)"/>
    <text x="${(L + R) / 2}" y="224" text-anchor="middle" font-size="13" fill="var(--faint)">已经写了多少个字</text>
    <text x="14" y="${(T + B) / 2}" font-size="13" fill="var(--faint)" transform="rotate(-90 14 ${(T + B) / 2})" text-anchor="middle">累计算的份数</text>
    ${[0, 10, 20, 30].map(i => `<text x="${px(i)}" y="${B + 16}" text-anchor="middle" font-size="12" fill="var(--faint)">${i}</text>`).join("")}
    <polygon points="${px(0)},${B} ${line(cumA)} ${px(N)},${B}" fill="var(--waste)" opacity=".08"/>
    <polyline points="${line(cumA)}" fill="none" stroke="var(--waste)" stroke-width="3" stroke-linejoin="round"/>
    <polyline points="${line(cumB)}" fill="none" stroke="var(--new)" stroke-width="3"/>
    <text x="${px(N) - 6}" y="${py(cumA(N)) + 4}" text-anchor="end" font-size="13" font-weight="700" fill="var(--waste)">不用缓存 ${cumA(N)} 份</text>
    <text x="${px(N) - 6}" y="${py(cumB(N)) - 10}" text-anchor="end" font-size="13" font-weight="700" fill="var(--new)">用缓存 ${cumB(N)} 份</text>`;
})();

/* ================= 5 公式 ================= */
$$(".eqmap > div").forEach(d => {
  d.onmouseenter = () => $$(`.eq .part[data-p="${d.dataset.p}"]`).forEach(p => p.classList.add("lit"));
  d.onmouseleave = () => $$(".eq .part").forEach(p => p.classList.remove("lit"));
});

const T4 = ["我", "爱", "北京", "天"];
const hbar = (lab, w, c = "var(--v)") => `<div class="hbar"><span>${lab}</span><div class="tr"><div style="width:${w}%;background:${c}"></div></div><span class="pc">${w}%</span></div>`;
$("#hardBars").innerHTML = T4.map((t, i) => hbar(t, i === 2 ? 100 : 0, "var(--ink)")).join("");
$("#softBars").innerHTML = T4.map((t, i) => hbar(t, [8, 13, 53, 26][i])).join("");

// --- 点积平面 ---
const DK = [{ t: "我", a: 210, l: .75 }, { t: "爱", a: 140, l: .85 }, { t: "北京", a: 35, l: 1 }, { t: "天", a: 95, l: .65 }]
  .map(k => ({ ...k, x: k.l * Math.cos(k.a * Math.PI / 180), y: k.l * Math.sin(k.a * Math.PI / 180) }));
let dq = { x: .9 * Math.cos(Math.PI / 4), y: .9 * Math.sin(Math.PI / 4) };
const DC = 210, DR = 165, DSCALE = 3;
const toSvg = (x, y) => [DC + x * DR, DC - y * DR];
function drawDot() {
  const sc = DK.map(k => DSCALE * (dq.x * k.x + dq.y * k.y));
  const ex = sc.map(Math.exp), sum = ex.reduce((a, b) => a + b), w = ex.map(e => e / sum), mw = Math.max(...w);
  let s = `<defs>
      <marker id="mk" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--k)"/></marker>
      <marker id="mq" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="var(--q)"/></marker></defs>
    <circle cx="${DC}" cy="${DC}" r="${DR}" fill="none" stroke="var(--rule)" stroke-dasharray="4 5"/>
    <line x1="${DC - DR - 10}" y1="${DC}" x2="${DC + DR + 10}" y2="${DC}" stroke="var(--rule)"/>
    <line x1="${DC}" y1="${DC - DR - 10}" x2="${DC}" y2="${DC + DR + 10}" stroke="var(--rule)"/>`;
  DK.forEach((k, i) => {
    const [x, y] = toSvg(k.x, k.y), [lx, ly] = toSvg(k.x * 1.16, k.y * 1.16);
    s += `<line x1="${DC}" y1="${DC}" x2="${x}" y2="${y}" stroke="var(--k)" stroke-width="${2 + w[i] * 9}" stroke-linecap="round" opacity="${.3 + .7 * w[i] / mw}" marker-end="url(#mk)"/>
      <text x="${lx}" y="${ly + 5}" text-anchor="middle" font-size="16" font-weight="700" fill="var(--ink)" opacity="${.45 + .55 * w[i] / mw}">${k.t}</text>`;
  });
  const [qx, qy] = toSvg(dq.x, dq.y);
  s += `<line x1="${DC}" y1="${DC}" x2="${qx}" y2="${qy}" stroke="var(--q)" stroke-width="5" stroke-linecap="round" marker-end="url(#mq)"/>
    <circle cx="${qx}" cy="${qy}" r="15" fill="var(--q)" opacity=".18"/><circle cx="${qx}" cy="${qy}" r="7" fill="var(--q)"/>
    <text x="${qx + 14}" y="${qy - 12}" font-size="17" font-weight="800" fill="var(--q)">q</text>`;
  $("#dotSvg").innerHTML = s;
  $("#dotBars").innerHTML = DK.map((k, i) => {
    const v = sc[i], half = Math.min(1, Math.abs(v) / 3) * 50;
    const pos = v >= 0 ? `left:50%;width:${half}%;background:var(--k)` : `left:${50 - half}%;width:${half}%;background:#c9ccd3`;
    return `<div class="drow"><b>${k.t}</b><div class="tr"><div style="left:50%;width:1px;background:var(--faint)"></div><div style="${pos}"></div></div>
      <span class="num">${v.toFixed(2)}</span><div class="tr"><div style="left:0;width:${w[i] * 100}%;background:var(--v)"></div></div><span class="num">${Math.round(w[i] * 100)}%</span></div>`;
  }).join("");
}
(function dotDrag() {
  const svg = $("#dotSvg"); let down = false;
  const setQ = e => {
    const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
    const v = p.matrixTransform(svg.getScreenCTM().inverse());
    let x = (v.x - DC) / DR, y = -(v.y - DC) / DR, l = Math.hypot(x, y);
    if (l > 1.05) { x *= 1.05 / l; y *= 1.05 / l; } if (l < .15) { x *= .15 / l; y *= .15 / l; }
    dq = { x, y }; drawDot();
  };
  svg.addEventListener("pointerdown", e => { down = true; svg.setPointerCapture(e.pointerId); setQ(e); });
  svg.addEventListener("pointermove", e => down && setQ(e));
  svg.addEventListener("pointerup", () => down = false);
})();
drawDot();

// --- √d ---
const SQ_D = [4, 16, 64, 256, 1024, 4096];
const gauss = (() => { const r = rng(4242); return () => { let u = 0, v = 0; while (!u) u = r(); v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }; })();
const SQ_Q = Array.from({ length: 4096 }, gauss);
const SQ_K = Array.from({ length: 8 }, () => Array.from({ length: 4096 }, gauss));
let sqMode = 1;
function drawSqrt() {
  const d = SQ_D[+$("#sqSlider").value];
  const raw = SQ_K.map(k => { let s = 0; for (let i = 0; i < d; i++) s += SQ_Q[i] * k[i]; return s; });
  const sc = sqMode ? raw.map(s => s / Math.sqrt(d)) : raw;
  const m = Math.max(...sc), ex = sc.map(s => Math.exp(s - m)), sum = ex.reduce((a, b) => a + b), w = ex.map(e => e / sum);
  $("#sqD").textContent = d;
  $("#sqBars").innerHTML = w.map((x, i) => `<div><span class="v">${(x * 100).toFixed(x < .01 ? 1 : 0)}%</span><div class="b" style="height:${Math.max(.5, x * 100)}%"></div></div>`).join("");
  $("#sqLab").innerHTML = w.map((_, i) => `<div>k<sub>${i + 1}</sub><br>${sc[i].toFixed(1)}</div>`).join("");
  $("#sqStd").textContent = sqMode ? "约 ±1" : "约 ±" + Math.round(Math.sqrt(d));
  $("#sqMax").textContent = Math.round(Math.max(...w) * 100) + "%";
}
$("#sqSlider").oninput = drawSqrt;
$$("#sqMode button").forEach(b => b.onclick = () => { sqMode = +b.dataset.m; $$("#sqMode button").forEach(x => x.classList.toggle("on", x === b)); drawSqrt(); });
drawSqrt();


// --- 摊开的矩阵（缩小版：x 4 个数，q/k/v 3 个数） ---
const TE = ["我", "爱", "北京", "天", "安"];
const XE = [[1, 0, 1, 0], [0, 2, 0, 1], [1, 1, 0, 2], [0, 1, 2, 1], [2, 0, 1, 1]];
const WE = {
  Q: [[1, 0, 1], [0, 1, 0], [1, 0, 0], [0, 1, 1]],
  K: [[0, 1, 0], [1, 0, 1], [0, 0, 1], [1, 1, 0]],
  V: [[1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 1]],
};
const mm = (A, B) => A.map(r => B[0].map((_, j) => r.reduce((s, a, k) => s + a * B[k][j], 0)));
const tr = A => A[0].map((_, j) => A.map(r => r[j]));
const QE = mm(XE, WE.Q), KE = mm(XE, WE.K), VE = mm(XE, WE.V);
const N4 = 4, SQ3 = Math.sqrt(3);
const SE = mm(QE.slice(0, N4), tr(KE.slice(0, N4)));
const SSE = SE.map(r => r.map(v => v / SQ3));
const softRow = (r, upto) => { const m = Math.max(...r.slice(0, upto + 1)), e = r.map((v, j) => j <= upto ? Math.exp(v - m) : 0), s = e.reduce((a, b) => a + b); return e.map(v => v / s); };
const AE = SSE.map((r, i) => softRow(r, i));
const OE = mm(AE, VE.slice(0, N4));
// 写新字「安」
const s5 = mm([QE[4]], tr(KE))[0], ss5 = s5.map(v => v / SQ3), a5 = softRow(ss5, 4), o5 = mm([a5], VE)[0];

const f0 = v => String(v), f1 = v => (Math.round(v * 10) / 10).toFixed(1), fp = v => Math.round(v * 100) + "%";
function heat(v, max, c) { const p = Math.round(8 + 72 * Math.min(1, Math.abs(v) / (max || 1))); return `background:color-mix(in oklab, ${c} ${p}%, #fff);color:${p > 52 ? "#fff" : "var(--ink)"}`; }
function M(mat, o) {
  const nc = mat[0].length, max = o.max ?? Math.max(...mat.flat().map(Math.abs));
  let h = `<div class="ex-mat" style="grid-template-columns:${o.rows ? "auto " : ""}repeat(${nc}, 50px)">`;
  if (o.cols) h += (o.rows ? "<div></div>" : "") + o.cols.map(c => `<div class="cl">${c}</div>`).join("");
  mat.forEach((r, i) => {
    if (o.rows) h += `<div class="rl">${o.rows[i]}</div>`;
    r.forEach((v, j) => {
      const masked = o.mask && o.mask(i, j);
      const cls = [masked ? "mask" : "", o.res ? "res" : "", o.dimRow && o.dimRow(i) ? "dim" : ""].join(" ");
      const style = masked ? "" : o.rowColor ? heat(v, max, o.rowColor(i)) : heat(v, max, o.c);
      h += `<div class="c ${cls}" data-id="${o.key}-${i}-${j}" data-i="${i}" data-j="${j}" style="${style}">${masked ? "盖住" : (o.fmt || f0)(v)}</div>`;
    });
  });
  return h + `</div>`;
}
const nm = (t, s) => `<div class="ex-name">${t}<small>${s}</small></div>`;
function falk(a, b, c, corner) {
  if (b.rows && !c.rows) c.rows = c.m.map(() => "");
  return `<div class="ex-falk">
    <div class="ex-corner">${corner}</div>
    <div style="align-self:end">${nm(b.name, b.shape).replace("ex-name", "ex-name\" style=\"margin:0 0 6px")}${M(b.m, b)}</div>
    <div style="align-self:start;justify-self:end">${M(a.m, a)}${nm(a.name, a.shape)}</div>
    <div style="align-self:start">${M(c.m, c)}${nm(c.name, c.shape)}</div></div>`;
}
const exHL = (ids) => { $$("#exBody .c").forEach(e => e.classList.remove("hl")); ids.forEach(id => $(`#exBody [data-id="${id}"]`)?.classList.add("hl")); };
function bindRes(key, fn) {
  $$(`#exBody [data-id^="${key}-"].res`).forEach(e => e.onmouseenter = () => fn(+e.dataset.i, +e.dataset.j));
}
const rowIds = (k, i, n) => Array.from({ length: n }, (_, j) => `${k}-${i}-${j}`);
const colIds = (k, j, n) => Array.from({ length: n }, (_, i) => `${k}-${i}-${j}`);
const terms = (a, b, fa = f0, fb = f0) => a.map((x, k) => `${fa(x)}×${fb(b[k])}`).join(" + ");

let exS = 0, exW = "Q";
const C3 = ["数1", "数2", "数3"], C4 = ["数1", "数2", "数3", "数4"];
const EX = [
  () => {
    $("#exBody").innerHTML = `<div class="ex-row"><div>${M(XE.slice(0, N4), { key: "X", rows: T4, cols: C4, c: "var(--x)", res: 1 })}${nm("X", "4 × 4：4 个字 × 每字 4 个数")}</div>
      <div class="ex-corner" style="text-align:left;max-width:320px">每一行就是第 2 步查表查出来的那个 x。<br>行数 = 字数，写的字越多，表越长。<br>列数 = 每个字有几个数，由模型决定，固定不变。</div></div>`;
    bindRes("X", (i) => { exHL(rowIds("X", i, 4)); $("#exHow").innerHTML = `第 ${i + 1} 行是「${T4[i]}」的 x = [${XE[i].join(", ")}]`; });
    $("#exHow").innerHTML = "把鼠标放在任意一格上。";
    $("#exCnt").innerHTML = `<span>缩小版：<b>4 × 4 = 16</b> 个数</span><span>Qwen4：4 个字 × <b>2048</b> 个数 = 8192 个数</span>`;
    $("#exCap").innerHTML = "<b>X 的形状是「字数 × 2048」</b>。一行一个字，把所有字叠起来，后面就能一次算完所有字。";
  },
  () => {
    const W = WE[exW], R = { Q: QE, K: KE, V: VE }[exW].slice(0, N4), lc = exW.toLowerCase(), c = `var(--${lc})`;
    $("#exBody").innerHTML = `<div class="ex-sub">${["Q", "K", "V"].map(n => `<button class="btn ${n === exW ? "on" : ""}" data-w="${n}">乘 W<sub>${n}</sub> 得 ${n}</button>`).join("")}</div>` +
      falk({ key: "X", m: XE.slice(0, N4), rows: T4, c: "var(--x)", name: "X", shape: "4 × 4" },
        { key: "W", m: W, c, name: `W<sub>${exW}</sub>`, shape: "4 × 3　训练出来的，固定", max: 1 },
        { key: "R", m: R, c, res: 1, name: exW, shape: "4 × 3：4 个字 × 每字 3 个数" },
        `X × W<sub>${exW}</sub> = ${exW}<br><span class="note">左边一行 × 上边一列<br>→ 落在交叉格</span>`);
    $$(".ex-sub .btn").forEach(b => b.onclick = () => { exW = b.dataset.w; EX[1](); });
    const how = (i, j) => { exHL([...rowIds("X", i, 4), ...colIds("W", j, 4), `R-${i}-${j}`]);
      $("#exHow").innerHTML = `「${T4[i]}」的 ${lc} 的第 ${j + 1} 个数 = X 第 ${i + 1} 行 × W<sub>${exW}</sub> 第 ${j + 1} 列<br><code>= ${terms(XE[i], W.map(r => r[j]))} = <b>${R[i][j]}</b></code>`; };
    bindRes("R", how); how(2, 1);
    $("#exCnt").innerHTML = `<span>缩小版：每格 4 次乘法 × 12 格 = <b>48</b> 次（Q、K、V 各一遍）</span><span>Qwen4 一个字、一层：x(2048) × W<sub>Q</sub>(2048×4096) + W<sub>K</sub>、W<sub>V</sub>(各 2048×512) ≈ <b>1050 万</b>次</span>`;
    $("#exCap").innerHTML = "同一个 X 分别乘三个不同的 W，得到 Q、K、V 三张表，形状都是「字数 × 3」。<b>每一行仍然是一个字</b>：第 i 行只由第 i 个字的 x 决定，和别的字无关。";
  },
  () => {
    const Kt = tr(KE.slice(0, N4));
    $("#exBody").innerHTML = `<div class="ex-row" style="margin-bottom:26px"><div>${M(KE.slice(0, N4), { key: "Ko", rows: T4, c: "var(--k)" })}${nm("K", "4 × 3：一行一个字")}</div>
        <div class="ex-corner" style="text-align:left;max-width:360px"><b>转置</b>：把 K 横过来，行变列。<br>K 第 1 行「我」的 [0, 1, 1]，变成下方 K<sup>T</sup> 的第 1 列。<br>转完以后，<b>一列就是一个字的 k</b>。</div></div>` +
      falk({ key: "Qa", m: QE.slice(0, N4), rows: T4, c: "var(--q)", name: "Q", shape: "4 × 3" },
        { key: "Kt", m: Kt, cols: T4, c: "var(--k)", name: "K<sup>T</sup>", shape: "3 × 4" },
        { key: "S", m: SE, c: "var(--k)", res: 1, name: "S = Q × K<sup>T</sup>", shape: "4 × 4：行 = 谁在问，列 = 问谁" },
        `为什么要转置？<br>乘法是「左行 × 上列」。<br>把 K 横过来，每个字的 k 才变成一列，正好和 q 的一行配对。`);
    const how = (i, j) => { exHL([...rowIds("Qa", i, 3), ...colIds("Kt", j, 3), `S-${i}-${j}`]);
      $("#exHow").innerHTML = `「${T4[i]}」问「${T4[j]}」= q<sub>${T4[i]}</sub> · k<sub>${T4[j]}</sub>（第 6 步第 2 小节的点积）<br><code>= ${terms(QE[i], KE[j])} = <b>${SE[i][j]}</b></code>`; };
    bindRes("S", how); how(3, 2);
    $("#exCnt").innerHTML = `<span>缩小版：16 格 × 3 次乘法 = <b>48</b> 次</span><span>Qwen4：字数 × 字数 × 256 次，<b>每组 q 各一张</b>（16 组）</span>`;
    $("#exCap").innerHTML = "看最后一行：「天」问 4 个字，问「北京」得分最高（13）。<b>这张表是「字数 × 字数」的</b>：字数翻倍，格子变 4 倍。";
  },
  () => {
    $("#exBody").innerHTML = `<div class="ex-row tight">
      <div>${M(SE, { key: "S0", rows: T4, cols: T4, c: "var(--k)" })}${nm("S", "原始分数")}</div>
      <div class="ex-arrow"><b>→</b>÷ √3<br>盖住右上角</div>
      <div>${M(SSE, { key: "S1", rows: T4, cols: T4, c: "var(--k)", fmt: f1, mask: (i, j) => j > i })}${nm("S ÷ √d", "d = 3（每个 k 有几个数）")}</div>
      <div class="ex-arrow"><b>→</b>每一行<br>softmax</div>
      <div>${M(AE, { key: "A", rows: T4, cols: T4, c: "var(--new)", fmt: fp, max: 1, res: 1, mask: (i, j) => j > i })}${nm("A", "比例表：每行加起来 100%")}</div></div>`;
    const how = (i, j) => { if (j > i) return; exHL([...rowIds("S1", i, i + 1), `A-${i}-${j}`]);
      const row = SSE[i].slice(0, i + 1);
      $("#exHow").innerHTML = `「${T4[i]}」分给「${T4[j]}」的比例 = e<sup>${f1(SSE[i][j])}</sup> ÷ (${row.map(v => `e<sup>${f1(v)}</sup>`).join(" + ")}) = <b>${fp(AE[i][j])}</b><br><span class="note">盖住的格子不参与，比例为 0。</span>`; };
    bindRes("A", how); how(3, 2);
    $("#exCnt").innerHTML = `<span>第 1 行「我」只能看自己，所以是 100%</span><span>最后一行「天」能看全部 4 个字</span>`;
    $("#exCap").innerHTML = "三件事：除以 √3 让分数别太极端（第 4 小节）；右上角是「问后面的字」，那时后面的字还不存在，盖住；每一行各自换算成比例。";
  },
  () => {
    $("#exBody").innerHTML = falk({ key: "Ab", m: AE, rows: T4, c: "var(--new)", fmt: fp, max: 1, mask: (i, j) => j > i, name: "A", shape: "4 × 4" },
      { key: "Vb", m: VE.slice(0, N4), rows: T4, c: "var(--v)", name: "V", shape: "4 × 3：一行一个字的内容" },
      { key: "O", m: OE, c: "var(--v)", fmt: f1, res: 1, name: "O = A × V", shape: "4 × 3：每个字查到的结果" },
      `A × V = O<br><span class="note">比例 × 内容<br>再加起来</span>`);
    const how = (i, j) => { exHL([...rowIds("Ab", i, 4), ...colIds("Vb", j, 4), `O-${i}-${j}`]);
      $("#exHow").innerHTML = `「${T4[i]}」查到的结果的第 ${j + 1} 个数 = 每个字分到的比例 × 这个字 v 的第 ${j + 1} 个数，再加起来<br><code>= ${AE[i].map((a, k) => `${fp(a)}×${VE[k][j]}`).join(" + ")} = <b>${f1(OE[i][j])}</b></code>`; };
    bindRes("O", how); how(3, 0);
    $("#exCnt").innerHTML = `<span>缩小版：12 格 × 4 次 = <b>48</b> 次</span><span>之后 O 再乘 W<sub>O</sub>，变回 x 的长度，加回到 x 上（第 5 步的残差相加）</span>`;
    $("#exCap").innerHTML = "「天」那一行：78% 来自「北京」的 v，所以结果最像「北京」的内容。<b>整个注意力就是这四张表：Q、K、V 各乘一次，S、A 各算一次。</b>";
  },
  () => {
    const n = 5, Kc = { key: "K5", m: KE, rows: TE, c: "var(--k)", dimRow: i => i < 4 }, Vc = { key: "V5", m: VE, rows: TE, c: "var(--v)", dimRow: i => i < 4 };
    const xq = [["Q", QE[4]], ["K", KE[4]], ["V", VE[4]]];
    $("#exBody").innerHTML = `<div class="ex-row" style="margin-bottom:24px">
        <div>${M([XE[4]], { key: "x5", rows: ["安"], c: "var(--new)" })}${nm("x<sub>安</sub>", "1 × 4：只有新字这一行")}</div>
        <div class="ex-arrow"><b>→</b>× W<sub>Q</sub>, W<sub>K</sub>, W<sub>V</sub></div>
        ${xq.map(([k, r]) => `<div>${M([r], { key: "n" + k, c: `var(--${k.toLowerCase()})` })}${nm(k.toLowerCase() + "<sub>安</sub>", "1 × 3")}</div>`).join("")}
        <div class="ex-arrow"><b>→</b>k、v 追加<br>进缓存</div>
        <div>${M(KE, Kc)}${nm("K 缓存", "5 × 3：灰 = 直接读")}</div>
        <div>${M(VE, Vc)}${nm("V 缓存", "5 × 3")}</div></div>` +
      falk({ key: "q5", m: [QE[4]], rows: ["安"], c: "var(--q)", name: "q<sub>安</sub>", shape: "1 × 3" },
        { key: "Kt5", m: tr(KE), cols: TE, c: "var(--k)", name: "K<sup>T</sup>", shape: "3 × 5" },
        { key: "s5", m: [s5], c: "var(--k)", res: 1, name: "S 的新一行", shape: "1 × 5" },
        `只有<b>一行</b>在问：<br>q<sub>安</sub> × K<sup>T</sup>`) +
      `<div class="ex-row" style="margin-top:18px"><div>${M([a5], { key: "a5", cols: TE, c: "var(--new)", fmt: fp, max: 1 })}${nm("比例", "softmax 后")}</div>
        <div class="ex-arrow"><b>→</b>× V 缓存</div><div>${M([o5], { key: "o5", c: "var(--v)", fmt: f1 })}${nm("o<sub>安</sub>", "1 × 3")}</div></div>`;
    const how = (i, j) => { exHL([...rowIds("q5", 0, 3), ...colIds("Kt5", j, 3), `s5-0-${j}`, ...rowIds("K5", j, 3)]);
      $("#exHow").innerHTML = `「安」问「${TE[j]}」<code>= ${terms(QE[4], KE[j])} = <b>${s5[j]}</b></code><br>${j < 4 ? `k<sub>${TE[j]}</sub> 是从缓存里直接读的，上一轮就算好了。` : "k<sub>安</sub> 是这一步刚算的。"}`; };
    bindRes("s5", how); how(0, 2);
    const useC = 1 * 4 * 9 + 1 * 3 * n + n * 3, noC = n * 4 * 9 + n * 3 * n + n * n * 3;
    $("#exCnt").innerHTML = `<span>用缓存：这一层做 <b>${useC}</b> 次乘法</span><span>不用缓存（5 个字全部重算）：<b>${noC}</b> 次</span>`;
    $("#exCap").innerHTML = "写新字时，所有矩阵都只多算<b>一行</b>：x、q、k、v、S、A、O 各一行。K、V 的前 4 行是上一轮存下的，<b>形状从 4 × 3 长成 5 × 3，旧的行一个数都没变</b>。q 只用了新字这一行，旧字的 q 从头到尾没再出现，所以不用存。";
  },
];
function exGo(s) { exS = s; EX[s](); $$("#exBtns .btn[data-s]").forEach(b => b.classList.toggle("on", +b.dataset.s === s)); $("#exNext").disabled = s === EX.length - 1; }
$$("#exBtns .btn[data-s]").forEach(b => b.onclick = () => exGo(+b.dataset.s));
$("#exNext").onclick = () => exGo(Math.min(EX.length - 1, exS + 1));
exGo(0);

// --- KV 缓存的 3D 数字块 ---
let cbH = "all";
const CB_POOL = 3.3 * 1073741824, CB_BPN = 4.5 / 8;
function cbFmtB(b) { return b < 1024 ? Math.round(b) + " B" : b < 1048576 ? (b / 1024).toFixed(1) + " KB" : b < 1073741824 ? (b / 1048576).toFixed(1) + " MB" : (b / 1073741824).toFixed(2) + " GB"; }
function drawCube() {
  const n = Math.max(1, Math.round(10 ** +$("#cbN").value));
  $("#cbNv").textContent = n.toLocaleString() + " 个字";
  const LX = 50 + 105 * Math.log10(n), H = 96, GAP = 34, DZ = 15, Z = DZ * 10;
  const c30 = 0.866, s30 = 0.5, ox = 150 + Z * c30, oy = 330;
  const P = (x, y, z) => [ox + (x - z) * c30, oy - y + (x + z) * s30];
  const pts = a => a.map(p => P(...p).map(v => v.toFixed(1)).join(",")).join(" ");
  function box(x0, x1, y0, y1, z0, z1, top, front, side, stroke = "#fff", op = 1) {
    return `<g opacity="${op}">
      <polygon points="${pts([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]])}" fill="${top}" stroke="${stroke}" stroke-width="1"/>
      <polygon points="${pts([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]])}" fill="${front}" stroke="${stroke}" stroke-width="1"/>
      <polygon points="${pts([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]])}" fill="${side}" stroke="${stroke}" stroke-width="1"/></g>`;
  }
  const line = (a, b, c = "rgba(255,255,255,.55)", w = 1) => { const [x1, y1] = P(...a), [x2, y2] = P(...b); return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}"/>`; };
  let s = "";
  const blocks = [{ y0: 0, name: "K", c: "var(--k)" }, { y0: H + GAP, name: "V", c: "var(--v)" }];
  blocks.forEach(b => {
    const y1 = b.y0 + H;
    s += box(0, LX, b.y0, y1, 0, Z, `color-mix(in oklab, ${b.c} 55%, #fff)`, `color-mix(in oklab, ${b.c} 80%, #fff)`, b.c, "rgba(255,255,255,.7)", cbH === "all" ? 1 : .35);
    for (let k = 1; k < 10; k++) { s += line([0, y1, k * DZ], [LX, y1, k * DZ]); s += line([LX, b.y0, k * DZ], [LX, y1, k * DZ]); }
    s += line([0, b.y0 + H / 2, Z], [LX, b.y0 + H / 2, Z]) + line([LX, b.y0 + H / 2, 0], [LX, b.y0 + H / 2, Z]);
    if (n <= 60) for (let t = 1; t < n; t++) { const x = LX * t / n; s += line([x, b.y0, Z], [x, y1, Z]) + line([x, y1, 0], [x, y1, Z]); }
    const [tx, ty] = P(0, b.y0 + H / 2, Z);
    s += `<text x="${tx - 14}" y="${ty + 5}" text-anchor="end" font-size="15" font-weight="800" fill="${b.c}">${b.name}</text>
      <text x="${tx - 14}" y="${ty + 23}" text-anchor="end" font-size="12" fill="var(--soft)">2 组 × 256 = 512 个数</text>`;
  });
  // 选中的片
  const tw = Math.max(LX / n, 7), hl = "color-mix(in oklab, var(--new) 55%, #fff)", hf = "var(--new)", hs = "color-mix(in oklab, var(--new) 75%, #000)";
  const sel = { one: [[LX - tw, LX, 0, Math.max(H / 512, 6), Z - DZ, Z]], tk: [[LX - tw, LX, 0, H, Z - DZ, Z]],
    tall: blocks.map(b => [LX - tw, LX, b.y0, b.y0 + H, 0, Z]), layer: [[0, LX, 0, H, Z - DZ, Z]], all: [] }[cbH];
  sel.forEach(r => s += box(...r, hl, hf, hs, "#fff"));
  // 坐标标注
  const [ax, ay] = P(0, 0, Z), [bx, by] = P(LX, 0, Z), [cx, cy] = P(LX, 0, 0);
  s += `<line x1="${ax}" y1="${ay + 16}" x2="${bx}" y2="${by + 16}" stroke="var(--ink)" stroke-width="1.5"/>
    <text transform="translate(${(ax + bx) / 2 - 12},${(ay + by) / 2 + 40}) rotate(30)" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">长：${n.toLocaleString()} 个字（写一个字长一片）</text>
    <line x1="${bx + 12}" y1="${by + 6}" x2="${cx + 12}" y2="${cy + 6}" stroke="var(--ink)" stroke-width="1.5"/>
    <text transform="translate(${(bx + cx) / 2 + 24},${(by + cy) / 2 + 26}) rotate(-30)" text-anchor="middle" font-size="14" font-weight="700" fill="var(--ink)">厚：10 个全注意力层</text>`;
  $("#cubeSvg").innerHTML = s;
  const cnt = { one: 1, tk: 512, tall: 10240, layer: 512 * n, all: 10240 * n }[cbH];
  $("#cbCnt").textContent = cnt.toLocaleString() + " ";
  $("#cbB").textContent = cbFmtB(cnt * CB_BPN);
  const p = cnt * CB_BPN / CB_POOL * 100;
  $("#cbP").textContent = p < 0.001 ? "不到十万分之一" : p < 1 ? p.toFixed(p < 0.01 ? 4 : 2) + "%" : p.toFixed(0) + "%";
  $$("#cbBtns .btn").forEach(b => b.classList.toggle("on", b.dataset.h === cbH));
}
$("#cbN").oninput = drawCube;
$$("#cbBtns .btn").forEach(b => b.onclick = () => { cbH = b.dataset.h; drawCube(); });
drawCube();

// --- 表一个字一个字长出来 ---
let gwN = 4, gwF = 0;
function drawGrow() {
  const n = gwN, T = TOK;
  let h = `<div></div>` + T.map((t, j) => {
    if (j >= n) return `<div class="ch" style="opacity:.15"><b>${t}</b></div>`;
    const uses = n - j, lit = gwF === 4 && j === 0 ? "lit" : "";
    return `<div class="ch ${lit}"><span class="K">k</span><span class="V">v</span> <b>${t}</b><br><span class="use">被用 ${uses} 次</span></div>`;
  }).join("");
  T.forEach((t, i) => {
    const lit = gwF === 3 && i === 0 ? "lit" : "";
    h += i < n ? `<div class="rh ${lit}"><span class="Q">q</span> <b>${t}</b> <span class="use">用 1 次</span></div>` : `<div class="rh" style="opacity:.15"><b>${t}</b></div>`;
    T.forEach((_, j) => {
      let cls = "none";
      if (i < n && j <= i) cls = i === n - 1 ? "new" : "old";
      let lit = "";
      if (gwF === 1 && i < n && j > i) cls = "old", lit = "lit";
      if (gwF === 2 && i < n - 1 && j <= i) lit = "lit";
      if (gwF === 3 && i === 0 && j === 0) lit = "lit";
      if (gwF === 4 && j === 0 && i < n) lit = "lit";
      const txt = gwF === 1 && j > i && i < n ? "看不到" : cls === "none" ? "" : cls === "new" ? "新算" : "不变";
      h += `<div class="c ${cls} ${lit}">${txt}</div>`;
    });
  });
  const g = $("#gw");
  g.style.gridTemplateColumns = `96px repeat(${T.length}, auto)`;
  g.innerHTML = h;
  $("#gwNew").textContent = n + " 格";
  $("#gwAll").textContent = n * (n + 1) / 2 + " 格";
  $("#gwStatus").innerHTML = n === 4 ? "已经写到「我 爱 北京 天」（和第 4 步一样）" : `写了「${T[n - 1]}」：表多了一行（蓝色），上面的行一格没变`;
  $("#gwNext").disabled = n === T.length;
}
$("#gwNext").onclick = () => { gwN = Math.min(TOK.length, gwN + 1); gwF = 0; drawGrow(); };
$("#gwReset").onclick = () => { gwN = 4; gwF = 0; drawGrow(); };
$$("#finds > div").forEach(d => {
  d.onmouseenter = () => { if (gwN < TOK.length) gwN = TOK.length; gwF = +d.dataset.f; $$("#finds > div").forEach(x => x.classList.toggle("on", x === d)); drawGrow(); };
  d.onclick = d.onmouseenter;
});
$("#finds").onmouseleave = () => { gwF = 0; $$("#finds > div").forEach(x => x.classList.remove("on")); drawGrow(); };
drawGrow();

/* ================= 8 硬件 ================= */
const fmtT = ms => ms < 1 ? (ms * 1000).toFixed(ms < .01 ? 1 : 0) + " µs" : ms < 1000 ? (ms < 10 ? ms.toFixed(1) : Math.round(ms)) + " ms" : (ms / 1000).toFixed(1) + " 秒";
const logW = (ms, lo, hi) => Math.max(1.5, Math.min(100, Math.log(ms / lo) / Math.log(hi / lo) * 100));
const TIER_BW = [
  { n: "显存 → 计算核心", bw: 1792, c: "var(--new)" },
  { n: "内存 → 显存（PCIe 3.0）", bw: 16, c: "var(--x)" },
  { n: "固态 NVMe → 显存", bw: 7, c: "#7b8296" },
  { n: "机械硬盘 → 显存", bw: .25, c: "#a3a8b6" },
];
function drawMove(btn) {
  const gb = +btn.dataset.gb;
  $$("#mvBtns .btn").forEach(b => b.classList.toggle("on", b === btn));
  $("#mvLabel").textContent = "搬运：" + btn.dataset.l;
  const rows = TIER_BW.map(t => ({ n: t.n, ms: gb / t.bw * 1000, c: t.c }));
  if (gb < 1) rows.push({ n: "不搬，重算（预填充）", ms: 2700, c: "var(--waste)" });
  const hi = Math.max(...rows.map(r => r.ms)) * 1.3, lo = Math.min(...rows.map(r => r.ms)) / 3;
  $("#mvRows").innerHTML = rows.map(r => `<div class="mvrow"><span>${r.n}</span><div class="tr"><div style="background:${r.c}" data-w="${logW(r.ms, lo, hi)}"></div></div><span class="t">${fmtT(r.ms)}</span></div>`).join("");
  requestAnimationFrame(() => requestAnimationFrame(() => $$("#mvRows .tr > div").forEach(d => { d.style.transition = "width .7s cubic-bezier(.2,.8,.2,1)"; d.style.width = d.dataset.w + "%"; })));
}
$$("#mvBtns .btn").forEach(b => b.onclick = () => drawMove(b));
onView($("#figTier"), () => drawMove($("#mvBtns .btn")));

// --- roofline：Qwen4-35B-A3B on RTX 5090，标称参数 ---
const GIB = 1073741824, BW = 1.792e12, PEAK = 1.676e15;
const W_ALWAYS = (3.33 + 0.95) * GIB, W_EXPERT = 16.88 * GIB, FLOP_TOK = 2 * 3e9;
function drawRoof(n) {
  n = Math.max(1, Math.round(n));
  const f = 1 - Math.pow(1 - 8 / 256, n);
  const bytes = W_ALWAYS + W_EXPERT * f, flops = n * FLOP_TOK;
  const tm = bytes / BW * 1000, tc = flops / PEAK * 1000, mx = Math.max(tm, tc);
  $("#rfN").textContent = n.toLocaleString();
  $("#rfMem").textContent = fmtT(tm); $("#rfCmp").textContent = fmtT(tc);
  $("#rfMemBar").style.width = tm / mx * 100 + "%"; $("#rfCmpBar").style.width = Math.max(.4, tc / mx * 100) + "%";
  $("#rfExp").textContent = Math.round(f * 100) + "%";
  $("#rfAI").textContent = Math.round(flops / bytes).toLocaleString();
  $("#rfTps").textContent = Math.round(n / mx * 1000).toLocaleString();
  const v = $("#rfVerdict");
  if (tm > tc) {
    v.style.background = "color-mix(in oklab, var(--k) 14%, #fff)";
    v.innerHTML = `<b>被带宽卡住。</b>计算核心有 <b>${(100 - tc / tm * 100).toFixed(tc / tm < .01 ? 1 : 0)}%</b> 的时间在等数据。再多塞一些 token 进这一步，几乎不增加耗时。`;
  } else {
    v.style.background = "color-mix(in oklab, var(--q) 12%, #fff)";
    v.innerHTML = `<b>被算力卡住。</b>数据早就搬来了，计算核心在全力运算。再多塞 token，耗时就跟着线性上涨。`;
  }
  $$("#rfPre .btn").forEach(b => b.classList.toggle("on", +b.dataset.n === n));
}
$("#rfSlider").oninput = e => drawRoof(2 ** +e.target.value);
$$("#rfPre .btn").forEach(b => b.onclick = () => { $("#rfSlider").value = Math.log2(+b.dataset.n); drawRoof(+b.dataset.n); });
drawRoof(1);

/* ================= 9 实战 ================= */
$("#layers40").innerHTML = Array.from({ length: 40 }, (_, i) =>
  `<div class="${i % 4 === 3 ? "full" : "lin"}" title="第 ${i + 1} 层：${i % 4 === 3 ? "全注意力，存 K、V" : "线性注意力，不存 K、V"}"></div>`).join("");

(function experts() {
  const box = $("#experts");
  box.insertAdjacentHTML("beforebegin", `<div style="display:flex;align-items:center;gap:8px;margin-top:10px;font-size:13px;color:var(--soft)"><i style="flex:none;width:22px;height:22px;border-radius:4px;background:var(--ink)"></i>共享专家：每个 token 都用</div>
    <div style="font-size:13px;color:var(--soft);margin-top:8px">256 个路由专家：</div>`);
  box.innerHTML = Array.from({ length: 256 }, () => "<i></i>").join("");
  const cells = $$("#experts i"), r = rng(99);
  const tick = () => {
    cells.forEach(c => c.classList.remove("on"));
    const s = new Set(); while (s.size < 8) s.add(Math.floor(r() * 256));
    s.forEach(i => cells[i].classList.add("on"));
  };
  tick(); setInterval(tick, 1200);
})();

const WF = [
  { t: "假如 40 层都是全注意力、16 组 K/V、16 位存", d: "40 层 × 2 × 16 组 × 256 × 2 字节", b: 655360 },
  { t: "GQA：16 组 q 共用 2 组 K、V", d: "÷ 8", b: 81920 },
  { t: "混合注意力：只有 10 层存 KV", d: "÷ 4", b: 20480 },
  { t: "NVFP4：每个数约 4.5 位", d: "÷ 3.6（4 位数字 + 每 16 个数一个缩放因子）", b: 5760 },
  { t: "vLLM 里实际折算", d: "3.3 GiB ÷ 48.8 万 token，含分块和附带数据", b: 7256, final: true },
];
const fmtB = b => b >= 10240 ? Math.round(b / 1024) + " KB" : (b / 1024).toFixed(1) + " KB";
$("#wf").innerHTML = WF.map(r => `<div class="wf-row ${r.final ? "final" : ""}"><div>${r.t}<div class="d">${r.d}</div></div>
  <div class="tr"><div data-w="${Math.log(r.b / 1500) / Math.log(655360 / 1500) * 100}"></div></div><span class="t">${fmtB(r.b)}</span></div>`).join("");
onView($("#figWater"), () => $$("#wf .tr > div").forEach((d, i) => setTimeout(() => d.style.width = d.dataset.w + "%", i * 350)));

const LG_W = [["路由专家", 16.88, "#2f3546"], ["其他层权重", 3.33, "#4a5168"], ["MTP 预测层", 1.60, "#646c85"], ["lm_head", 0.95, "#7f87a0"], ["视觉编码器", 0.83, "#9aa1b8"], ["其他固定占用", 1.81, "#b4bacb"]];
const LG = {
  8192: [...LG_W, ["激活预留", 2.27, "var(--q)"], ["CUDA graph", 0.25, "#e0b341"], ["KV 缓存", 2.12, "linear-gradient(90deg,var(--k),var(--v))", 1], ["留给系统（5%）", 1.80, "#e8e6df"]],
  4096: [...LG_W, ["激活预留", 1.09, "var(--q)"], ["CUDA graph", 0.25, "#e0b341"], ["KV 缓存", 3.30, "linear-gradient(90deg,var(--k),var(--v))", 1], ["留给系统（5%）", 1.80, "#e8e6df"]],
};
function drawLedger(m) {
  const segs = LG[m], tot = segs.reduce((a, s) => a + s[1], 0);
  $("#lgBar").innerHTML = segs.map(s => `<div style="flex-grow:${s[1]};flex-basis:0;background:${s[2]};${s[2].startsWith("#e") ? "color:var(--soft)" : ""}" title="${s[0]} ${s[1]} GiB">${s[1] / tot > .07 ? s[0] : ""}</div>`).join("");
  $("#lgList").innerHTML = segs.map(s => `<div class="${s[3] ? "hl" : ""}"><i style="background:${s[2]}"></i><span>${s[0]}${s[3] ? `<b>（约 ${m === "8192" ? "29.8" : "48.8"} 万 token）</b>` : ""}</span><span class="v">${s[1].toFixed(2)} GiB</span></div>`).join("");
  $$("#lgBtns .btn").forEach(b => b.classList.toggle("on", b.dataset.m === String(m)));
}
$$("#lgBtns .btn").forEach(b => b.onclick = () => drawLedger(b.dataset.m));
drawLedger("4096");

const CAP = 488355;
function drawPool() {
  const ctx = +$("#plCtx").value * 1e4, n = +$("#plN").value, u = n * ctx / CAP;
  $("#plCtxV").textContent = (ctx / 1e4) + " 万 token";
  $("#plNV").textContent = n + " 个";
  let h = "";
  for (let i = 0; i < n; i++) {
    const start = i * ctx / CAP * 100, w = Math.max(0, Math.min(100 - start, ctx / CAP * 100));
    if (w <= 0) break;
    h += `<div class="req" style="width:${w}%;background:${i % 2 ? "var(--v)" : "var(--k)"}">${w > 6 ? "请求 " + (i + 1) : ""}</div>`;
  }
  h += `<div class="zone" style="left:50%"></div><div class="zone" style="left:70%"></div>`;
  $("#pool").innerHTML = h;
  const fit = Math.floor(CAP / ctx), safe = Math.max(1, Math.floor(CAP * .5 / ctx));
  const say = $("#plSay");
  const tail = `<br><span class="note">这么长的上下文，池子最多同时放下 ${fit} 个；想让命中率留在 80% 以上，同时在跑最好不超过 ${safe} 个。</span>`;
  if (u <= .5) { say.style.background = "color-mix(in oklab, var(--v) 12%, #fff)"; say.innerHTML = `占用 <b>${Math.round(u * 100)}%</b>：从容。agent 去跑工具时，它的历史大概率还留在池子里，实测这个区间命中率 80–97%。` + tail; }
  else if (u <= .7) { say.style.background = "#fff6dc"; say.innerHTML = `占用 <b>${Math.round(u * 100)}%</b>：开始互相挤。偶尔有历史被清掉，抢占开始出现，实测命中率 58–92%。` + tail; }
  else if (u <= 1) { say.style.background = "color-mix(in oklab, var(--k) 16%, #fff)"; say.innerHTML = `占用 <b>${Math.round(u * 100)}%</b>：历史经常被挤掉，下一轮回来只能整段重算，实测命中率掉到 20–45%。` + tail; }
  else { say.style.background = "color-mix(in oklab, var(--waste) 14%, #fff)"; say.innerHTML = `需要 <b>${Math.round(u * 100)}%</b>：装不下。vLLM 只能让一部分请求排队，或者把正在跑的请求踢出去（抢占），之后整段重算。` + tail; }
}
$("#plCtx").oninput = drawPool; $("#plN").oninput = drawPool;
drawPool();

const BACK = [
  { n: "还在显存里（缓存命中）", ms: .25, c: "var(--v)" },
  { n: "从内存搬回（PCIe 3.0）", ms: 28, c: "var(--x)" },
  { n: "从固态 NVMe 读回", ms: 63, c: "#7b8296" },
  { n: "从机械硬盘读回", ms: 1760, c: "#a3a8b6" },
  { n: "扔掉，重算 6 万 token", ms: 2700, c: "var(--waste)" },
];
$("#backRows").innerHTML = BACK.map(r => `<div class="mvrow"><span>${r.n}</span><div class="tr"><div style="background:${r.c}" data-w="${logW(r.ms, .08, 4000)}"></div></div><span class="t">${r.ms === 2700 ? "约 2.4–3 秒" : "约 " + fmtT(r.ms)}</span></div>`).join("");
onView($("#figBack"), () => $$("#backRows .tr > div").forEach((d, i) => setTimeout(() => { d.style.transition = "width .7s cubic-bezier(.2,.8,.2,1)"; d.style.width = d.dataset.w + "%"; }, i * 200)));

/* ================= 5 Transformer 全貌 ================= */
const TF = {
  tok: ["输入的字", "「我」「爱」「北京」「天」", "模型拿到的是到目前为止的所有字。要写第 5 个字时，输入就是这 4 个。", "用了缓存以后，前 3 个字早就算过了，这一步真正要送进网络的只有最新的「天」。"],
  emb: ["词向量表", "x = 词向量表[「天」]", "第 2 步讲过：按编号查表，得到这个字的一串数字 x。Qwen4 里 x 有 2048 个数。", "表是固定的，同一个字每次查到的 x 都一样。"],
  norm1: ["归一化（RMSNorm）", "a = Norm(x)", "把 x 整体缩放到统一的大小，防止层数一多，数字越滚越大或越缩越小。<b>每个字只算自己，不看别的字。</b>", "不看别的字，不需要缓存。"],
  attn: ["注意力", "q = a·W<sub>Q</sub>　k = a·W<sub>K</sub>　v = a·W<sub>V</sub><br>o = softmax(q·K<sup>T</sup> / √d)·V<br>输出 = o·W<sub>O</sub>", "就是第 3、4 步讲的那一套：用<b>这一层自己的</b>三个矩阵变出 q、k、v；新字的 q 去对所有字的 K，按比例混所有字的 V。最后再乘一个输出矩阵 W<sub>O</sub>，把结果变回和 x 一样长。<br><br><b>整个网络里，只有这一步让字和字交换信息。</b>", "KV Cache 就挂在这里：新字的 k、v 写进去，所有字的 K、V 从这里读出来。40 层每层各有一份。"],
  kv: ["KV Cache", "本层的 K = [k<sub>我</sub>, k<sub>爱</sub>, k<sub>北京</sub>, k<sub>天</sub>]<br>本层的 V = [v<sub>我</sub>, v<sub>爱</sub>, v<sub>北京</sub>, v<sub>天</sub>]", "注意力公式里的大写 K、V，就是把每个字的 k、v 一行一行叠起来的表。不用缓存时，每写一个字都要把这张表从头算一遍；用缓存时，只算新字那一行，追加到表的末尾。", "这就是整页讲的东西。它在每一层的注意力旁边各有一份。"],
  add1: ["残差相加", "h = x + 注意力输出", "注意力查到的消息不替换 x，而是<b>加</b>在 x 上。原来的信息一路保留下来，叠几十层也训练得动。", "每个字只算自己，不需要缓存。"],
  norm2: ["归一化", "b = Norm(h)", "进前馈网络前，再把大小调一次。", "不需要缓存。"],
  ffn: ["前馈网络（MoE）", "输出 = 挑中的 8 个专家(b) 的加权和 + 共享专家(b)", "对每个字单独做一次更深的加工，模型学到的大量「知识」存在这里的参数里。Qwen4 里它是 MoE：256 个专家小网络，路由器给每个字挑 8 个来算（第 10 步）。<br><br><b>每个字只处理自己，完全不看别的字。</b>", "不看别的字，所以旧字在这里算出的结果，写新字时根本用不上，也不用存。"],
  add2: ["残差相加", "x ← h + 前馈输出", "把前馈的结果加回去，就是这一层的输出，它又是下一层的输入 x。", "不需要缓存。"],
  normf: ["最后的归一化", "z = Norm(x)", "40 层都走完后，再调一次大小。", "不需要缓存。"],
  head: ["输出层（lm_head）", "分数 = z·W<sub>out</sub>", "一个很大的矩阵，把 z 变成词表里每个字各一个分数。Qwen4 的词表有 24.8 万个 token，所以出来 24.8 万个分数。", "只对最新的字算。"],
  pick: ["选出下一个字", "概率 = softmax(分数) → 「安」", "把分数换成概率，按概率挑一个字。挑出的「安」接到末尾，再从最下面进去，开始写下一个字。", "这一圈走完，「天」在 40 层里的 K、V 都已经进了缓存。"],
};
function tfShow(k) {
  const t = TF[k];
  $$("#figTf [data-k]").forEach(e => e.classList.toggle("on", e.dataset.k === k || (k === "kv" && e.dataset.k === "attn" && false)));
  $("#tfSide").innerHTML = `<h4>${t[0]}</h4><div class="tf-f">${t[1]}</div><div class="tf-d">${t[2]}</div><div class="tf-kvline"><b>和 KV Cache 的关系：</b>${t[3]}</div>`;
}
$$("#figTf [data-k]").forEach(e => e.onclick = () => { tfStop(); tfShow(e.dataset.k); });
let tfRun = 0;
const tfStop = () => { tfRun++; $("#tfWalk").textContent = "▶ 跟着「天」走一遍"; };
$("#tfWalk").onclick = async () => {
  const id = ++tfRun; $("#tfWalk").textContent = "⏸ 走着…";
  const path = ["tok", "emb", "norm1", "attn", "kv", "add1", "norm2", "ffn", "add2", "normf", "head", "pick"];
  for (let i = 0; i < path.length; i++) {
    if (id !== tfRun) return;
    tfShow(path[i]);
    $("#tfStatus").textContent = `${i + 1} / ${path.length}` + (i >= 2 && i <= 8 ? "　（这一段在 40 层里各走一次）" : "");
    await sleep(path[i] === "attn" || path[i] === "kv" || path[i] === "ffn" ? 4200 : 2600);
  }
  if (id === tfRun) { $("#tfWalk").textContent = "▶ 再走一遍"; $("#tfStatus").textContent = "走完一圈，写出了「安」"; }
};
tfShow("attn");

/* --- 竖线图 --- */
let stN = 4, stCache = 1;
function drawStream() {
  const n = stN, CX = i => 200 + i * 128, LAYERS = [{ n: "第 1 层", y: 410 }, { n: "第 2 层", y: 290 }, { n: "第 40 层", y: 140 }];
  const AW = 92, AH = 30, FY = -52;
  let s = `<defs><marker id="sa" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--k)"/></marker>
    <marker id="su" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="var(--new)"/></marker></defs>`;
  s += `<text x="40" y="${(LAYERS[1].y + LAYERS[2].y) / 2 - 18}" font-size="22" fill="var(--faint)">⋮</text>`;
  LAYERS.forEach(L => s += `<text x="40" y="${L.y + FY / 2 + 5}" font-size="14" font-weight="700" fill="var(--soft)">${L.n}</text>
    <line x1="110" y1="${L.y + 26}" x2="930" y2="${L.y + 26}" stroke="var(--rule)" stroke-dasharray="3 5"/>`);
  s += `<text x="40" y="505" font-size="14" fill="var(--soft)">查表</text><text x="40" y="545" font-size="14" fill="var(--soft)">输入</text>`;
  TOK.forEach((t, i) => {
    const x = CX(i), vis = i < n, isNew = i === n - 1, op = vis ? 1 : .12;
    const run = vis && (isNew || !stCache);
    const fillRun = isNew ? "var(--new)" : "var(--waste)";
    s += `<g opacity="${op}">
      <line x1="${x}" y1="530" x2="${x}" y2="${LAYERS[2].y + FY - 16}" stroke="${run ? fillRun : "#d5d8de"}" stroke-width="${run ? 3 : 2}" opacity="${run ? .5 : 1}"/>
      <rect x="${x - 36}" y="527" width="72" height="28" rx="8" fill="${isNew && vis ? "var(--new)" : "#eef0f4"}"/>
      <text x="${x}" y="546" text-anchor="middle" font-size="15" font-weight="700" fill="${isNew && vis ? "#fff" : "var(--ink)"}">${t}</text>
      <circle cx="${x}" cy="500" r="7" fill="${run ? fillRun : "#c9ccd3"}"/>`;
    LAYERS.forEach(L => {
      const ay = L.y, fy = L.y + FY;
      const attnFill = !vis ? "#eef0f4" : run ? fillRun : "url(#kvg)";
      s += `<rect x="${x - AW / 2}" y="${fy - AH / 2}" width="${AW}" height="${AH}" rx="7" fill="${run ? fillRun : "#eceef2"}"/>
        <text x="${x}" y="${fy + 5}" text-anchor="middle" font-size="12" font-weight="700" fill="${run ? "#fff" : "var(--faint)"}">${!vis ? "" : run ? "前馈" : "前馈（不用）"}</text>
        <rect x="${x - AW / 2}" y="${ay - AH / 2}" width="${AW}" height="${AH}" rx="7" fill="${attnFill}"/>
        <text x="${x}" y="${ay + 5}" text-anchor="middle" font-size="12" font-weight="700" fill="#fff">${!vis ? "" : run ? "注意力" : "存的 K V"}</text>`;
    });
    s += `</g>`;
  });
  s = s.replace("</defs>", `<linearGradient id="kvg"><stop offset="0" stop-color="var(--k)"/><stop offset="1" stop-color="var(--v)"/></linearGradient></defs>`);
  // 横向箭头：新字在每层读所有旧字的 K V
  const nx = CX(n - 1);
  LAYERS.forEach(L => {
    for (let i = 0; i < n - 1; i++) {
      const ox = CX(i), oy = L.y - AH / 2, ex = nx - AW / 2 - 3, ey = L.y - 9 + (n > 2 ? 18 * i / (n - 2) : 9);
      const adj = i === n - 2;
      const d = adj ? `M${CX(i) + AW / 2},${L.y} L${ex},${L.y}`
        : `M${ox},${oy} C${ox},${oy - 26} ${ex - 50},${ey - 34} ${ex},${ey}`;
      s += `<path d="${d}" fill="none" stroke="var(--k)" stroke-width="2" opacity=".8" marker-end="url(#sa)"/>`;
    }
  });
  // 顶部输出
  const nxt = TOK[n] || "…";
  s += `<line x1="${nx}" y1="${LAYERS[2].y + FY - 16}" x2="${nx}" y2="40" stroke="var(--new)" stroke-width="3" marker-end="url(#su)"/>
    <rect x="${nx + 12}" y="14" width="160" height="34" rx="9" fill="var(--ink)"/>
    <text x="${nx + 92}" y="37" text-anchor="middle" font-size="14" font-weight="700" fill="#fff">输出层 → 写出「${nxt}」</text>`;
  $("#streamSvg").innerHTML = s;
  $("#stRun").textContent = stCache ? "1 个" : n + " 个";
  $("#stRead").textContent = stCache ? `从缓存直接读` : `全部重算一遍`;
  $("#stStatus").textContent = `正在用「${TOK[n - 1]}」写下一个字`;
  $("#stNext").disabled = n === TOK.length;
}
$("#stNext").onclick = () => { stN = Math.min(TOK.length, stN + 1); drawStream(); };
$("#stReset").onclick = () => { stN = 4; drawStream(); };
$$("#stMode button").forEach(b => b.onclick = () => { stCache = +b.dataset.m; $$("#stMode button").forEach(x => x.classList.toggle("on", x === b)); drawStream(); });
drawStream();
})();
