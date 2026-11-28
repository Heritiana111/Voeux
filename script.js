(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const stage = $('stage'), bg = $('bg'), fw = $('fw');
  let bctx = bg.getContext('2d');
  const fctx = fw.getContext('2d');
  // The tree has its own layer so the whole tree can fade away at midnight.
  const treeLayer = document.createElement('canvas'), tctx = treeLayer.getContext('2d');
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- helpers ---------- */
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOutBack = t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const rgb = h => { h = h.replace('#', ''); return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)); };
  const mixc = (a, b, t) => {
    const A = rgb(a), B = rgb(b);
    return 'rgb(' + A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(',') + ')';
  };
  const cs = getComputedStyle(document.documentElement);
  const tok = (n, fb) => (cs.getPropertyValue(n).trim() || fb);
  const COL = {
    night: tok('--night', '#070b1e'), dusk: tok('--dusk', '#16234d'), horizon: tok('--horizon', '#2f4d8c'),
    nyTop: tok('--ny-top', '#04030c'), nyMid: tok('--ny-mid', '#1a1040'), nyLow: tok('--ny-low', '#42226e'),
    gold: tok('--gold', '#f4c95d'), berry: tok('--berry', '#ef5a62'), ice: tok('--ice', '#9cc8ff'),
    snow: tok('--snow', '#f3f6ff'), pine: tok('--pine', '#1f7157')
  };
  const PAL = {
    farN: '#1b2c60', farY: '#150f38',
    midN: ['#8ea5da', '#5b73b0'], midY: ['#4c4b8c', '#2f2c63'],
    nearN: ['#e3ecff', '#a6b9e6'], nearY: ['#8183bf', '#55558f'],
    pine: [COL.pine, '#15503f', '#0d3329'],
    trunk: '#4a3324', edge: '#eaf2ff', dim: '#0a0f26'
  };

  /* ---------- date details ---------- */
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const nextOf = (m, d) => { let t = new Date(today.getFullYear(), m, d); if (t < today) t = new Date(today.getFullYear() + 1, m, d); return t; };
  const daysTo = t => Math.round((t - today) / 864e5);
  const dNoel = daysTo(nextOf(11, 25)), dNY = daysTo(nextOf(0, 1));
  const nyYear = (now.getMonth() === 0 && now.getDate() <= 15) ? now.getFullYear() : nextOf(0, 1).getFullYear();
  $('year').textContent = String(nyYear);

  /* ---------- languages: FR, MG, EN ---------- */
  const plural = (n, one, many) => n + ' ' + (n > 1 ? many : one);
  const I18N = {
    fr: {
      htmlLang: 'fr', eyNoel: '25 décembre', hNoel: 'Joyeux Noël',
      leadNoel: 'Paix, joie et douceur à vous et à tous ceux que vous aimez.',
      eyNy: 'Minuit, 1<sup>er</sup> janvier', hNy: 'Bonne année',
      leadNy: y => 'Santé, bonheur et belles surprises pour ' + y + '.',
      lbl: 'Minuit approche', bNoel: 'Noël', bNy: 'Nouvel An', bAuto: 'Enchaîner', grp: 'Choisir la scène',
      sndOn: 'Activer le son', sndOff: 'Couper le son', langGrp: 'Langue',
      dNoel: d => d === 0 ? "C'est Noël aujourd'hui" : 'Noël dans ' + plural(d, 'jour', 'jours'),
      dNy: d => d === 0 ? 'Bonne année !' : 'Nouvel An dans ' + plural(d, 'jour', 'jours')
    },
    mg: {
      htmlLang: 'mg', eyNoel: '25 Desambra', hNoel: 'Arahaba tratry ny Noely',
      leadNoel: 'Mirary fiadanana sy fifaliana ho anareo sy ny havanao rehetra.',
      eyNy: 'Misasakalina, 1 Janoary', hNy: 'Arahaba tratry ny taona vaovao',
      leadNy: y => "Mirary fahasalamana sy fahasambarana ho anao amin'ny taona " + y + '.',
      lbl: 'Misasakalina', bNoel: 'Noely', bNy: 'Taona vaovao', bAuto: 'Mifandimby', grp: 'Fidio ny sehatra',
      sndOn: 'Alefaso ny feo', sndOff: 'Ajanony ny feo', langGrp: 'Fiteny',
      dNoel: d => d === 0 ? 'Noely anio !' : 'Noely : ' + d + ' andro sisa',
      dNy: d => d === 0 ? 'Arahaba tratry ny taona vaovao !' : 'Taona vaovao : ' + d + ' andro sisa'
    },
    en: {
      htmlLang: 'en', eyNoel: 'December 25', hNoel: 'Merry Christmas',
      leadNoel: 'Peace, joy and warmth to you and everyone you love.',
      eyNy: 'Midnight, January 1', hNy: 'Happy New Year',
      leadNy: y => 'Health, happiness and good surprises in ' + y + '.',
      lbl: 'Midnight is near', bNoel: 'Christmas', bNy: 'New Year', bAuto: 'Play all', grp: 'Choose the scene',
      sndOn: 'Turn sound on', sndOff: 'Turn sound off', langGrp: 'Language',
      dNoel: d => d === 0 ? "It's Christmas today" : 'Christmas in ' + plural(d, 'day', 'days'),
      dNy: d => d === 0 ? 'Happy New Year!' : 'New Year in ' + plural(d, 'day', 'days')
    }
  };
  let lang = 'fr';
  try { const saved = localStorage.getItem('voeux-lang'); if (saved && I18N[saved]) lang = saved; } catch (e) { /* storage unavailable */ }
  const Tx = () => I18N[lang];
  function renderDays() {
    const L = Tx(), parts = [];
    if (dNoel === 0 || (dNoel > 0 && dNoel <= 90)) parts.push(L.dNoel(dNoel));
    if (dNY === 0 || (dNY > 0 && dNY <= 90)) parts.push(L.dNy(dNY));
    $('days').textContent = parts.join(' · ');
  }

  /* ---------- split headings into letters ---------- */
  function splitChars(el) {
    const txt = el.textContent;
    el.setAttribute('aria-label', txt);
    el.textContent = '';
    let i = 0;
    txt.split(' ').forEach(w => {
      const word = document.createElement('span');
      word.className = 'w';
      word.setAttribute('aria-hidden', 'true');
      for (const ch of w) {
        const s = document.createElement('span');
        s.className = 'ch';
        s.style.setProperty('--i', i++);
        s.textContent = ch;
        word.appendChild(s);
      }
      el.appendChild(word);
      el.appendChild(document.createTextNode(' '));
    });
  }
  splitChars($('h-noel'));
  splitChars($('h-ny'));

  const tNoel = $('t-noel'), tNy = $('t-ny'), countEl = $('count'), numEl = $('num');
  function showText(el) {
    clearTimeout(el._t);
    el.classList.remove('run', 'on');
    void el.offsetWidth;
    el.classList.add('run', 'on');
    el.setAttribute('aria-hidden', 'false');
  }
  function hideText(el) {
    el.classList.remove('on');
    el.setAttribute('aria-hidden', 'true');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove('run'), 1000);
  }
  function showCount(n) {
    numEl.textContent = n;
    numEl.classList.remove('pulse');
    void numEl.offsetWidth;
    numEl.classList.add('pulse');
    countEl.classList.add('on');
  }
  const hideCount = () => countEl.classList.remove('on');

  /* ---------- glow sprites ---------- */
  function sprite(hex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    const [r, g, b] = rgb(hex);
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.12, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.24, `rgba(${r},${g},${b},0.85)`);
    gr.addColorStop(0.55, `rgba(${r},${g},${b},0.25)`);
    gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    x.fillStyle = gr;
    x.fillRect(0, 0, 64, 64);
    return c;
  }
  const SPR = [COL.gold, COL.berry, COL.ice, '#fff1cf'].map(sprite);

  /* ---------- scene data ---------- */
  const stars = Array.from({ length: 180 }, () => ({
    x: Math.random(), y: Math.pow(Math.random(), 1.3) * 0.72, r: rnd(0.4, 1.5),
    ph: rnd(0, 6.28), sp: rnd(0.8, 2.6),
    c: Math.random() < 0.12 ? '#ffe7b0' : (Math.random() < 0.15 ? '#bcd6ff' : '#ffffff')
  }));

  // Tree geometry, in units of tree height, measured from the base point (cx, by).
  const TOP_F = [0, 0.22, 0.43, 0.63], BOT_F = [0.34, 0.56, 0.78, 1.0], HW_F = [0.10, 0.16, 0.22, 0.28];
  const lights = [];
  (function buildLights() {
    const apex = -0.93, Hb = 0.86;
    for (let i = 0; i < 4; i++) {
      const n = 3 + i, hw = HW_F[i], d = hw * 0.10;
      const bot = apex + Hb * BOT_F[i];
      for (let j = 0; j < n; j++) {
        const x = -hw + 2 * hw * (j + 0.5) / n;
        lights.push({ x, y: bot + d, c: (i + j) % 4 });
      }
      const yf = i === 0 ? TOP_F[0] + 0.55 * (BOT_F[0] - TOP_F[0]) : BOT_F[i - 1] + 0.5 * (BOT_F[i] - BOT_F[i - 1]);
      const half = hw * (yf - TOP_F[i]) / (BOT_F[i] - TOP_F[i]);
      const xs = i === 0 ? [0] : (i === 1 ? [-0.5, 0.5] : [-0.6, 0, 0.6]);
      xs.forEach((k, m) => lights.push({ x: k * half, y: apex + Hb * yf, c: (i + m + 1) % 4 }));
    }
    lights.forEach(L => {
      L.delay = 0.8 + (-L.y / 0.93) * 1.6 + Math.random() * 0.2;
      L.ph = rnd(0, 6.28);
      L.sp = rnd(1.4, 3.2);
    });
  })();

  /* ---------- layout ---------- */
  let W = 0, H = 0, dpr = 1, wide = false, treeH = 300, cx = 0, by = 0, flakes = [];
  const hillY = (x, base, amp, ph) => base + amp * Math.sin(x * 0.004 + ph) + amp * 0.55 * Math.sin(x * 0.0097 + ph * 1.7 + 1.3);
  const HILLS = { far: [0.73, 0.025, 0.6], mid: [0.80, 0.022, 2.2], near: [0.90, 0.02, 4.1] };

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    [bg, fw, treeLayer].forEach(c => { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    wide = W / H > 1.4;
    document.body.dataset.layout = wide ? 'wide' : 'tall';
    treeH = wide ? Math.min(H * 0.66, W * 0.4) : Math.min(H * 0.5, W * 0.95);
    cx = wide ? W * 0.74 : W * 0.5;
    const m = HILLS.mid;
    by = hillY(cx, H * m[0], H * m[1], m[2]) + treeH * 0.02;
    const n = Math.round(clamp(W * H / 7000, 60, 260) * (reduce ? 0.5 : 1));
    flakes = Array.from({ length: n }, (_, i) => {
      const z = Math.random();
      return { x: rnd(0, W), y: rnd(0, H), r: lerp(0.8, 3.2, z * z), z, ph: rnd(0, 6.28), rank: i / n, a: lerp(0.45, 0.95, z) };
    });
  }

  /* ---------- state ---------- */
  const state = { phase: 'noel', pt: 0, auto: false, n: 0 };
  let clock = 0, ny = 0, treeDim = 0, density = 1, lightClock = 0;
  let flashA = 0, flashX = 0, flashY = 0, flashHue = 40, nextLaunch = 0;
  const queue = [];

  /* ---------- drawing: background ---------- */
  function drawSky() {
    const g = bctx.createLinearGradient(0, 0, 0, H * 0.8);
    g.addColorStop(0, mixc(COL.night, COL.nyTop, ny));
    g.addColorStop(0.6, mixc(COL.dusk, COL.nyMid, ny));
    g.addColorStop(1, mixc(COL.horizon, COL.nyLow, ny));
    bctx.fillStyle = g;
    bctx.fillRect(0, 0, W, H);
  }
  function drawStars(t) {
    for (const s of stars) {
      const a = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * s.sp + s.ph));
      bctx.globalAlpha = a * (0.75 + 0.25 * ny);
      bctx.fillStyle = s.c;
      bctx.beginPath();
      bctx.arc(s.x * W, s.y * H, s.r, 0, 6.2832);
      bctx.fill();
    }
    bctx.globalAlpha = 1;
  }
  function drawMoon() {
    if (!wide) return;
    const mx = W * 0.9, my = H * 0.17, mr = Math.min(W, H) * 0.045, a = 1 - 0.55 * ny;
    const g = bctx.createRadialGradient(mx, my, mr * 0.8, mx, my, mr * 5);
    g.addColorStop(0, `rgba(255,240,200,${0.28 * a})`);
    g.addColorStop(1, 'rgba(255,240,200,0)');
    bctx.fillStyle = g;
    bctx.beginPath(); bctx.arc(mx, my, mr * 5, 0, 6.2832); bctx.fill();
    bctx.fillStyle = mixc('#fff4d6', COL.dusk, 0.5 * ny);
    bctx.beginPath(); bctx.arc(mx, my, mr, 0, 6.2832); bctx.fill();
    bctx.fillStyle = 'rgba(160,150,130,0.22)';
    [[-0.3, -0.2, 0.22], [0.25, 0.15, 0.3], [-0.05, 0.4, 0.15]].forEach(c => {
      bctx.beginPath(); bctx.arc(mx + c[0] * mr, my + c[1] * mr, c[2] * mr, 0, 6.2832); bctx.fill();
    });
  }
  function drawHill(key, c0, c1) {
    const [b, a, ph] = HILLS[key];
    const base = H * b, amp = H * a;
    bctx.beginPath();
    bctx.moveTo(0, H);
    for (let x = 0; x <= W + 8; x += 8) bctx.lineTo(x, hillY(x, base, amp, ph));
    bctx.lineTo(W + 8, H);
    bctx.closePath();
    const g = bctx.createLinearGradient(0, base - amp, 0, H);
    g.addColorStop(0, c0); g.addColorStop(1, c1);
    bctx.fillStyle = g;
    bctx.fill();
  }

  function starPath(x, y, R, r) {
    bctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const rad = k % 2 ? r : R, a = -Math.PI / 2 + k * Math.PI / 5;
      const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
      k ? bctx.lineTo(px, py) : bctx.moveTo(px, py);
    }
    bctx.closePath();
  }
  function gift(x, y, w, h, hex, rib, dimc) {
    bctx.fillStyle = mixc(hex, PAL.dim, dimc);
    bctx.fillRect(x, y - h, w, h);
    bctx.fillStyle = mixc(rib, PAL.dim, dimc);
    bctx.fillRect(x + w * 0.41, y - h, w * 0.18, h);
    bctx.fillRect(x, y - h * 0.58, w, h * 0.16);
    bctx.beginPath();
    bctx.ellipse(x + w * 0.34, y - h - h * 0.08, w * 0.17, h * 0.12, -0.4, 0, 6.2832);
    bctx.ellipse(x + w * 0.66, y - h - h * 0.08, w * 0.17, h * 0.12, 0.4, 0, 6.2832);
    bctx.fill();
  }

  function drawTree(t) {
    const h = treeH, k = treeDim * 0.6;
    const col = c => mixc(c, PAL.dim, k);
    bctx.fillStyle = col(PAL.trunk);
    bctx.fillRect(cx - 0.035 * h, by - 0.09 * h, 0.07 * h, 0.09 * h);
    const apex = by - 0.93 * h, Hb = 0.86 * h;
    for (let i = 3; i >= 0; i--) {
      const top = apex + Hb * TOP_F[i], bot = apex + Hb * BOT_F[i], hw = HW_F[i] * h;
      const n = 3 + i, d = hw * 0.10;
      const edge = () => {
        for (let j = n; j >= 1; j--) {
          const xa = cx - hw + 2 * hw * j / n, xb = cx - hw + 2 * hw * (j - 1) / n;
          bctx.quadraticCurveTo((xa + xb) / 2, bot + 2 * d, xb, bot);
        }
      };
      bctx.beginPath();
      bctx.moveTo(cx, top);
      bctx.lineTo(cx + hw, bot);
      edge();
      bctx.closePath();
      const g = bctx.createLinearGradient(cx - hw, 0, cx + hw, 0);
      g.addColorStop(0, col(PAL.pine[0])); g.addColorStop(0.5, col(PAL.pine[1])); g.addColorStop(1, col(PAL.pine[2]));
      bctx.fillStyle = g;
      bctx.fill();
      bctx.beginPath();
      bctx.moveTo(cx + hw, bot);
      edge();
      bctx.strokeStyle = mixc(PAL.edge, PAL.dim, k * 0.8);
      bctx.lineWidth = Math.max(2, h * 0.012);
      bctx.lineCap = 'round';
      bctx.stroke();
    }
    // gifts
    const gy = by + 0.03 * h;
    gift(cx - 0.31 * h, gy, 0.13 * h, 0.095 * h, COL.berry, COL.gold, k);
    gift(cx + 0.17 * h, gy, 0.10 * h, 0.125 * h, '#3f6fd1', COL.snow, k);
    gift(cx - 0.12 * h, gy + 0.012 * h, 0.08 * h, 0.07 * h, COL.gold, COL.berry, k);

    // lights
    bctx.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      const on = clamp((lightClock - L.delay) / 0.5, 0, 1);
      if (on <= 0) continue;
      const tw = 0.65 + 0.35 * Math.sin(t * L.sp + L.ph);
      const s = h * 0.075 * (0.7 + 0.3 * on);
      bctx.globalAlpha = on * tw * (1 - 0.55 * treeDim);
      bctx.drawImage(SPR[L.c], cx + L.x * h - s / 2, by + L.y * h - s / 2, s, s);
    }
    // top star
    const sc = clamp((lightClock - 2.4) / 0.7, 0, 1);
    if (sc > 0) {
      const sp = easeOutBack(sc), sx = cx, sy = by - 0.945 * h;
      const gl = h * 0.34 * (0.92 + 0.08 * Math.sin(t * 2.2)) * sp;
      bctx.globalAlpha = 0.85 * (1 - 0.5 * treeDim);
      bctx.drawImage(SPR[0], sx - gl / 2, sy - gl / 2, gl, gl);
    }
    bctx.globalAlpha = 1;
    bctx.globalCompositeOperation = 'source-over';
    if (sc > 0) {
      const sp = easeOutBack(sc);
      starPath(cx, by - 0.945 * h, h * 0.05 * sp, h * 0.022 * sp);
      bctx.fillStyle = mixc('#ffe08a', PAL.dim, k * 0.5);
      bctx.fill();
    }
  }

  function drawSnow(dt, t) {
    const wind = 12 * Math.sin(t * 0.2);
    const slow = reduce ? 0.5 : 1;
    bctx.fillStyle = COL.snow;
    for (const f of flakes) {
      f.y += lerp(18, 70, f.z) * slow * dt;
      f.x += (Math.sin(t * 0.7 + f.ph) * 10 * (0.4 + f.z) + wind * (0.4 + f.z)) * slow * dt;
      if (f.y > H + 6) { f.y = -6; f.x = rnd(0, W); }
      if (f.x > W + 6) f.x = -6; else if (f.x < -6) f.x = W + 6;
      if (f.rank > density) continue;
      bctx.globalAlpha = f.a;
      bctx.beginPath();
      bctx.arc(f.x, f.y, f.r, 0, 6.2832);
      bctx.fill();
    }
    bctx.globalAlpha = 1;
  }

  function drawFlash(dt) {
    if (flashA > 0.004) {
      bctx.globalCompositeOperation = 'lighter';
      const g = bctx.createRadialGradient(flashX, flashY, 0, flashX, flashY, Math.max(W, H) * 0.75);
      g.addColorStop(0, `hsla(${flashHue},100%,60%,${flashA * 0.55})`);
      g.addColorStop(1, `hsla(${flashHue},100%,60%,0)`);
      bctx.fillStyle = g;
      bctx.fillRect(0, 0, W, H);
      bctx.globalCompositeOperation = 'source-over';
    }
    flashA *= Math.exp(-dt * 5);
  }

  /* ---------- fireworks ---------- */
  const groups = [];
  const trail = { ps: [], cols: ['#ffd98a'], grav: 40, drag: 0.96, size: 1.3, keep: true };
  groups.push(trail);
  const rockets = [];
  const HUES = [355, 42, 205, 140, 285, 320, 18];
  const pickHue = () => HUES[Math.floor(Math.random() * HUES.length)];
  function pickType() {
    const r = Math.random();
    return r < 0.38 ? 'peony' : r < 0.55 ? 'ring' : r < 0.70 ? 'willow' : r < 0.80 ? 'heart' : 'double';
  }
  function launch(xFrac) {
    const x = (xFrac != null ? xFrac : rnd(0.1, 0.9)) * W;
    const sy = H * 0.8, ty = H * rnd(0.14, 0.42), g = 360;
    rockets.push({ x, y: sy, vx: rnd(-30, 30), vy: -Math.sqrt(2 * g * (sy - ty)), g, ty, hue: pickHue(), type: pickType() });
  }
  function explode(x, y, type, hue) {
    const S = Math.min(W, H) * 0.34 * rnd(0.8, 1.15);
    const grp = { ps: [], cols: [`hsl(${hue},100%,66%)`, `hsl(${(hue + 45) % 360},100%,72%)`], grav: 110, drag: 0.985, size: 1.7 };
    const add = (vx, vy, life, c) => grp.ps.push({ x, y, vx, vy, life, age: 0, c: c || 0 });
    if (type === 'peony') {
      for (let i = 0; i < 110; i++) { const a = rnd(0, 6.2832), sp = S * rnd(0.7, 1); add(Math.cos(a) * sp, Math.sin(a) * sp, rnd(1.4, 2.1)); }
    } else if (type === 'ring') {
      const tilt = rnd(-0.6, 0.6), ct = Math.cos(tilt), st = Math.sin(tilt);
      for (let i = 0; i < 64; i++) {
        const a = i / 64 * 6.2832, vx = Math.cos(a) * S * 0.95, vy = Math.sin(a) * S * 0.45;
        add(vx * ct - vy * st, vx * st + vy * ct, 1.7);
      }
    } else if (type === 'willow') {
      grp.cols = ['hsl(44,100%,68%)', 'hsl(36,100%,62%)']; grp.grav = 190; grp.drag = 0.975; grp.size = 1.8;
      for (let i = 0; i < 80; i++) { const a = rnd(0, 6.2832), sp = S * rnd(0.35, 0.85); add(Math.cos(a) * sp, Math.sin(a) * sp, rnd(2.4, 3.4), i % 2); }
    } else if (type === 'heart') {
      grp.cols = ['hsl(350,100%,68%)', 'hsl(330,100%,76%)']; grp.grav = 40;
      for (let i = 0; i < 90; i++) {
        const t = i / 90 * 6.2832;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        add(hx * S / 17 * 0.95 + rnd(-6, 6), hy * S / 17 * 0.95 + rnd(-6, 6), 1.9, i % 3 === 0 ? 1 : 0);
      }
    } else {
      for (let i = 0; i < 130; i++) { const a = rnd(0, 6.2832), inner = i % 2, sp = S * (inner ? rnd(0.3, 0.5) : rnd(0.75, 1)); add(Math.cos(a) * sp, Math.sin(a) * sp, rnd(1.4, 2.1), inner); }
    }
    groups.push(grp);
    flashA = Math.min(0.5, flashA + 0.22); flashX = x; flashY = y; flashHue = hue;
    boom(clamp(S / 280, 0.5, 1));
  }
  function stepFireworks(dt) {
    // fade previous frame so moving points leave short trails
    fctx.globalCompositeOperation = 'destination-out';
    fctx.globalAlpha = 1 - Math.pow(0.84, dt * 60);
    fctx.fillStyle = '#000';
    fctx.fillRect(0, 0, W, H);
    fctx.globalAlpha = 1;
    fctx.globalCompositeOperation = 'lighter';

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.vy += r.g * dt; r.x += r.vx * dt; r.y += r.vy * dt;
      trail.ps.push({ x: r.x + rnd(-1, 1), y: r.y, vx: rnd(-14, 14), vy: rnd(10, 40), life: 0.45, age: 0, c: 0 });
      fctx.fillStyle = '#fff4d6';
      fctx.beginPath(); fctx.arc(r.x, r.y, 2.2, 0, 6.2832); fctx.fill();
      if (r.vy > -30 || r.y <= r.ty) { rockets.splice(i, 1); explode(r.x, r.y, r.type, r.hue); }
    }
    for (let gi = groups.length - 1; gi >= 0; gi--) {
      const g = groups[gi];
      const k = Math.pow(g.drag, dt * 60);
      let last = -1;
      for (let i = g.ps.length - 1; i >= 0; i--) {
        const p = g.ps[i];
        p.age += dt;
        if (p.age >= p.life) { g.ps[i] = g.ps[g.ps.length - 1]; g.ps.pop(); continue; }
        p.vx *= k; p.vy = p.vy * k + g.grav * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        const u = p.age / p.life;
        let a = Math.pow(1 - u, 1.4);
        if (u > 0.6 && Math.random() < 0.35) a *= 0.35;
        if (p.c !== last) { fctx.fillStyle = g.cols[p.c]; last = p.c; }
        fctx.globalAlpha = a;
        fctx.beginPath();
        fctx.arc(p.x, p.y, g.size * (1 - 0.5 * u), 0, 6.2832);
        fctx.fill();
      }
      if (!g.ps.length && !g.keep) groups.splice(gi, 1);
    }
    fctx.globalAlpha = 1;
    fctx.globalCompositeOperation = 'source-over';
  }

  /* ---------- sound (all synthesized, off until the viewer asks) ---------- */
  let ac = null, master = null, noiseBuf = null, soundOn = false;
  const CHORDS = [
    [261.63, 329.63, 392.0, 523.25],   // C
    [220.0, 261.63, 329.63, 440.0],    // Am
    [174.61, 261.63, 349.23, 440.0],   // F
    [196.0, 246.94, 293.66, 392.0]     // G
  ];
  const PATTERN = [0, 1, 2, 3, 2, 1, 2, 1];
  const EIGHTH = 0.3;
  let step = 0, nextNote = 0;

  function ensureAudio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0;
      master.connect(ac.destination);
      const len = Math.floor(ac.sampleRate * 1.4);
      noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === 'suspended') ac.resume();
    return true;
  }
  function bell(freq, when, dur, vol) {
    const mk = (f, v, type) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.linearRampToValueAtTime(v, when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g); g.connect(master);
      o.start(when); o.stop(when + dur + 0.05);
    };
    mk(freq, vol, 'sine');
    mk(freq * 3, vol * 0.18, 'sine');
  }
  function musicTick() {
    if (!soundOn || !ac || state.phase !== 'noel') return;
    while (nextNote < ac.currentTime + 0.35) {
      if (nextNote < ac.currentTime) nextNote = ac.currentTime + 0.05;
      const ch = CHORDS[Math.floor(step / 8) % 4], i = step % 8;
      bell(ch[PATTERN[i]] * 2, nextNote, 1.6, 0.09);
      if (i === 0) bell(ch[0], nextNote, 2.4, 0.08);
      if (Math.random() < 0.16) bell(ch[3] * 4, nextNote + EIGHTH / 2, 1.1, 0.025);
      step++;
      nextNote += EIGHTH;
    }
  }
  function noise(when, dur, type, freq, vol, f2) {
    const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noiseBuf; f.type = type;
    f.frequency.setValueAtTime(freq, when);
    if (f2) f.frequency.exponentialRampToValueAtTime(f2, when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(when, Math.random() * 0.4, dur + 0.05);
  }
  function boom(size) {
    if (!soundOn || !ac) return;
    const t = ac.currentTime;
    noise(t, 0.8, 'lowpass', 900, 0.35 * size, 120);
    for (let k = 0; k < 6; k++) noise(t + 0.15 + k * 0.07 + Math.random() * 0.05, 0.04, 'highpass', 3000, 0.05 * size);
  }
  function tickSound() {
    if (soundOn && ac) bell(1046.5, ac.currentTime, 0.6, 0.12);
  }
  function chime() {
    if (!soundOn || !ac) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => bell(f, ac.currentTime + i * 0.07, 2.6, 0.1));
  }

  /* ---------- scene flow ---------- */
  function enterNoel() {
    queue.length = 0;
    state.phase = 'noel'; state.pt = 0; state.n = 0;
    lightClock = 0;
    hideText(tNy); hideCount();
    showText(tNoel);
    step = 0; nextNote = ac ? ac.currentTime + 0.2 : 0;
  }
  function enterCount() {
    state.phase = 'count'; state.pt = 0; state.n = 0;
    hideText(tNoel);
  }
  function enterNY() {
    queue.length = 0;
    state.phase = 'ny'; state.pt = 0;
    hideText(tNoel); hideCount();
    showText(tNy);
    chime();
    const m = reduce ? 2 : 5;
    for (let k = 0; k < m; k++) queue.push({ at: clock + k * 0.22, fn: () => launch(0.2 + 0.15 * k) });
    nextLaunch = 2.2;
  }
  function stepState(dt) {
    state.pt += dt;
    lightClock += dt;
    if (state.phase === 'noel') {
      if (state.auto && state.pt > 11.5) enterCount();
    } else if (state.phase === 'count') {
      const n = 3 - Math.floor(state.pt / 1.05);
      if (n !== state.n && n >= 1) { state.n = n; showCount(n); tickSound(); }
      if (state.pt >= 3.15) enterNY();
    } else if (state.phase === 'ny') {
      nextLaunch -= dt;
      if (nextLaunch <= 0) {
        launch();
        const boost = state.pt < 5 ? 2 : 1;
        nextLaunch = rnd(0.45, 1.25) / boost * (reduce ? 2.5 : 1);
      }
      if (state.auto && state.pt > 26) enterNoel();
    }
    for (let i = queue.length - 1; i >= 0; i--) {
      if (queue[i].at <= clock) { const q = queue.splice(i, 1)[0]; q.fn(); }
    }
    const inNY = state.phase !== 'noel' ? 1 : 0;
    ny += (inNY - ny) * (1 - Math.exp(-dt * 0.9));
    treeDim += (inNY - treeDim) * (1 - Math.exp(-dt * 1.5));
    const dTarget = (inNY ? 0.35 : 1) * 1;
    density += (dTarget - density) * (1 - Math.exp(-dt * 0.8));
  }

  /* ---------- main loop ---------- */
  let last = 0;
  function frame(ts) {
    requestAnimationFrame(frame);
    if (!W || !H) { layout(); return; }
    const dt = Math.min(0.05, ((ts - last) / 1000) || 0.016);
    last = ts; clock += dt;
    stepState(dt);
    musicTick();

    drawSky();
    drawStars(clock);
    drawMoon();
    drawHill('far', mixc(PAL.farN, PAL.farY, ny), mixc(PAL.farN, PAL.farY, ny));
    drawHill('mid', mixc(PAL.midN[0], PAL.midY[0], ny), mixc(PAL.midN[1], PAL.midY[1], ny));
    if (treeDim < 0.985) {
      const main = bctx;
      bctx = tctx;
      tctx.clearRect(0, 0, W, H);
      drawTree(clock);
      bctx = main;
      bctx.globalAlpha = 1 - treeDim;
      bctx.drawImage(treeLayer, 0, 0, W, H);
      bctx.globalAlpha = 1;
    }
    drawHill('near', mixc(PAL.nearN[0], PAL.nearY[0], ny), mixc(PAL.nearN[1], PAL.nearY[1], ny));
    drawSnow(dt, clock);
    drawFlash(dt);
    stepFireworks(dt);
  }

  /* ---------- controls ---------- */
  const bNoel = $('b-noel'), bNy = $('b-ny'), bAuto = $('b-auto'), snd = $('snd');
  function setActive(which) {
    bNoel.setAttribute('aria-pressed', String(which === 'noel'));
    bNy.setAttribute('aria-pressed', String(which === 'ny'));
    bAuto.setAttribute('aria-pressed', String(which === 'auto'));
  }
  bNoel.addEventListener('click', () => { state.auto = false; setActive('noel'); enterNoel(); });
  bNy.addEventListener('click', () => { state.auto = false; setActive('ny'); enterNY(); });
  bAuto.addEventListener('click', () => { state.auto = true; setActive('auto'); enterNoel(); });
  snd.addEventListener('click', () => {
    if (!soundOn) {
      if (!ensureAudio()) return;
      soundOn = true;
      master.gain.setTargetAtTime(0.6, ac.currentTime, 0.05);
      nextNote = ac.currentTime + 0.2; step = 0;
    } else {
      soundOn = false;
      if (ac) master.gain.setTargetAtTime(0, ac.currentTime, 0.05);
    }
    snd.setAttribute('aria-pressed', String(soundOn));
    snd.textContent = soundOn ? Tx().sndOff : Tx().sndOn;
  });

  function applyLang(replay) {
    const L = Tx();
    document.documentElement.lang = L.htmlLang;
    document.body.dataset.lang = lang;
    $('ey-noel').textContent = L.eyNoel;
    $('ey-ny').innerHTML = L.eyNy;
    const hn = $('h-noel'), hy = $('h-ny');
    hn.textContent = L.hNoel; splitChars(hn);
    hy.textContent = L.hNy; splitChars(hy);
    $('lead-noel').textContent = L.leadNoel;
    $('lead-ny').textContent = L.leadNy(nyYear);
    $('lbl').textContent = L.lbl;
    bNoel.textContent = L.bNoel; bNy.textContent = L.bNy; bAuto.textContent = L.bAuto;
    snd.textContent = soundOn ? L.sndOff : L.sndOn;
    document.querySelector('.bar').setAttribute('aria-label', L.grp);
    document.querySelector('.lang').setAttribute('aria-label', L.langGrp);
    document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    renderDays();
    if (replay) {
      if (state.phase === 'noel') showText(tNoel);
      else if (state.phase === 'ny') showText(tNy);
    }
  }
  document.querySelectorAll('.lang button').forEach(b => b.addEventListener('click', () => {
    lang = b.dataset.lang;
    try { localStorage.setItem('voeux-lang', lang); } catch (e) { /* storage unavailable */ }
    applyLang(true);
  }));

  if ('ResizeObserver' in window) new ResizeObserver(layout).observe(stage);
  window.addEventListener('resize', layout);
  layout();
  state.auto = !reduce;
  applyLang(false);
  setActive(state.auto ? 'auto' : 'noel');
  enterNoel();
  requestAnimationFrame(frame);
})();
