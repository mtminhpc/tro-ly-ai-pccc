// Lớp phân tích trang trí (canvas mạng sợi hội tụ). Chỉ để xem: khung chứa đặt aria-hidden.
// taoHud(canvas, dsVanBan) -> { bat, tat, chieuSang, ghi }
//   bat()             : vào trạng thái đang tìm (sợi sáng dần, hội tụ)
//   tat(dsMa?)        : hết tìm; dsMa là các ma_van_ban làm căn cứ (sáng lên), bỏ trống thì về nghỉ
//   chieuSang(ma)     : làm sáng văn bản có ma_van_ban tương ứng trong chốc lát
//   ghi(chu, nong?)   : thêm một dòng vào ô nhật ký (nếu có)

const TEAL = [95, 227, 208], FIRE = [255, 122, 26], WARM = [255, 214, 170], ICE = [215, 255, 247], TXT = [184, 210, 204], FIRE2 = [255, 168, 104];
const MONO = "'JetBrains Mono', Consolas, monospace";
const FRAME = 1 / 30;
const HE_THONG = ['câu hỏi thường gặp', 'bộ lọc lạc đề', 'nhật ký hỏi'];
const BUOC = ['tách ý câu hỏi', 'truy hồi đoạn', 'xếp hạng lại', 'đối chiếu điều khoản', 'soạn trả lời', 'kiểm trích dẫn', 'đối chiếu nguyên văn', 'gắn mã câu'];
const HOT_R = [3, 5, 6];

