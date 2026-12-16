/* Pediatrics AI Tutor (ko): chat + mock exams + question bank. window.TU = {api, code, ed, lang}; text: window.TU_S */
(function () {
  const TU = window.TU, S = window.TU_S, D = window.PM_TEMI, PX = 'tuped_' + TU.lang + '_';
  const byId = {}; D.forEach(e => byId[e.id] = e);
  const CAPS = [...new Set(D.map(e => e.cap))], Q = (window.TU_Q || []).filter(q => TU.ed === '12m' || q.ds);
  const $ = s => document.querySelector(s), V = () => $('#view');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#+ ?(.*)$/gm, '<b>$1</b>').replace(/\n/g, '<br>');
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(PX + k)) ?? d; } catch (e) { return d; } }, set = (k, v) => { try { localStorage.setItem(PX + k, JSON.stringify(v)); } catch (e) {} };
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC');
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2200); };
  const st = { mode: 'spiega', msgs: get('msgs', []), busy: false };

  function context(text) {
    const t = norm(text), hits = [];
    for (const e of D) {
      let s = 0; if (t.includes(norm(e.titolo).split(/[:：]/)[0])) s += 3;
      for (const sy of e.sinonimi || []) { const n = norm(sy); if (n.length >= (/[a-z]/.test(n) ? 4 : 2) && t.includes(n)) s += 2; }
      if (s) hits.push([s, e]);
    }
    return hits.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, e]) => `[${e.id}] ${e.titolo}: ${e.definizione} | ${(e.quadro || []).join('; ')} | ${(e.condotta || []).join('; ')} | ${(e.prescrizione || []).join('; ')} | RED FLAGS: ${(e.rosso || []).join('; ')} | ${e.perla || ''}`).join('\n');
  }
  async function send(text) {
    if (!text.trim() || st.busy) return;
    st.msgs.push({ role: 'user', content: text }); st.busy = true; renderChat();
    const ctx = context(st.msgs.slice(-4).map(m => m.content).join(' '));
    try {
      const r = await fetch(TU.api + '/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subj: 'ped', code: TU.code, mode: st.mode, lang: TU.lang, errors: get('err', []), context: ctx, today: new Date().toISOString(), messages: st.msgs.slice(-12) }) });
      const j = await r.json(); let rep = j.reply || j.error || S.fail;
      const errs = [...rep.matchAll(/MISTAKE:\s*(.+)/g)].map(m => m[1].trim());
      if (errs.length) { set('err', [...get('err', []), ...errs].slice(-40)); rep = rep.replace(/\n?\**MISTAKE:.*$/gm, ''); toast(S.saved); }
      st.msgs.push({ role: 'assistant', content: rep.trim() });
    } catch { st.msgs.push({ role: 'assistant', content: S.offline }); }
    st.busy = false; set('msgs', st.msgs.slice(-60)); renderChat();
  }
  function renderChat() {
    if ((location.hash || '#/') !== '#/') return; setTab('chat');
    const m = S.modes.find(x => x[0] === st.mode);
    V().innerHTML = `<div class="tu-modes">${S.modes.map(([k, i, l]) => `<button class="chip ${k === st.mode ? 'on' : ''}" onclick="tuMode('${k}')">${i} ${l}</button>`).join('')}</div>
    <div class="tu-bar"><span></span><button class="tu-link" onclick="tuClear()">🗑 ${S.clear}</button></div>
    <div class="tu-chat" id="chat">${st.msgs.length ? '' : `<div class="tu-hello"><div class="tu-av">🧸</div><b>${S.hi}</b><p>${S.hiP}</p><p class="tu-ex">${esc(m[3])}</p></div>`}
    ${st.msgs.map(x => `<div class="tu-msg ${x.role === 'user' ? 'me' : 'ai'}">${md(x.content)}</div>`).join('')}${st.busy ? '<div class="tu-msg ai tu-dots"><i></i><i></i><i></i></div>' : ''}</div>
    <form class="tu-in" onsubmit="event.preventDefault();tuSend()"><textarea id="tx" rows="1" placeholder="${S.ph}" onkeydown="if(event.key==='Enter'&&!event.shiftKey&&!event.isComposing){event.preventDefault();tuSend()}"></textarea><button ${st.busy ? 'disabled' : ''}>➤</button></form><p class="tu-fine">${S.fine}</p>`;
    scrollTo(0, document.body.scrollHeight);
  }
  window.tuMode = k => { st.mode = k; renderChat(); $('#tx').focus(); };
  window.tuClear = () => { st.msgs = []; set('msgs', []); renderChat(); };
  window.tuSend = () => { const t = $('#tx').value; if (st.busy) return; $('#tx').value = ''; send(t); };

  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const nameOf = q => (byId[q.esame] || {}).titolo || '';
  let quiz = null, timer = null;
  function startQuiz(qs, mins, title) { quiz = { qs, i: 0, ans: [], end: mins ? Date.now() + mins * 60000 : 0, title }; clearInterval(timer); if (mins) timer = setInterval(() => { const e = $('#tu-time'); if (!e || !quiz) return; const s = Math.max(0, (quiz.end - Date.now()) / 1000 | 0); e.textContent = `⏱ ${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if (!s) finish(); }, 1000); showQ(); }
  function showQ() {
    const q = quiz.qs[quiz.i], a = quiz.ans[quiz.i];
    V().innerHTML = `<button class="back" onclick="tuQuit()">${S.quit}</button><div class="tu-qh"><b>${esc(quiz.title)}</b><span>${quiz.i + 1}/${quiz.qs.length}</span>${quiz.end ? '<span id="tu-time"></span>' : ''}</div>
    <div class="tu-prog"><i style="width:${(quiz.i / quiz.qs.length) * 100}%"></i></div>
    <div class="card"><span class="badge">${esc(nameOf(q))}</span><span class="badge">${esc(S.lv[q.livello] || q.livello)}</span><p class="tu-qq">${esc(q.domanda)}</p>
    ${q.opzioni.map((o, k) => `<button class="tu-opt ${a !== undefined ? (k === q.corretta ? 'ok' : k === a ? 'ko' : '') : ''}" ${a !== undefined ? 'disabled' : ''} onclick="tuAns(${k})">${'ABCD'[k]}. ${esc(o)}</button>`).join('')}
    ${a !== undefined ? `<div class="tu-exp">${a === q.corretta ? '✅ ' + S.right : '❌ ' + S.wrong} ${esc(q.spiegazione)}</div>` : ''}</div>
    ${a !== undefined ? `<button class="btn" onclick="tuNext()">${quiz.i + 1 < quiz.qs.length ? S.next : S.see}</button>` : ''}`;
  }
  window.tuQuit = () => { quiz = null; clearInterval(timer); renderSim(); };
  window.tuAns = k => { quiz.ans[quiz.i] = k; if (quiz.end) return tuNext(); showQ(); };
  window.tuNext = () => { if (quiz.i + 1 < quiz.qs.length) { quiz.i++; showQ(); scrollTo(0, 0); } else finish(); };
  function finish() {
    clearInterval(timer); const ok = quiz.qs.filter((q, i) => quiz.ans[i] === q.corretta).length, n = quiz.qs.length, pc = Math.round(ok / n * 100), wrong = quiz.qs.filter((q, i) => quiz.ans[i] !== q.corretta), weak = {};
    wrong.forEach(q => { const k = nameOf(q); weak[k] = (weak[k] || 0) + 1; });
    set('err', [...get('err', []), ...Object.keys(weak)].slice(-40)); set('hist', [...get('hist', []), { d: new Date().toISOString().slice(0, 10), ok, n }].slice(-30));
    V().innerHTML = `<div class="card tu-res"><div class="tu-voto">${pc}<small>%</small></div><b>${ok} / ${n}</b><p>${pc >= 60 ? S.pass : S.more}</p></div>
    ${wrong.length ? `<div class="sec">${S.weak}</div><div class="card">${Object.entries(weak).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="tu-weak">${esc(k)} <span>${v}</span></div>`).join('')}</div>
    <div class="sec">${S.wrongs}</div>${wrong.map(q => `<div class="card"><p class="tu-qq">${esc(q.domanda)}</p><div class="tu-exp">✅ ${esc(q.opzioni[q.corretta])}<br>${esc(q.spiegazione)}</div></div>`).join('')}` : ''}
    <button class="btn" onclick="tuQuit()">${S.backSim}</button>`; quiz = null; scrollTo(0, 0);
  }
  const errs = () => [...new Set(get('err', []))];
  function renderSim() {
    setTab('sim'); const H = get('hist', []), wk = H[H.length - 1], E = errs();
    V().innerHTML = `<h2 class="tu-h">📝 ${S.sims}</h2>
    <div class="card"><b>${S.week}</b><p class="tu-p">${S.weekP}</p><button class="btn cta" onclick="tuSim()">${S.start}</button>${wk ? `<p class="tu-p">${S.last}: ${wk.d} · ${wk.ok}/${wk.n}</p>` : ''}</div>
    <div class="card"><b>${S.byCh}</b><p class="tu-p">${S.byChP}</p><div class="tu-caps">${CAPS.map((c, i) => `<button class="chip" onclick="tuCap(${i})">${esc(c)}</button>`).join('')}</div></div>
    <div class="card"><b>🧠 ${S.mist}</b><p class="tu-p">${E.length ? E.slice(-15).map(esc).join(' · ') : S.noMist}</p>${E.length ? `<button class="btn alt" onclick="tuErrQuiz()">${S.review}</button>` : ''}</div>
    <p class="tu-p" style="text-align:center">${S.bank}: ${Q.length}</p>`;
  }
  window.tuSim = () => startQuiz(shuffle(Q).slice(0, 30), 30, S.week);
  window.tuCap = c => startQuiz(shuffle(Q.filter(q => (byId[q.esame] || {}).cap === CAPS[c])).slice(0, 10), 0, CAPS[c]);
  window.tuErrQuiz = () => { const E = errs().map(norm), qs = Q.filter(q => { const n = norm(nameOf(q)); return E.some(e => n.includes(e) || e.includes(n)); }); startQuiz(shuffle(qs.length ? qs : Q).slice(0, 10), 0, S.mist); };
  function renderInfo() {
    setTab('info');
    V().innerHTML = `<h2 class="tu-h">ℹ️ ${S.infoT}</h2><div class="card"><b>${S.name} · ${TU.ed === '12m' ? S.m12 : S.m3}</b><p class="tu-p">${S.infoP}</p><p class="tu-p">${S.inst}</p></div><div class="card"><b>${S.bonusT}</b><p class="tu-p">${S.bonusP}</p></div>
    <p class="tu-fine">Digital Kallvex · Lima, Peru · emilly.support@gmail.com<br>${S.fine}</p>`;
  }
  function setTab(t) { document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); }
  window.tuGo = h => { if (location.hash === h) route(); else location.hash = h; };
  function route() { clearInterval(timer); quiz = null; const h = location.hash; if (h.startsWith('#/sim')) renderSim(); else if (h.startsWith('#/info')) renderInfo(); else renderChat(); }
  $('nav.tabs').innerHTML = [['chat', '💬', S.tabs[0], '#/'], ['sim', '📝', S.tabs[1], '#/sim'], ['info', 'ℹ️', S.tabs[2], '#/info']].map(([t, i, l, h]) => `<button data-t="${t}" onclick="tuGo('${h}')"><i>${i}</i>${l}</button>`).join('');
  window.addEventListener('hashchange', route); route();
  if (get('dark', false)) document.documentElement.classList.add('dark');
  window.lmDark = () => set('dark', document.documentElement.classList.toggle('dark'));
})();
