/* Tutor IA Clinica Digital · chat + simulazione + banca domande. Config: window.TU = {api, code, ed:'12m'|'3m'} */
(function () {
  const TU = window.TU, PED = TU.subj === 'ped';
  const D = PED ? (window.PM_TEMI || []).map(e => ({ num: e.id, nome: e.titolo, sigla: '', capitolo: e.cap, sinonimi: e.sinonimi, definizione: e.definizione,
    _ctx: `[Tema ${e.id}] ${e.titolo}: ${e.definizione} Quadro: ${(e.quadro || []).join('; ')}. Condotta: ${(e.condotta || []).join('; ')}. Allarme: ${(e.rosso || []).join('; ')}. Perla: ${e.perla || ''}` })) : (window.LM_DATA || []);
  const CAPS = PED ? [...new Set(D.map(e => e.capitolo))] : (window.LM_CAPS || []);
  const Q = (window.TU_Q || []).filter(q => TU.ed === '12m' || q.ds);
  const $ = s => document.querySelector(s), V = () => $('#view');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const md = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/^#+ ?(.*)$/gm, '<b>$1</b>').replace(/\n/g, '<br>');
  const LS = (k, v) => v === undefined ? JSON.parse(localStorage.getItem('tu_' + k) || 'null') : localStorage.setItem('tu_' + k, JSON.stringify(v));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.add('on'); setTimeout(() => e.classList.remove('on'), 2200); };
  const MODES = [['spiega', '💡', 'Spiegamelo facile', 'Es. "Non capisco la differenza tra citolisi e colestasi"'], ['interroga', '📝', 'Interrogami', 'Es. "Interrogami sugli elettroliti"'], ['caso', '🩺', 'Caso clinico', 'Es. "Dammi un caso di anemia"'], ['piano', '📅', 'Il mio piano', 'Es. "Ho l\'esame il 20 febbraio, studio 2 ore al giorno"']];
  if (PED) { MODES[0][3] = 'Es. "Non capisco quando la febbre nel lattante è urgente"'; MODES[1][3] = 'Es. "Interrogami sulla bronchiolite"'; MODES[2][3] = 'Es. "Dammi un caso di gastroenterite con disidratazione"'; MODES.push(['genitori', '👨‍👩‍👧', 'Parla con i genitori', 'Es. "Sei la mamma di un bimbo di 2 anni con la febbre a 39"']); }
  let st = { mode: 'spiega', lang: LS('lang') || 'it', msgs: LS('msgs') || [], busy: false };

  // contesto: schede delle mappe citate nel messaggio
  function context(text) {
    const t = ' ' + norm(text).replace(/[^a-z0-9]+/g, ' ') + ' ', raw = ' ' + text + ' ';
    const hits = [];
    for (const e of D) {
      let s = 0; const nm = norm(e.nome).split(/[(,]/)[0].trim();
      if (nm.length > 3 && t.includes(' ' + nm + ' ')) s += 3;
      for (const sg of String(e.sigla || '').split(/[ ,/]+/)) if (sg.length > 1 && new RegExp('(^|[^A-Za-z])' + sg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '([^A-Za-z]|$)').test(raw)) s += 2;
      for (const sy of e.sinonimi || []) if (norm(sy).length > 4 && t.includes(' ' + norm(sy) + ' ')) s += 2;
      if (s) hits.push([s, e]);
    }
    return hits.sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, e]) => e._ctx ||
      `[${e.num}] ${e.nome} (${e.sigla}): ${e.definizione || ''} Intervalli: ${(e.intervalli || []).map(i => i.gruppo + ' ' + i.valore).join('; ')}. Aumenta: ${(e.aumenta || []).join(', ')}. Diminuisce: ${(e.diminuisce || []).join(', ')}. Come si legge: ${e.come_si_legge || ''} Attenzione: ${e.attenzione || ''} Perla: ${e.perla || ''}`).join('\n');
  }

  async function send(text) {
    if (!text.trim() || st.busy) return;
    st.msgs.push({ role: 'user', content: text, mode: st.mode }); st.busy = true; renderChat();
    const ctx = context(text + ' ' + st.msgs.slice(-4).map(m => m.content).join(' '));
    try {
      const r = await fetch(TU.api + '/chat', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ subj: TU.subj || 'lab', code: TU.code, mode: st.mode, lang: st.lang, errors: LS('err') || [], context: ctx, today: new Date().toISOString(), messages: st.msgs.slice(-12).map(m => ({ role: m.role, content: m.content })) }) });
      const j = await r.json();
      let rep = j.reply || j.error || 'Errore, riprova.';
      const errs = [...rep.matchAll(/ERRORE:\s*(.+)/g)].map(m => m[1].trim());
      if (errs.length) { const E = LS('err') || []; LS('err', [...E, ...errs].slice(-40)); rep = rep.replace(/\n?ERRORE:.*$/gm, ''); toast('🧠 Argomento salvato in "I miei errori"'); }
      st.msgs.push({ role: 'assistant', content: rep.trim() });
    } catch { st.msgs.push({ role: 'assistant', content: 'Connessione assente: il tutor ha bisogno di internet. Riprova.' }); }
    st.busy = false; LS('msgs', st.msgs.slice(-60)); renderChat();
  }

  function renderChat() {
    setTab('chat');
    const m = MODES.find(x => x[0] === st.mode);
    V().innerHTML = `<div class="tu-modes">${MODES.map(([k, i, l]) => `<button class="chip ${k === st.mode ? 'on' : ''}" onclick="tuMode('${k}')">${i} ${l}</button>`).join('')}</div>
    <div class="tu-bar"><label class="tu-en"><input type="checkbox" ${st.lang === 'en' ? 'checked' : ''} onchange="tuLang(this.checked)"> 🇬🇧 Inglese medico</label><button class="tu-link" onclick="tuClear()">🗑 Nuova chat</button></div>
    <div class="tu-chat" id="chat">${st.msgs.length ? '' : `<div class="tu-hello"><div class="tu-av">CD</div><b>Ciao! Sono il tuo Tutor IA 👋</b><p>${PED ? 'Conosco i 40 temi del Manuale Clinico di Pediatria.' : 'Conosco le 150 mappe degli esami di laboratorio.'} Scegli una modalità e scrivimi come su WhatsApp.</p><p class="tu-ex">${esc(m[3])}</p></div>`}
    ${st.msgs.map(x => `<div class="tu-msg ${x.role === 'user' ? 'me' : 'ai'}">${md(x.content)}</div>`).join('')}${st.busy ? '<div class="tu-msg ai tu-dots"><i></i><i></i><i></i></div>' : ''}</div>
    <form class="tu-in" onsubmit="event.preventDefault();tuSend()"><textarea id="tx" rows="1" placeholder="Scrivi la tua domanda…" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();tuSend()}"></textarea><button ${st.busy ? 'disabled' : ''}>➤</button></form>
    <p class="tu-fine">Assistente educativo basato sull’IA: può sbagliare. Solo casi fittizi, mai dati di pazienti reali.</p>`;
    const c = $('#chat'); c.scrollTop = c.scrollHeight; window.scrollTo(0, document.body.scrollHeight);
  }
  window.tuMode = k => { st.mode = k; renderChat(); $('#tx').focus(); };
  window.tuLang = on => { st.lang = on ? 'en' : 'it'; LS('lang', st.lang); };
  window.tuClear = () => { st.msgs = []; LS('msgs', []); renderChat(); };
  window.tuSend = () => { const t = $('#tx').value; $('#tx').value = ''; send(t); };

  // --- simulazione / banca
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const capOf = q => (D.find(e => e.num === q.esame) || {}).capitolo;
  const nameOf = q => (D.find(e => e.num === q.esame) || {}).nome || '';
  let quiz = null, timer = null;
  function startQuiz(qs, mins, title) { quiz = { qs, i: 0, ans: [], end: mins ? Date.now() + mins * 60000 : 0, title }; clearInterval(timer); if (mins) timer = setInterval(() => { const e = $('#tu-time'); if (!e) return; const s = Math.max(0, (quiz.end - Date.now()) / 1000 | 0); e.textContent = `⏱ ${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; if (!s) finish(); }, 1000); showQ(); }
  function showQ() {
    const q = quiz.qs[quiz.i], a = quiz.ans[quiz.i];
    V().innerHTML = `<button class="back" onclick="tuGo('#/sim')">← Esci</button><div class="tu-qh"><b>${esc(quiz.title)}</b><span>${quiz.i + 1}/${quiz.qs.length}</span>${quiz.end ? '<span id="tu-time"></span>' : ''}</div>
    <div class="tu-prog"><i style="width:${(quiz.i / quiz.qs.length) * 100}%"></i></div>
    <div class="card"><span class="badge">${esc(nameOf(q))}</span><span class="badge">${esc(q.livello)}</span><p class="tu-qq">${esc(q.domanda)}</p>
    ${q.opzioni.map((o, k) => `<button class="tu-opt ${a !== undefined ? (k === q.corretta ? 'ok' : k === a ? 'ko' : '') : ''}" ${a !== undefined ? 'disabled' : ''} onclick="tuAns(${k})">${'ABCD'[k]}. ${esc(o)}</button>`).join('')}
    ${a !== undefined && !quiz.end ? `<div class="tu-exp">${a === q.corretta ? '✅ Giusto!' : '❌ Sbagliato.'} ${esc(q.spiegazione)}</div>` : ''}</div>
    ${a !== undefined ? `<button class="btn" onclick="tuNext()">${quiz.i + 1 < quiz.qs.length ? 'Avanti →' : 'Vedi il risultato'}</button>` : ''}`;
  }
  window.tuAns = k => { quiz.ans[quiz.i] = k; if (quiz.end) return tuNext(); showQ(); };
  window.tuNext = () => { if (quiz.i + 1 < quiz.qs.length) { quiz.i++; showQ(); } else finish(); };
  function finish() {
    clearInterval(timer);
    const ok = quiz.qs.filter((q, i) => quiz.ans[i] === q.corretta).length, n = quiz.qs.length, voto = Math.round(ok / n * 30);
    const wrong = quiz.qs.filter((q, i) => quiz.ans[i] !== q.corretta);
    const weak = {}; wrong.forEach(q => { const k = nameOf(q); weak[k] = (weak[k] || 0) + 1; });
    const E = LS('err') || []; LS('err', [...E, ...Object.keys(weak)].slice(-40));
    const H = LS('hist') || []; H.push({ d: new Date().toISOString().slice(0, 10), t: quiz.title, ok, n }); LS('hist', H.slice(-30));
    V().innerHTML = `<div class="card tu-res"><div class="tu-voto">${voto}<small>/30</small></div><b>${ok} risposte giuste su ${n}</b><p>${voto >= 18 ? 'Promosso! 🎉' : 'Ancora un po’ di ripasso 💪'}</p></div>
    ${wrong.length ? `<div class="sec">Argomenti da rinforzare</div><div class="card">${Object.entries(weak).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="tu-weak">${esc(k)} <span>${v} errori</span></div>`).join('')}</div>
    <div class="sec">Le risposte sbagliate</div>${wrong.map(q => `<div class="card"><p class="tu-qq">${esc(q.domanda)}</p><div class="tu-exp">✅ ${esc(q.opzioni[q.corretta])}<br>${esc(q.spiegazione)}</div></div>`).join('')}` : ''}
    <button class="btn" onclick="tuGo('#/sim')">Torna alle simulazioni</button>`;
    quiz = null;
  }
  function renderSim() {
    setTab('sim');
    const H = LS('hist') || [], wk = H.length ? H[H.length - 1] : null;
    V().innerHTML = `<h2 class="tu-h">📝 Simulazioni</h2>
    <div class="card"><b>Simulazione settimanale</b><p class="tu-p">30 domande miste, 30 minuti, con voto in trentesimi e gli argomenti da rinforzare.</p><button class="btn cta" onclick="tuSim()">Inizia la simulazione</button>${wk ? `<p class="tu-p">Ultima: ${wk.d} · ${wk.ok}/${wk.n}</p>` : ''}</div>
    <div class="card"><b>Allenamento per capitolo</b><p class="tu-p">10 domande con correzione e spiegazione subito.</p><div class="tu-caps">${CAPS.map((c, i) => `<button class="chip" onclick="tuCap(${i + 1})">${esc(c)}</button>`).join('')}</div></div>
    <div class="card"><b>🧠 I miei errori</b><p class="tu-p">${(LS('err') || []).length ? [...new Set(LS('err'))].slice(-15).map(esc).join(' · ') : 'Ancora nessun errore salvato.'}</p>${(LS('err') || []).length ? '<button class="btn alt" onclick="tuErrQuiz()">Ripassa i miei errori</button>' : ''}</div>
    <p class="tu-p" style="text-align:center">Banca: ${Q.length} domande</p>`;
  }
  window.tuSim = () => startQuiz(shuffle(Q).slice(0, 30), 30, 'Simulazione settimanale');
  window.tuCap = c => { const qs = Q.filter(q => capOf(q) == c || capOf(q) === CAPS[c - 1]); startQuiz(shuffle(qs.length ? qs : Q).slice(0, 10), 0, CAPS[c - 1]); };
  window.tuErrQuiz = () => { const E = new Set((LS('err') || []).map(norm)); const qs = Q.filter(q => [...E].some(e => norm(nameOf(q)).includes(e) || e.includes(norm(nameOf(q))))); startQuiz(shuffle(qs.length ? qs : Q).slice(0, 10), 0, 'I miei errori'); };

  function renderInfo() {
    setTab('info');
    V().innerHTML = `<h2 class="tu-h">ℹ️ Il tuo Tutor</h2><div class="card"><b>Tutor IA ${PED ? 'di Pediatria' : 'Clinica Digital'} · ${TU.ed === '12m' ? '12 mesi' : '3 mesi'}</b><p class="tu-p">Le modalità: 💡 Spiegamelo facile · 📝 Interrogami · 🩺 Caso clinico · 📅 Il mio piano${PED ? ' · 👨‍👩‍👧 Parla con i genitori' : ''}. Attiva 🇬🇧 per esercitarti in inglese medico. Il tutor ricorda gli argomenti in cui sbagli e te li ripropone.</p>
    <p class="tu-p"><b>Installa sul telefono:</b> nel browser tocca “Condividi” → “Aggiungi a schermata Home” (iPhone) o il menu ⋮ → “Installa app” (Android).</p></div>
    <div class="card"><b>I tuoi bonus in PDF</b><p class="tu-p">Li trovi nella tua area clienti Kivora, insieme a questo link.</p><a class="btn alt" href="https://kivoraclub.online/login?lang=it" target="_blank">Apri l’area clienti</a></div>
    <p class="tu-fine">Clinica Digital · Digital Kallvex, Lima (Perù) · emilly.support@gmail.com<br>Assistente educativo: può sbagliare. Non sostituisce docenti, linee guida né il giudizio clinico.</p>`;
  }
  function setTab(t) { document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); }
  window.tuGo = h => { location.hash = h; };
  function route() { clearInterval(timer); const h = location.hash || '#/'; if (h.startsWith('#/sim')) renderSim(); else if (h.startsWith('#/info')) renderInfo(); else renderChat(); }
  $('nav.tabs').innerHTML = [['chat', '💬', 'Tutor', '#/'], ['sim', '📝', 'Simulazioni', '#/sim'], ['info', 'ℹ️', 'Info', '#/info']].map(([t, i, l, h]) => `<button data-t="${t}" onclick="tuGo('${h}')"><i>${i}</i>${l}</button>`).join('');
  window.addEventListener('hashchange', route); route();
  if (LS('dark')) document.documentElement.classList.add('dark');
  window.lmDark = () => LS('dark', document.documentElement.classList.toggle('dark'));
})();