const lerp = (a, b, t) => a + (b - a) * t;
const mixC = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${clamp(a, 0, 1).toFixed(3)})`;
const sm = (e0, e1, x) => { x = clamp((x - e0) / (e1 - e0), 0, 1); return x * x * (3 - 2 * x); };
const bez = (a, b, c, d, u) => { const v = 1 - u; return v * v * v * a + 3 * v * v * u * b + 3 * v * u * u * c + u * u * u * d; };
const pad = (n) => String(n).padStart(2, '0');
const gio = () => { const d = new Date(); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(pad).join(':'); };
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const ngan = (s, n) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export function taoHud(canvas, dsVanBan) {
  const ctx = canvas.getContext('2d');
  const stage = canvas.parentElement;
  const an = canvas.closest('.an') || stage;
  let tagsEl = stage.querySelector('.tags');
  if (!tagsEl) { tagsEl = document.createElement('div'); tagsEl.className = 'tags'; stage.appendChild(tagsEl); }
  const logEl = an.querySelector('.log');
  const barsEl = an.querySelector('.bars');
  const matEl = an.querySelector('.matrix');

  const RM = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  let Q = ((window.matchMedia && window.matchMedia('(max-width: 760px)').matches) || (navigator.hardwareConcurrency || 8) <= 4) ? 0.65 : 1;

  const vb = [];
  const daCo = new Set();
  for (const v of dsVanBan || []) {
    if (!v || !v.ma_van_ban || daCo.has(v.ma_van_ban)) continue;
    daCo.add(v.ma_van_ban);
    vb.push({ ma: v.ma_van_ban, nhan: String(v.nhan || v.ma_van_ban) });
  }
  const docs = vb.slice(0, 11);
  const L = [...docs.map((d) => d.nhan), ...HE_THONG];
  const GUARD = docs.length + 1;
  const R = BUOC;

  const P = { k: 0.38, heat: 0, spd: 0.35, ph: 0, state: 'idle', st: 3, mobile: false };
  let hotDocs = new Set();
  let pingUntil = 0;
  const tags = [];
  let W = 0, H = 0, cx = 0, cy = 0, x0 = 0, x1 = 0, fs = 10.5, nL = 0, nR = 0, yL = [], yR = [], SL = [], SR = [], parts = [], labL = [], labR = [], dpr = 1;
  let running = false, last = 0, slow = 0, dirty = true, visible = true, stripT = 0;

  function tag(l1, l2, o = {}) {
    const el = document.createElement('div');
    el.className = 'tag';
    el.innerHTML = '<b></b><span></span>';
    tagsEl.appendChild(el);
    const T = { el, ma: o.ma, minor: !!o.minor, line: o.line !== false, on: false, shown: false, hot: false, hotShown: false, ax: 0, ay: 0, ox: 10, oy: -30, a: 0, w: 0, h: 0, x: -1, y: -1, l1: null, l2: null, pingUntil: 0 };
    T.set = (a, b) => {
      if (a !== T.l1) { T.l1 = a; el.firstChild.textContent = a; T.w = 0; }
      if (b !== T.l2) { T.l2 = b; el.lastChild.textContent = b; el.lastChild.style.display = b ? '' : 'none'; T.w = 0; }
    };
    T.set(l1, l2);
    tags.push(T);
    return T;
  }
  const T = {
    idx: tag('chỉ mục', `${vb.length} văn bản`, { minor: true }),
    guard: tag('bộ lọc lạc đề', 'chế độ minh hoạ'),
    hub: tag('hợp nhất', 'đang đối chiếu', { minor: true }),
  };
  const docTags = docs.map((d, i) => ({ i, t: tag(ngan(d.nhan, 28), 'căn cứ', { ma: d.ma }) }));

  // dải dưới: độ khớp và ô đã quét (trang trí)
  const bars = [], cells = [];
  if (barsEl) for (let i = 0; i < 14; i++) { const b = document.createElement('i'); barsEl.appendChild(b); bars.push(b); }
  if (matEl) for (let i = 0; i < 40; i++) { const c = document.createElement('i'); matEl.appendChild(c); cells.push(c); }
  const BARS_F = [0.41, 0.92, 0.22, 0.64, 0.88, 0.15, 0.36, 0.81, 0.28, 0.55, 0.19, 0.47, 0.12, 0.31];
  const HOT_CELLS = [5, 17, 29];

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) { W = 0; H = 0; return; }
    const mob = w < 520 || h < 260;
    if (w === W && h === H && mob === P.mobile) return;
    W = w; H = h; cx = w / 2; cy = h / 2; P.mobile = mob;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    const r = rng(11);
    fs = mob ? 9 : 10.5;
    const few = h < 170;
    nL = Math.min(L.length, mob ? (few ? 6 : 8) : 14);
    nR = Math.min(R.length, mob ? (few ? 6 : 8) : 10);
    labL = L.slice(0, nL).map((s) => ngan(s, mob ? 12 : 22));
    labR = R.slice(0, nR).map((s) => ngan(s, mob ? 12 : 22));
    ctx.font = fs + 'px ' + MONO;
    let wl = 0, wr = 0;
    labL.forEach((s) => { wl = Math.max(wl, ctx.measureText(s).width); });
    labR.forEach((s) => { wr = Math.max(wr, ctx.measureText(s).width); });
    x0 = 12 + wl + 12; x1 = w - 12 - wr - 12;
    if (x1 - x0 < 40) { const mid = (x0 + x1) / 2; x0 = mid - 20; x1 = mid + 20; }
    yL = []; yR = [];
    for (let i = 0; i < nL; i++) yL.push(10 + (i + 0.5) * (h - 20) / nL);
    for (let j = 0; j < nR; j++) yR.push(10 + (j + 0.5) * (h - 20) / nR);
    const m = Math.max(2, Math.round((mob ? 3 : 6) * Q));
    const mk = (n, side) => {
      const a = [];
      for (let i = 0; i < n; i++) for (let s = 0; s < m; s++) a.push({ i, side, dy: (r() - 0.5) * 3, ph: r() * 6.28, f: 0.35 + r() * 0.8, amp: (mob ? 4 : 8) + r() * (mob ? 10 : 26), c: new Float32Array(8) });
      return a;
    };
    SL = mk(nL, 0); SR = mk(nR, 1);
    parts = [];
    const np = Math.round((mob ? 60 : 170) * Q);
    for (let p = 0; p < np; p++) parts.push({ side: r() < 0.55 ? 0 : 1, s: Math.floor(r() * 1e6), u: r(), v: 0.12 + r() * 0.3 });
    tags.forEach((t) => { t.w = 0; });
    dirty = true;
    kick();
  }

  const nongTrai = (i) => i < docs.length && hotDocs.has(docs[i].ma);
  const nong = (s) => P.heat > 0.02 && (s.side === 0 ? nongTrai(s.i) : HOT_R.includes(s.i) && hotDocs.size > 0);

  function curve(s, tt) {
    const wob = Math.sin(tt * s.f * 2 + s.ph) * s.amp * (0.35 + 0.65 * P.k), c = s.c;
    if (s.side === 0) { const y = yL[s.i] + s.dy; c[0] = x0; c[1] = y; c[2] = x0 + (cx - x0) * 0.42; c[3] = y + wob * 0.25; c[4] = cx - (cx - x0) * 0.2; c[5] = cy + (y - cy) * 0.1 + wob; c[6] = cx; c[7] = cy + (y - cy) * 0.012; }
    else { const y = yR[s.i] + s.dy; c[0] = cx; c[1] = cy + (y - cy) * 0.012; c[2] = cx + (x1 - cx) * 0.2; c[3] = cy + (y - cy) * 0.1 + wob; c[4] = x1 - (x1 - cx) * 0.42; c[5] = y + wob * 0.25; c[6] = x1; c[7] = y; }
  }

  function draw(dt) {
    const tt = P.ph, k = P.k, heat = P.heat, st = P.state, w = W, h = H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h);
    // trục giữa
    ctx.strokeStyle = rgba(TEAL, 0.1); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx + 0.5, 6); ctx.lineTo(cx + 0.5, h - 6); ctx.stroke();
    ctx.fillStyle = rgba(TEAL, 0.16);
    for (let y = 12; y < h - 6; y += 12) ctx.fillRect(cx - 2, y, 5, 1);
    // sợi
    for (const s of SL) curve(s, tt);
    for (const s of SR) curve(s, tt);
    const stroke = (arr, f) => { ctx.beginPath(); for (const s of arr) { if (!f(s)) continue; const c = s.c; ctx.moveTo(c[0], c[1]); ctx.bezierCurveTo(c[2], c[3], c[4], c[5], c[6], c[7]); } ctx.stroke(); };
    const khong = (s) => !nong(s);
    ctx.globalCompositeOperation = 'lighter';
    const aN = (0.06 + 0.16 * k) * (1 - 0.55 * heat);
    const rightMul = st === 'search' || st === 'answer' ? 1 : 0.55;
    ctx.lineWidth = 0.7;
    ctx.strokeStyle = rgba(TEAL, aN); stroke(SL, khong);
    ctx.strokeStyle = rgba(TEAL, aN * rightMul); stroke(SR, khong);
    if (heat > 0.02) {
      const hc = mixC(TEAL, FIRE, heat);
      ctx.lineWidth = 3; ctx.strokeStyle = rgba(hc, 0.05 * heat); stroke(SL, nong); stroke(SR, nong);
      ctx.lineWidth = 0.8; ctx.strokeStyle = rgba(hc, 0.1 + 0.3 * heat); stroke(SL, nong); stroke(SR, nong);
    }
    // hạt
    const hotP = [];
    ctx.fillStyle = rgba(ICE, 0.3 + 0.45 * k);
    for (const p of parts) {
      p.u += p.v * dt * P.spd;
      if (p.u > 1) { p.u -= 1; p.side = Math.random() < 0.55 ? 0 : 1; p.s = Math.floor(Math.random() * 1e6); }
      const arr = p.side ? SR : SL;
      if (!arr.length) continue;
      const s = arr[p.s % arr.length], c = s.c;
      const px = bez(c[0], c[2], c[4], c[6], p.u), py = bez(c[1], c[3], c[5], c[7], p.u);
      if (nong(s)) { hotP.push(px, py); continue; }
      ctx.fillRect(px - 0.8, py - 0.8, 1.6, 1.6);
    }
    if (hotP.length) { ctx.fillStyle = rgba(mixC(WARM, FIRE, 0.5), 0.5 + 0.45 * heat); for (let i = 0; i < hotP.length; i += 2) ctx.fillRect(hotP[i] - 1, hotP[i + 1] - 1, 2, 2); }
    // tâm sáng
    const R0 = 16 + 50 * k + 14 * heat, R2 = R0 * 2.2;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R2);
    g.addColorStop(0, rgba(mixC(ICE, WARM, heat), 0.7 * (0.25 + 0.75 * k) + 0.2 * heat));
    g.addColorStop(0.18, rgba(mixC(TEAL, FIRE, heat), 0.3 * (0.3 + 0.7 * k)));
    g.addColorStop(1, rgba(TEAL, 0));
    ctx.fillStyle = g; ctx.fillRect(cx - R2, cy - R2, R2 * 2, R2 * 2);
    ctx.fillStyle = rgba(ICE, 0.1 + 0.22 * k); ctx.fillRect(cx - R0 * 2.6, cy - 0.5, R0 * 5.2, 1);
    // chữ hai bên
    ctx.globalCompositeOperation = 'source-over';
    ctx.font = fs + 'px ' + MONO; ctx.textBaseline = 'middle';
    const scan = st === 'search' && nL ? Math.floor(P.st * 7) % nL : -1;
    ctx.textAlign = 'left';
    for (let i = 0; i < nL; i++) {
      let col = TXT, a = 0.36 + 0.3 * k;
      if (i === scan) { col = ICE; a = 0.95; }
      if (nongTrai(i) && heat > 0.02) { col = mixC(TXT, FIRE2, heat); a = Math.max(a, 0.5 + 0.45 * heat); }
      ctx.fillStyle = rgba(col, a); ctx.fillText(labL[i], 12, yL[i]);
      ctx.fillRect(x0 - 7, yL[i] - 1, 3, 2);
    }
    ctx.textAlign = 'right';
    for (let i = 0; i < nR; i++) {
      const rev = st === 'search' ? sm(0.3 + i * 0.12, 0.55 + i * 0.12, P.st) : st === 'answer' ? 1 : 0;
      let col2 = TXT, a2 = 0.22 + 0.55 * rev;
      if (HOT_R.includes(i) && hotDocs.size && heat > 0.02) { col2 = mixC(TXT, FIRE2, heat); a2 = Math.max(a2, 0.5 + 0.48 * heat); }
      else if (st === 'answer') a2 = 0.4;
      ctx.fillStyle = rgba(col2, a2); ctx.fillText(labR[i], w - 12, yR[i]);
      ctx.fillRect(x1 + 4, yR[i] - 1, 3, 2);
    }
    // nhãn
    T.idx.on = st === 'idle' || (st === 'search' && P.st < 1.4); T.idx.ax = cx; T.idx.ay = cy - 4; T.idx.ox = -40; T.idx.oy = -118;
    T.hub.on = st === 'search' && P.st > 0.8; T.hub.ax = cx; T.hub.ay = cy; T.hub.ox = 28; T.hub.oy = 40;
    T.guard.on = nL > GUARD; T.guard.ax = x0 - 5; T.guard.ay = yL[Math.min(GUARD, nL - 1)] || cy; T.guard.ox = 22; T.guard.oy = 12;
    T.guard.set('bộ lọc lạc đề', st === 'search' ? 'đang kiểm' : 'chế độ minh hoạ');
    for (const { i, t } of docTags) {
      t.on = i < nL && st === 'answer' && hotDocs.has(docs[i].ma);
      t.ax = x0 - 2; t.ay = yL[Math.min(i, nL - 1)] || cy; t.ox = 18; t.oy = -26;
      t.hot = heat > 0.4;
    }
    drawTags(dt);
  }

  function drawTags(dt) {
    const nowT = performance.now(), snap = dt === 0;
    for (const t of tags) {
      const on = (t.on || t.pingUntil > nowT) && !(t.minor && P.mobile);
      if (on !== t.shown) { t.shown = on; t.el.classList.toggle('on', on); }
      if (t.hot !== t.hotShown) { t.hotShown = t.hot; t.el.classList.toggle('hot', t.hot); }
      t.a = snap ? (on ? 1 : 0) : t.a + ((on ? 1 : 0) - t.a) * Math.min(1, dt * 6);
      if (t.a < 0.02) continue;
      if (!t.w) { t.w = t.el.offsetWidth; t.h = t.el.offsetHeight; if (!t.w) continue; }
      const x = Math.round(clamp(t.ax + t.ox, 4, W - t.w - 4)), y = Math.round(clamp(t.ay + t.oy, 4, H - t.h - 4));
      if (x !== t.x || y !== t.y) { t.x = x; t.y = y; t.el.style.transform = `translate(${x}px,${y}px)`; }
      if (!t.line) continue;
      const px = clamp(t.ax, x, x + t.w), py = clamp(t.ay, y, y + t.h);
      if (Math.abs(px - t.ax) + Math.abs(py - t.ay) < 5) continue;
      const c = t.hot ? FIRE : TEAL;
      ctx.strokeStyle = rgba(c, 0.55 * t.a); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(t.ax, t.ay); ctx.lineTo(px, py); ctx.stroke();
      ctx.fillStyle = rgba(t.hot ? FIRE : ICE, 0.9 * t.a); ctx.fillRect(t.ax - 1.5, t.ay - 1.5, 3, 3);
    }
  }

  function targets() {
    if (P.state === 'search') return [1, P.st > 1.5 && hotDocs.size ? 1 : 0, 1.6];
    if (P.state === 'answer') return [0.24, hotDocs.size ? 1 : 0, 0.25];
    return [0.38, 0, 0.35];
  }
  // Rảnh thì đứng yên: chỉ chạy khi đang tìm, đang chuyển trạng thái hoặc vừa chiếu sáng
  const needsAnim = () => P.state === 'search' || P.st < 1.8 || performance.now() < pingUntil;

  function frame(dt, snap) {
    if (!W || !H) return;
    P.st += dt;
    const tg = targets(), e = snap ? 1 : Math.min(1, dt * 2.2);
    P.k += (tg[0] - P.k) * e;
    P.heat += (tg[1] - P.heat) * (snap ? 1 : Math.min(1, dt * 3));
    P.spd += (tg[2] - P.spd) * e;
    P.ph += dt * P.spd;
    draw(dt);
  }
  function renderStatic() {
    if (!W || !H) return;
    if (P.st < 3) P.st = P.state === 'search' ? 2.2 : 3;
    frame(0, true);
    frame(0, true);
  }
  function loop(ts) {
    const t = ts / 1000;
    if (!last) last = t - FRAME;
    let dt = t - last;
    if (dt < FRAME - 0.004) { requestAnimationFrame(loop); return; }
    last = t; dt = Math.min(0.05, dt);
    if (dt > 0.045) slow++; else if (slow > 0) slow -= 0.5;
    if (slow > 60 && Q > 0.5) { Q = 0.5; slow = 0; W = 0; resize(); }
    let any = false;
    if (visible) {
      const anim = needsAnim();
      if (anim || dirty) { frame(anim ? dt : 0, !anim); dirty = false; }
      any = needsAnim();
      if (!any && anim) frame(0, true);
    }
    if (any && !document.hidden && !RM.matches) requestAnimationFrame(loop);
    else { running = false; last = 0; }
  }
  function kick() {
    if (RM.matches) { if (visible) renderStatic(); return; }
    if (!running && !document.hidden) { running = true; requestAnimationFrame(loop); }
  }

  function setStrip(mode) {
    if (stripT) { clearInterval(stripT); stripT = 0; }
    const r = rng(9);
    if (mode === 'search') {
      const tick = () => {
        const p = clamp(P.st / 2.2, 0, 1);
        bars.forEach((b, i) => {
          const v = lerp(0.1 + Math.random() * 0.5, BARS_F[i], p) + (Math.random() - 0.5) * 0.12 * (1 - p);
          b.style.height = (clamp(v, 0.03, 1) * 100).toFixed(1) + '%';
          b.classList.toggle('hot', BARS_F[i] > 0.8 && P.heat > 0.5);
        });
        cells.forEach((c, i) => {
          const hot = HOT_CELLS.includes(i) && P.heat > 0.5;
          c.classList.toggle('hot', hot);
          c.classList.toggle('on', !hot && Math.random() < 0.15 + p * 0.5);
          c.classList.remove('dim');
        });
      };
      tick();
      if (!RM.matches) stripT = setInterval(() => { if (!document.hidden) tick(); }, 140);
      return;
    }
    const tl = mode === 'answer' && hotDocs.size > 0;
    bars.forEach((b, i) => {
      const v = tl ? BARS_F[i] : 0.05 + r() * 0.13;
      b.style.height = (v * 100).toFixed(1) + '%';
      b.classList.toggle('hot', tl && BARS_F[i] > 0.8);
    });
    cells.forEach((c, i) => {
      const hot = tl && HOT_CELLS.includes(i), rv = r();
      c.classList.toggle('hot', hot);
      c.classList.toggle('dim', !hot && ((tl && rv < 0.6) || (!tl && rv < 0.14)));
      c.classList.remove('on');
    });
  }

  function datTrangThai(s) {
    P.state = s; P.st = 0;
    setStrip(s);
    dirty = true;
    kick();
  }

  function ghi(chu, nongLen) {
    if (!logEl) return;
    const li = document.createElement('li');
    if (nongLen) li.className = 'hot';
    const ts = document.createElement('span');
    ts.className = 'ts'; ts.textContent = gio();
    li.appendChild(ts);
    li.appendChild(document.createTextNode(String(chu)));
    logEl.appendChild(li);
    while (logEl.children.length > 7) logEl.removeChild(logEl.firstChild);
  }

  // theo dõi kích thước, tab ẩn, vùng nhìn
  if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);
  else window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { dirty = true; kick(); } });
  if (RM.addEventListener) RM.addEventListener('change', () => { setStrip(P.state); dirty = true; kick(); });
  if (window.IntersectionObserver) {
    new IntersectionObserver((ents) => { for (const en of ents) visible = en.isIntersecting; if (visible) { dirty = true; kick(); } }, { rootMargin: '80px' }).observe(stage);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { W = 0; resize(); });

  ghi(`chỉ mục ${vb.length} văn bản · sẵn sàng`);
  ghi('chế độ minh hoạ · AI chưa mở');
  setStrip('idle');
  resize();

  return {
    bat() {
      hotDocs = new Set();
      datTrangThai('search');
    },
    tat(dsMa) {
      hotDocs = new Set((dsMa || []).filter((m) => daCo.has(m)));
      datTrangThai(hotDocs.size || (dsMa && dsMa.length) ? 'answer' : 'idle');
    },
    chieuSang(maVanBan) {
      const until = performance.now() + 1800;
      pingUntil = until;
      for (const { t } of docTags) {
        if (t.ma !== maVanBan) continue;
        t.pingUntil = until;
        t.el.classList.add('ping');
        setTimeout(() => t.el.classList.remove('ping'), 1800);
      }
      if (!hotDocs.has(maVanBan) && daCo.has(maVanBan)) { hotDocs.add(maVanBan); setStrip(P.state); }
      dirty = true;
      kick();
      if (RM.matches) setTimeout(renderStatic, 1850);
    },
    ghi,
  };
}
