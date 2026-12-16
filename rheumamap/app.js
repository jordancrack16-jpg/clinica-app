/* RheumaMap: 40 topics + rheumatology calculators. RM_EDITION = 'pro' | 'lite'; text: RM_S; data: RM_T; language: RM_LANG */
(function () {
  'use strict';
  const PRO = window.RM_EDITION === 'pro', S = window.RM_S, D = window.RM_T, L = S.l;
  const byId = {}; D.forEach(e => byId[e.id] = e);
  const $ = s => document.querySelector(s), PX = 'rm_' + (window.RM_LANG || 'en') + '_';
  const LS = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(PX + k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(PX + k, JSON.stringify(v)); } catch (e) {} } };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ');
  const num = v => (v === '' || v == null) ? NaN : parseFloat(String(v).replace(',', '.'));
  const fmt = (n, d = 1) => isFinite(n) ? (Math.round(n * 10 ** d) / 10 ** d).toLocaleString(S.loc) : '—';
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1800); };
  const ul = a => '<ul>' + (a || []).map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';
  if (LS.get('dark', false)) document.documentElement.classList.add('dark');
  window.lmDark = () => LS.set('dark', document.documentElement.classList.toggle('dark'));
  window.lmGo = h => { location.hash = h; };

  D.forEach(e => { e._k = norm([e.titolo, e.sottotitolo, e.cap, (e.sinonimi || []).join(' '), e.definizione].join(' ')); e._t = norm(e.titolo); });
  const search = q => {
    q = norm(q).trim(); if (!q) return D; const w = q.split(/\s+/);
    return D.map(e => [(e._t.startsWith(q) ? 60 : 0) + (e._t.includes(q) ? 30 : 0) + (w.every(x => e._k.includes(x)) ? 20 : 0), e]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  };
  const caps = [...new Set(D.map(e => e.cap))];
  const favs = () => LS.get('fav', []);
  window.rmFav = n => { let f = favs(); f = f.includes(n) ? f.filter(x => x !== n) : [n, ...f]; LS.set('fav', f); toast(f.includes(n) ? S.favOn : S.favOff); route(); };
  window.rmNote = (n, v) => { const o = LS.get('note', {}); o[n] = v; LS.set('note', o); };
  window.rmCap = i => { LS.set('cap', i); route(); };

  const item = e => `<div class="item" onclick="lmGo('#/t/${e.id}')"><div class="n">${e.id}</div><div class="t"><b>${esc(e.titolo)}</b><span>${esc(e.sottotitolo || e.cap)}</span></div>${favs().includes(e.id) ? '<div class="star">⭐</div>' : ''}</div>`;
  const cItem = k => `<div class="item" onclick="lmGo('#/calc/${k}')"><div class="n" style="font-size:18px">🧮</div><div class="t"><b>${esc(S.c[k][0])}</b><span>${esc(S.c[k][1])}</span></div></div>`;
  function vHome() {
    $('#searchbox').classList.remove('hide');
    const q = $('#q').value, cap = caps[LS.get('cap', -1)];
    let A = search(q); if (!q && cap) A = A.filter(e => e.cap === cap);
    const fq = norm(q).trim(), C = fq ? CALC.filter(k => norm(S.c[k].join(' ') + ' ' + k).includes(fq)) : [], fv = favs().map(n => byId[n]).filter(Boolean);
    return (q ? '' : `<div class="chips"><button class="chip ${cap ? '' : 'on'}" onclick="rmCap(-1)">${S.all}</button>${caps.map((c, i) => `<button class="chip ${cap === c ? 'on' : ''}" onclick="rmCap(${i})">${esc(c)}</button>`).join('')}</div>`)
      + (!q && !cap && fv.length ? `<div class="sec">⭐ ${S.fav}</div><div class="list">${fv.map(item).join('')}</div><div class="sec">${S.topics}</div>` : '')
      + (C.length ? `<div class="sec">🧮 ${S.calcs}</div><div class="list">${C.map(cItem).join('')}</div><div class="sec">${S.topics}</div>` : '')
      + (A.length ? `<div class="list">${A.map(item).join('')}</div>` : `<div class="empty">${S.none} “${esc(q)}”.</div>`);
  }
  function vTopic(id) {
    const e = byId[id]; if (!e) return vHome();
    $('#searchbox').classList.add('hide');
    const note = LS.get('note', {})[id] || '';
    return `<div class="det"><button class="back" onclick="lmGo('#/')">${S.back}</button>
<div class="card"><div class="badge">${esc(e.cap)} · ${S.topic} ${e.id}</div><h1>${esc(e.titolo)}</h1><p style="color:var(--ink2);margin:6px 0 0">${esc(e.sottotitolo || '')}</p>${e.img ? `<img src="../rheumamap/img/${e.img}" alt="" loading="lazy" style="width:100%;border-radius:14px;margin-top:12px">` : ''}
<div style="margin-top:12px"><button class="btn alt" onclick="rmFav(${id})">${favs().includes(id) ? S.favIn : S.favAdd}</button></div></div>
<div class="card"><div class="light l-red"><i></i>${S.red}</div>${ul(e.rosso)}<div class="light l-yel"><i></i>${S.yel}</div>${ul(e.giallo)}</div>
<div class="card"><h3>${S.def}</h3><p>${esc(e.definizione)}</p><h3>${S.clin}</h3>${ul(e.quadro)}</div>
<div class="card"><h3>${S.man}</h3>${ul(e.condotta)}<h3>${S.tests}</h3>${ul(e.prescrizione)}<p class="fine">${S.doseNote}</p></div>
<div class="box b-imp"><b>💎 ${S.pearl}</b>${esc(e.perla)}</div><div class="box" style="background:var(--grnbg)"><b>💬 ${S.tell}</b>${esc(e.genitori)}</div>
${PRO ? `<div class="card"><h3>📝 ${S.notes}</h3><textarea class="note" placeholder="${esc(S.notesPh)}" oninput="rmNote(${id},this.value)">${esc(note)}</textarea></div>` : ''}</div>`;
  }

  // ---------- calculators (pure functions exposed for tests)
  const M = {
    hcq: w => { const day = Math.min(w * 5, 400); return { day, tabs: Math.floor(day * 7 / 200) }; },
    crcl: (age, w, cr, male) => (140 - age) * w * (male ? 1.23 : 1.04) / cr,
    das: (t, s, v, g, crp) => 0.56 * Math.sqrt(t) + 0.28 * Math.sqrt(s) + 0.014 * g + (crp ? 0.36 * Math.log(v + 1) + 0.96 : 0.70 * Math.log(v)),
    dasC: x => x < 2.6 ? 0 : x <= 3.2 ? 1 : x <= 5.1 ? 2 : 3,
    cdaiC: x => x <= 2.8 ? 0 : x <= 10 ? 1 : x <= 22 ? 2 : 3,
    basdai: q => (q[0] + q[1] + q[2] + q[3] + (q[4] + q[5]) / 2) / 5,
    st: [5, 4, 0.75, 20, 6]
  };
  window.RM_M = M;
  const CALC = PRO ? ['hcq', 'mtx', 'pred', 'crcl', 'urate', 'das', 'cdai', 'basdai', 'ra', 'sle', 'gout', 'gca'] : ['hcq', 'mtx', 'pred', 'crcl', 'urate'];
  const val = (k, i, d = '') => (LS.get('c_' + k, {}))[i] ?? d;
  window.rmSet = (k, i, v) => { const o = LS.get('c_' + k, {}); o[i] = v; LS.set('c_' + k, o); $('#out').innerHTML = out(k); };
  const inp = (k, i, lab, ph = '') => `<div class="f"><label>${esc(lab)}</label><input type="number" inputmode="decimal" step="any" min="0" value="${esc(val(k, i))}" placeholder="${ph}" oninput="rmSet('${k}',${i},this.value)"></div>`;
  const sel = (k, i, lab, ops) => `<div class="f"><label>${esc(lab)}</label><select onchange="rmSet('${k}',${i},this.value)">${ops.map((o, j) => `<option value="${j}" ${+val(k, i, 0) === j ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`;
  const res = (b, t = '', s = '') => `<div class="res"><b>${b}</b>${t}${s ? `<br><small>${s}</small>` : ''}</div>`;
  const lev = (i, t) => `<div class="light ${['l-grn', 'l-grn', 'l-yel', 'l-red'][i]}"><i></i>${esc(t)}</div>`;
  const ok = (a, lo, hi) => a.every((x, j) => isFinite(x) && x >= lo[j] && x <= hi[j]);
  const FORM = {
    hcq: k => inp(k, 0, L.wt, '70'), mtx: k => inp(k, 0, L.dose, '15'),
    pred: k => sel(k, 0, L.from, L.st) + inp(k, 1, L.mg, '20'),
    crcl: k => inp(k, 0, L.age, '65') + inp(k, 1, L.wt, '70') + inp(k, 2, L.cr, S.crMg ? '1.0' : '90') + sel(k, 3, L.sex, [L.f, L.m]),
    urate: k => inp(k, 0, L.uv, S.crMg ? '8' : '480') + sel(k, 1, L.un, S.crMg ? ['mg/dL', 'µmol/L'] : ['µmol/L', 'mg/dL']),
    das: k => inp(k, 0, L.tjc, '6') + inp(k, 1, L.sjc, '4') + sel(k, 2, L.lab, ['CRP', 'ESR']) + inp(k, 3, L.val, '12') + inp(k, 4, L.gh, '50'),
    cdai: k => inp(k, 0, L.tjc, '6') + inp(k, 1, L.sjc, '4') + inp(k, 2, L.pt, '5') + inp(k, 3, L.ph, '4'),
    basdai: k => L.q.map((x, i) => inp(k, i, x)).join('')
  };
  const NOTE = { hcq: L.hcqN, mtx: L.mtxN, pred: L.predN, crcl: L.crN };
  ['ra', 'sle', 'gout', 'gca'].forEach(k => {
    const C = S.cr[k];
    FORM[k] = () => (C.e ? `<label class="chk"><input type="checkbox" ${val(k, 'e') ? 'checked' : ''} onchange="rmSet('${k}','e',this.checked)"><span><b>${esc(C.e)}</b></span></label>` : '')
      + (C.g ? C.g.map((g, i) => sel(k, i, g[0], g[1].map(o => `${o[0]} (${o[1]})`))).join('')
        : C.c.map((o, i) => `<label class="chk"><input type="checkbox" ${val(k, i) ? 'checked' : ''} onchange="rmSet('${k}',${i},this.checked)"><span>${esc(o[0])}</span><em>+${o[1]}</em></label>`).join(''));
    NOTE[k] = (C.n ? C.n + ' ' : '') + L.critN;
  });
  function out(k) {
    const v = i => num(val(k, i));
    if (k === 'hcq') { const w = v(0); if (!ok([w], [25], [250])) return ''; const r = M.hcq(w); return res(fmt(r.day, 0) + ' mg', L.day, `${r.tabs} ${L.wk}`); }
    if (k === 'mtx') { const d = v(0); if (!ok([d], [2.5], [1000])) return ''; return d > 25 ? `<div class="box b-imp" style="margin-top:12px">${esc(L.mtxHi)}</div>` : res(fmt(d / 2.5, 1), L.tabs); }
    if (k === 'pred') { const i = +val(k, 0, 0), d = v(1); if (!ok([d], [0.1], [5000])) return ''; const p = d / M.st[i]; return `<div class="res">${L.st.map((n, j) => j === i ? '' : `<div style="display:flex;justify-content:space-between;padding:5px 0"><span>${esc(n)}</span><strong>${fmt(p * M.st[j], 2)} mg</strong></div>`).join('')}</div>`; }
    if (k === 'crcl') { const a = [v(0), v(1), v(2) * (S.crMg ? 88.4 : 1)]; if (!ok(a, [18, 25, 20], [110, 250, 2000])) return ''; return res(`${fmt(M.crcl(a[0], a[1], a[2], +val(k, 3, 0) === 1), 0)} ${L.ml}`); }
    if (k === 'urate') { const x = v(0), mg = (+val(k, 1, 0) === 1) !== !!S.crMg; if (!ok([x], [mg ? 1 : 50], [mg ? 25 : 1500])) return ''; const u = mg ? x * 59.48 : x; return res(mg ? `${fmt(u, 0)} µmol/L` : `${fmt(u / 59.48, 1)} mg/dL`) + (u < 300 ? lev(0, L.uOk2) : u < 360 ? lev(0, L.uOk) : lev(2, L.uNo)); }
    if (k === 'das') { const esr = +val(k, 2, 0) === 1, a = [v(0), v(1), v(3), v(4)]; if (!ok(a, [0, 0, esr ? 1 : 0, 0], [28, 28, 500, 100])) return ''; const x = M.das(a[0], a[1], a[2], a[3], !esr), c = M.dasC(x); return res(fmt(x, 2), 'DAS28-' + (esr ? 'ESR' : 'CRP')) + lev(c, L.act[c]); }
    if (k === 'cdai') { const a = [v(0), v(1), v(2), v(3)]; if (!ok(a, [0, 0, 0, 0], [28, 28, 10, 10])) return ''; const x = a.reduce((p, q) => p + q), c = M.cdaiC(x); return res(fmt(x, 1), 'CDAI (0–76)') + lev(c, L.act[c]); }
    if (k === 'basdai') { const a = [0, 1, 2, 3, 4, 5].map(v); if (!ok(a, [0, 0, 0, 0, 0, 0], [10, 10, 10, 10, 10, 10])) return ''; const x = M.basdai(a); return res(fmt(x, 1), 'BASDAI (0–10)') + lev(x >= 4 ? 3 : 0, x >= 4 ? L.basHi : L.basLo); }
    const C = S.cr[k]; if (C.e && !val(k, 'e')) return `<div class="box b-imp" style="margin-top:12px">${esc(L.entry)}</div>`;
    const t = C.g ? C.g.reduce((p, g, i) => p + g[1][+val(k, i, 0)][1], 0) : C.c.reduce((p, o, i) => p + (val(k, i) ? o[1] : 0), 0);
    return res(`${t} ${S.points}`, `${L.thr}: ≥ ${C.t}`) + `<div class="light ${t >= C.t ? 'l-red' : 'l-grn'}"><i></i>${esc(t >= C.t ? L.yes : L.no)}</div>`;
  }
  window.RM_out = out;
  function vCalcs() { $('#searchbox').classList.add('hide'); return `<div class="card"><h1 style="font-size:24px">🧮 ${S.calcT}</h1><p style="color:var(--ink2);margin:6px 0 0">${S.calcIntro}</p></div><div class="list">${CALC.map(cItem).join('')}</div><p class="fine">${S.calcFine}</p>`; }
  function vCalc(k) {
    if (!CALC.includes(k)) return vCalcs(); $('#searchbox').classList.add('hide');
    return `<button class="back" onclick="lmGo('#/calc')">${S.back}</button><div class="card"><h1 style="font-size:24px">${esc(S.c[k][0])}</h1><p style="color:var(--ink2);margin:4px 0 0">${esc(S.c[k][1])}</p>${FORM[k](k)}<div id="out">${out(k)}</div>${NOTE[k] ? `<div class="box b-imp" style="margin-top:12px"><b>⚠️ ${S.caution}</b>${esc(NOTE[k])}</div>` : ''}</div><p class="fine">${S.calcFine}</p>`;
  }

  function vGuard() {
    $('#searchbox').classList.add('hide');
    return `<div class="card"><h1 style="font-size:24px">🚨 ${S.guard}</h1><p style="color:var(--ink2)">${S.guardP}</p></div>` + caps.map(c => `<div class="sec">${esc(c)}</div>` + D.filter(e => e.cap === c).map(e => `<div class="card" onclick="lmGo('#/t/${e.id}')" style="cursor:pointer"><b>${esc(e.titolo)}</b><div class="light l-red" style="margin-top:8px"><i></i>${S.refer}</div>${ul(e.rosso)}</div>`).join('')).join('');
  }
  const CARDS = []; D.forEach(e => (e.flashcard || []).forEach((c, i) => CARDS.push({ k: e.id + '-' + i, t: e.titolo, d: c.d, r: c.r })));
  let cur = null;
  function vFlash() {
    $('#searchbox').classList.add('hide');
    const s = LS.get('fc', {}), now = Date.now(), due = CARDS.filter(c => !s[c.k] || s[c.k].due <= now), pool = due.length ? due : CARDS;
    cur = pool[Math.floor(Math.random() * pool.length)]; const known = Object.values(s).filter(x => x.box >= 3).length;
    return `<div class="card"><h1 style="font-size:24px">🃏 ${S.flash}</h1><p style="color:var(--ink2)">${CARDS.length} ${S.flashP} · ${known} ${S.flashK}</p></div>
<div class="fc" id="fc" onclick="this.classList.toggle('flip')"><div class="in"><div class="fa"><small>${esc(cur.t)}</small>${esc(cur.d)}<small style="margin-top:14px">${S.flip}</small></div><div class="fb"><small>${S.ans}</small>${esc(cur.r)}</div></div></div>
<div class="two"><button class="btn alt" onclick="rmAns(0)">❌ ${S.again}</button><button class="btn" onclick="rmAns(1)">✅ ${S.know}</button></div>`;
  }
  window.rmAns = good => { const s = LS.get('fc', {}), c = s[cur.k] || { box: 0 }; c.box = good ? Math.min(c.box + 1, 5) : 0; c.due = Date.now() + (good ? [1, 1, 3, 7, 14, 30][c.box] * 864e5 : 6e4); s[cur.k] = c; LS.set('fc', s); route(); };
  function vMore() {
    $('#searchbox').classList.add('hide'); const w = `../rheumamap/wall_${window.RM_LANG || 'en'}/${PRO ? 'pro' : 'lite'}-`;
    return `<div class="card"><h1 style="font-size:24px">📲 ${S.wall}</h1><p style="color:var(--ink2)">${S.wallP}</p><div class="grid">${[1, 2, 3, 4, 5, 6].map(i => `<a class="tile" href="${w}${i}.png" target="_blank"><img src="${w}${i}.png" alt="" loading="lazy" style="width:100%;border-radius:12px"></a>`).join('')}</div></div>
${PRO ? `<div class="card"><h3>🗂️ ${S.cards}</h3><p>${S.cardsP}</p></div><div class="card"><h3>♻️ ${S.upd}</h3><p>${S.updP}</p></div>` : ''}
<div class="card"><h3>📱 ${S.inst}</h3><p>${S.instP}</p><p>${S.instO}</p></div><p class="fine">${S.disc}</p>`;
  }
  const T = S.tabs, TABS = PRO ? [['home', '🔍', T[0], '#/'], ['calc', '🧮', T[1], '#/calc'], ['guard', '🚨', T[2], '#/guard'], ['flash', '🃏', T[3], '#/flash'], ['more', '⋯', T[4], '#/more']] : [['home', '🔍', T[0], '#/'], ['calc', '🧮', T[1], '#/calc'], ['more', '📲', T[5], '#/more']];
  $('nav.tabs').innerHTML = TABS.map(([t, i, l, h]) => `<button data-t="${t}" onclick="lmGo('${h}')"><i>${i}</i>${l}</button>`).join('');
  function route() {
    const h = location.hash.replace(/^#\/?/, '').split('/'); let html, tab = 'home';
    if (h[0] === 't') html = vTopic(+h[1]);
    else if (h[0] === 'calc') { html = h[1] ? vCalc(h[1]) : vCalcs(); tab = 'calc'; }
    else if (h[0] === 'guard' && PRO) { html = vGuard(); tab = 'guard'; }
    else if (h[0] === 'flash' && PRO) { html = vFlash(); tab = 'flash'; }
    else if (h[0] === 'more') { html = vMore(); tab = 'more'; }
    else html = vHome();
    $('#view').innerHTML = html; document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  }
  let tmr; $('#q').addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { if (location.hash && location.hash !== '#/') location.hash = '#/'; else route(); }, 120); });
  window.addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
  route();
  if ('serviceWorker' in navigator) { navigator.serviceWorker.register('../sw.js').catch(() => {});
    navigator.serviceWorker.ready.then(() => caches.open('rm-shell-v1')).then(c => { const u = new Set([location.pathname, 'manifest.webmanifest']); document.querySelectorAll('script[src],link[rel=stylesheet]').forEach(x => u.add(x.src || x.href)); (window.RM_T || []).forEach(e => e.img && u.add('../rheumamap/img/' + e.img)); u.forEach(x => fetch(x, x.startsWith && x.startsWith('https://fonts') ? { mode: 'no-cors' } : {}).then(r => c.put(new URL(x, location.href).href, r)).catch(() => {})); }).catch(() => {}); }
})();
