/* LabMap · Clinica Digital — app di consultazione dei 150 esami (Lite / Pro) */
(function () {
  'use strict';
  const PRO = window.LM_EDITION === 'pro';
  const D = window.LM_DATA, CAPS = window.LM_CAPS;
  const byNum = {}; D.forEach(e => byNum[e.num] = e);
  const $ = s => document.querySelector(s);
  const LS = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('lm_' + k)) ?? d; } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('lm_' + k, JSON.stringify(v))
  };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9+ ]/g, ' ');
  const num = v => { if (v === '' || v == null) return NaN; return parseFloat(String(v).replace(',', '.')); };
  const fmt = (n, d = 1) => isFinite(n) ? (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('it-IT') : '—';
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1800); };

  // ---------- tema
  if (LS.get('dark', false)) document.documentElement.classList.add('dark');
  window.lmDark = () => { const on = document.documentElement.classList.toggle('dark'); LS.set('dark', on); };

  // ---------- ricerca
  D.forEach(e => {
    e._k = norm([e.nome, e.sigla, (e.sinonimi || []).join(' '), (e.parole_chiave || []).join(' '), e.capitolo].join(' '));
    e._s = norm(e.sigla || '').split(/[ ,/]+/).filter(Boolean);
    e._n = norm(e.nome);
  });
  function search(q) {
    q = norm(q).trim(); if (!q) return D;
    const w = q.split(/\s+/);
    return D.map(e => {
      let s = 0;
      if (e._s.includes(q)) s += 100;
      if (e._n.startsWith(q)) s += 60;
      if (e._s.some(x => x.startsWith(q))) s += 40;
      if (w.every(x => e._k.includes(x))) s += 20;
      return [s, e];
    }).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }
  const rangeTxt = e => (e.intervalli && e.intervalli[0]) ? e.intervalli[0].valore : '';

  // ---------- semaforo
  function grp(e, gi) { return (e.intervalli || [])[gi] || null; }
  function classify(e, gi, v) {
    if (!isFinite(v)) return null;
    const c = gi === 0 ? e.critico : null, g = grp(e, gi);
    if (c && c.basso != null && v <= c.basso) return ['red', '🔴 VALORE CRITICO BASSO · ' + (c.nota || 'avvisa subito il medico')];
    if (c && c.alto != null && v >= c.alto) return ['red', '🔴 VALORE CRITICO ALTO · ' + (c.nota || 'avvisa subito il medico')];
    if (g) {
      if (g.min != null && v < g.min) return ['yel', '🟡 Sotto l’intervallo (' + g.valore + ') · da monitorare'];
      if (g.max != null && v > g.max) return ['yel', '🟡 Sopra l’intervallo (' + g.valore + ') · da monitorare'];
      if (g.min != null || g.max != null) return ['grn', '🟢 Nell’intervallo di riferimento (' + g.valore + ')'];
    }
    return null;
  }

  // ---------- router
  const favs = () => LS.get('fav', []);
  const isFav = n => favs().includes(n);
  window.lmFav = n => { let f = favs(); f = f.includes(n) ? f.filter(x => x !== n) : [n, ...f]; LS.set('fav', f); toast(f.includes(n) ? '⭐ Aggiunto ai preferiti' : 'Tolto dai preferiti'); route(); };
  function setTab(t) { document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); }
  let capSel = 'Tutti';
  function route() {
    const h = location.hash.replace(/^#\/?/, '');
    const [a, b] = h.split('/');
    $('#searchbox').classList.toggle('hide', !!a && a !== 'cerca');
    window.scrollTo(0, 0);
    if (a === 'e') { setTab('cerca'); return renderExam(+b); }
    if (a === 'fav') { setTab('fav'); return renderFav(); }
    if (a === 'sfondi') { setTab(PRO ? 'tools' : 'sfondi'); return renderSfondi(); }
    if (a === 'info') { setTab(PRO ? 'tools' : 'info'); return renderInfo(); }
    if (PRO && a === 'calc') { setTab('calc'); return b ? renderCalc(b) : renderCalcs(); }
    if (PRO && a === 'flash') { setTab('flash'); return renderFlash(); }
    if (PRO && a === 'tools') { setTab('tools'); return renderTools(); }
    if (PRO && a === 'referto') { setTab('tools'); return renderReferto(); }
    if (PRO && a === 'schede') { setTab('tools'); return renderSchede(b); }
    setTab('cerca'); renderList();
  }
  window.addEventListener('hashchange', route);
  const go = h => location.hash = h;
  window.lmGo = go;

  // ---------- lista
  function itemHTML(e) {
    return `<div class="item" onclick="lmGo('#/e/${e.num}')"><div class="n">${String(e.num).padStart(3, '0')}</div><div class="t"><b>${esc(e.nome)} ${isFav(e.num) ? '<span class="star">★</span>' : ''}</b><span>${esc(e.sigla ? e.sigla + ' · ' : '')}${esc(e.capitolo)}</span></div><div class="rg">${esc(rangeTxt(e))}</div></div>`;
  }
  function renderList() {
    const q = $('#q').value;
    let r = search(q);
    if (!q && capSel !== 'Tutti') r = r.filter(e => e.capitolo === capSel);
    const chips = ['Tutti', ...CAPS].map(c => `<button class="chip ${c === capSel ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}</button>`).join('');
    $('#view').innerHTML = installCard() + (q ? '' : `<div class="chips">${chips}</div>`) +
      `<div class="list">${r.map(itemHTML).join('') || '<div class="empty">Nessun esame trovato. Prova con la sigla (es. K, Hb, ALT).</div>'}</div>` + fine();
    document.querySelectorAll('.chip[data-c]').forEach(b => b.onclick = () => { capSel = b.dataset.c; renderList(); });
    bindInstall();
  }
  function renderFav() {
    const f = favs().map(n => byNum[n]).filter(Boolean);
    $('#view').innerHTML = `<h2 style="margin:4px 0 12px">⭐ I tuoi preferiti</h2>` +
      (f.length ? `<div class="list">${f.map(itemHTML).join('')}</div>` : '<div class="empty">Tocca ☆ dentro un esame per salvarlo qui.<br>Ideale per gli esami che usi a ogni turno.</div>') + fine();
  }

  // ---------- scheda esame
  const li = a => (a || []).map(x => `<li>${esc(x)}</li>`).join('');
  function renderExam(n) {
    const e = byNum[n]; if (!e) return go('#/');
    const groups = (e.intervalli || []).filter(g => g.min != null || g.max != null);
    const gi0 = LS.get('g' + n, 0);
    const tbl = (e.intervalli && e.intervalli.length) ? `<table class="t"><tr><th>Gruppo</th><th>Intervallo</th></tr>${e.intervalli.map(g => `<tr><td>${esc(g.gruppo || '—')}</td><td><b>${esc(g.valore)}</b></td></tr>`).join('')}</table>` : '';
    const extra = (e.tabelle_extra || []).map(t => t.righe && t.righe.length ? `<div class="card"><div class="sec" style="margin-top:0">${esc(t.titolo || '')}</div><div style="overflow-x:auto"><table class="t"><tr>${t.righe[0].map(c => `<th>${esc(c)}</th>`).join('')}</tr>${t.righe.slice(1).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div></div>` : '').join('');
    const crit = e.critico ? `<div class="legend"><span style="background:var(--redbg);color:var(--red)">Critico ${e.critico.basso != null ? '≤ ' + fmt(e.critico.basso, 2) : ''}${e.critico.basso != null && e.critico.alto != null ? ' · ' : ''}${e.critico.alto != null ? '≥ ' + fmt(e.critico.alto, 2) : ''} ${esc(e.unita || '')}</span><span style="background:var(--yelbg);color:var(--yel)">Fuori intervallo</span><span style="background:var(--grnbg);color:var(--grn)">Normale</span></div>` : '';
    const sem = groups.length ? `<div class="sem"><h3>🚦 Semaforo · scrivi il valore del referto</h3>
      ${(e.intervalli || []).length > 1 ? `<div class="chips">${(e.intervalli || []).map((g, i) => (g.min != null || g.max != null) ? `<button class="chip ${i === gi0 ? 'on' : ''}" data-g="${i}">${esc(g.gruppo || 'Intervallo ' + (i + 1))}</button>` : '').join('')}</div>` : ''}
      <div class="inp"><input id="val" inputmode="decimal" placeholder="es. ${esc(String(groups[0].max ?? groups[0].min ?? '').replace('.', ','))}" autocomplete="off"><span class="u">${esc(e.unita || '')}</span></div>
      <div id="light"></div>${crit}</div>` : `<div class="box b-ok"><b>Esame qualitativo</b>Si interpreta con il quadro clinico: guarda “Come si legge” e le tabelle.</div>`;
    const map = PRO ? `<div class="card map"><div class="sec" style="margin-top:0">🗺️ La mappa visiva</div><img loading="lazy" src="../labmap/mappe/${String(n).padStart(3, '0')}.webp" alt="Mappa ${esc(e.nome)}" onclick="lmZoom(this.src)"><div style="font-size:12px;color:var(--ink2);margin-top:6px">Tocca per ingrandire</div></div>` : '';
    const note = PRO ? `<div class="card"><div class="sec" style="margin-top:0">📝 Le mie note</div><textarea class="note" id="note" placeholder="Scrivi qui i tuoi appunti (restano sul telefono)">${esc(LS.get('n' + n, ''))}</textarea></div>` : '';
    $('#view').innerHTML = `<div class="det"><button class="back" onclick="history.length>1?history.back():lmGo('#/')">← Indietro</button>
      <div style="display:flex;gap:10px;align-items:flex-start"><div style="flex:1"><span class="badge">${String(n).padStart(3, '0')} · ${esc(e.capitolo)}</span>${e.sigla ? `<span class="badge">${esc(e.sigla)}</span>` : ''}<h1>${esc(e.nome)}</h1><div class="sub">${esc(e.sottotitolo || '')}</div></div>
      <button class="ib" style="background:var(--bg2);color:var(--cta);font-size:22px" onclick="lmFav(${n})">${isFav(n) ? '★' : '☆'}</button></div>
      <p style="margin:0 0 12px;font-weight:600">${esc(e.frase || '')}</p>
      ${sem}
      <div class="card"><div class="sec" style="margin-top:0">Valori di riferimento ${e.unita ? '· ' + esc(e.unita) : ''}</div>${tbl}<div style="font-size:12px;color:var(--ink2);margin-top:8px">Fai sempre fede all’intervallo stampato sul tuo referto.</div></div>
      <div class="two" style="margin-bottom:12px"><div class="up"><h4>↑ AUMENTA</h4><ul>${li(e.aumenta)}</ul></div><div class="down"><h4>↓ DIMINUISCE</h4><ul>${li(e.diminuisce)}</ul></div></div>
      ${map}
      <div class="card"><div class="sec" style="margin-top:0">Definizione</div>${esc(e.definizione || '')}</div>
      ${e.perche ? `<div class="box b-ok"><b>🟠 Perché si richiede</b>${esc(e.perche)}</div>` : ''}
      ${e.come_si_legge ? `<div class="box b-ok"><b>📈 Come si legge</b>${esc(e.come_si_legge)}</div>` : ''}
      ${e.attenzione ? `<div class="box b-imp"><b>⚠️ Attenzione</b>${esc(e.attenzione)}</div>` : ''}
      ${e.importante ? `<div class="box b-imp"><b>⚠️ Importante</b>${esc(e.importante)}</div>` : ''}
      ${e.perla ? `<div class="box b-perla"><b>💎 Perla clinica</b>${esc(e.perla)}</div>` : ''}
      ${extra}
      ${e.referto ? `<div class="card"><div class="sec" style="margin-top:0">Come appare nel referto</div><div class="ref">${esc(e.referto)}</div></div>` : ''}
      ${note}</div>` + fine();
    let gi = gi0;
    const upd = () => { const r = classify(e, gi, num(($('#val') || {}).value)); const L = $('#light'); if (!L) return; L.innerHTML = r ? `<div class="light l-${r[0]}"><i></i><span>${esc(r[1])}</span></div>` : ''; };
    const v = $('#val'); if (v) { v.oninput = upd; }
    document.querySelectorAll('.chip[data-g]').forEach(b => b.onclick = () => { gi = +b.dataset.g; LS.set('g' + n, gi); document.querySelectorAll('.chip[data-g]').forEach(x => x.classList.toggle('on', x === b)); upd(); });
    const nt = $('#note'); if (nt) nt.oninput = () => LS.set('n' + n, nt.value);
  }
  window.lmZoom = src => { const z = $('#zoom'); z.querySelector('img').src = src; z.style.display = 'block'; };

  // ---------- calcolatori (Pro)
  const CALCS = [
    { id: 'ag', t: 'Anion gap', i: '⚖️', d: 'Na − (Cl + HCO₃), corretto per albumina', f: [['na', 'Sodio (mmol/L)'], ['cl', 'Cloro (mmol/L)'], ['hco3', 'Bicarbonati (mmol/L)'], ['alb', 'Albumina (g/dL) · facoltativa']],
      c: v => { const ag = v.na - (v.cl + v.hco3); let s = `<b>${fmt(ag)} mmol/L</b>Normale 8–12.`; if (isFinite(v.alb)) s += `<br>Corretto per albumina: <b style="font-size:18px;display:inline">${fmt(ag + 2.5 * (4 - v.alb))}</b>`; if (ag > 12) s += '<br>⚠️ Gap aumentato: pensa a lattato, chetoni, insufficienza renale, tossici (MUDPILES).'; return s; } },
    { id: 'ca', t: 'Calcio corretto', i: '🦴', d: 'Ca + 0,8 × (4 − albumina)', f: [['ca', 'Calcio totale (mg/dL)'], ['alb', 'Albumina (g/dL)']],
      c: v => `<b>${fmt(v.ca + 0.8 * (4 - v.alb))} mg/dL</b>Normale 8,5–10,5 mg/dL. Se il dubbio resta, chiedi il calcio ionizzato.` },
    { id: 'crcl', t: 'Clearance creatinina', i: '💧', d: 'Cockcroft-Gault', f: [['eta', 'Età (anni)'], ['peso', 'Peso (kg)'], ['cr', 'Creatinina (mg/dL)'], ['sex', 'Sesso', ['Uomo', 'Donna']]],
      c: v => { const r = ((140 - v.eta) * v.peso) / (72 * v.cr) * (v.sex === 'Donna' ? 0.85 : 1); return `<b>${fmt(r, 0)} mL/min</b>Usata per adattare la dose dei farmaci.`; } },
    { id: 'egfr', t: 'eGFR CKD-EPI 2021', i: '🫘', d: 'Senza coefficiente etnico', f: [['cr', 'Creatinina (mg/dL)'], ['eta', 'Età (anni)'], ['sex', 'Sesso', ['Uomo', 'Donna']]],
      c: v => { const F = v.sex === 'Donna'; const k = F ? 0.7 : 0.9, a = F ? -0.241 : -0.302; const g = 142 * Math.pow(Math.min(v.cr / k, 1), a) * Math.pow(Math.max(v.cr / k, 1), -1.2) * Math.pow(0.9938, v.eta) * (F ? 1.012 : 1); const st = g >= 90 ? 'G1' : g >= 60 ? 'G2' : g >= 45 ? 'G3a' : g >= 30 ? 'G3b' : g >= 15 ? 'G4' : 'G5'; return `<b>${fmt(g, 0)} mL/min/1,73 m²</b>Stadio ${st}.`; } },
    { id: 'osm', t: 'Osmolarità calcolata', i: '🧂', d: '2×Na + glicemia/18 + urea/6', f: [['na', 'Sodio (mmol/L)'], ['glu', 'Glicemia (mg/dL)'], ['urea', 'Urea (mg/dL)'], ['mis', 'Osmolalità misurata · facoltativa']],
      c: v => { const o = 2 * v.na + v.glu / 18 + v.urea / 6; let s = `<b>${fmt(o, 0)} mOsm/L</b>Normale 275–295.`; if (isFinite(v.mis)) { const g = v.mis - o; s += `<br>Gap osmolare: <b style="font-size:18px;display:inline">${fmt(g, 0)}</b>${g > 10 ? ' ⚠️ > 10: pensa ad alcoli tossici (metanolo, glicole).' : ''}`; } return s; } },
    { id: 'pf', t: 'Rapporto PaO₂/FiO₂', i: '🫁', d: 'Gravità dell’ipossiemia', f: [['pao2', 'PaO₂ (mmHg)'], ['fio2', 'FiO₂ (% , es. 21 o 40)']],
      c: v => { const f = v.fio2 > 1 ? v.fio2 / 100 : v.fio2; const r = v.pao2 / f; const s = r > 300 ? 'Normale/lieve' : r > 200 ? 'ARDS lieve (200–300)' : r > 100 ? 'ARDS moderata (100–200)' : 'ARDS grave (≤ 100)'; return `<b>${fmt(r, 0)}</b>${s}.`; } },
    { id: 'ldl', t: 'LDL (Friedewald)', i: '🫀', d: 'CT − HDL − TG/5', f: [['ct', 'Colesterolo totale (mg/dL)'], ['hdl', 'HDL (mg/dL)'], ['tg', 'Trigliceridi (mg/dL)']],
      c: v => v.tg >= 400 ? '<b>Non calcolabile</b>Con trigliceridi ≥ 400 mg/dL serve l’LDL diretto.' : `<b>${fmt(v.ct - v.hdl - v.tg / 5, 0)} mg/dL</b>Non-HDL: ${fmt(v.ct - v.hdl, 0)} mg/dL.` },
    { id: 'nacorr', t: 'Sodio corretto', i: '🍬', d: 'Per iperglicemia (Katz)', f: [['na', 'Sodio misurato (mmol/L)'], ['glu', 'Glicemia (mg/dL)']],
      c: v => `<b>${fmt(v.na + 1.6 * (v.glu - 100) / 100)} mmol/L</b>Con fattore 2,4 (Hillier): ${fmt(v.na + 2.4 * (v.glu - 100) / 100)} mmol/L.` },
    { id: 'fena', t: 'FENa', i: '🧪', d: 'Frazione escreta del sodio', f: [['nau', 'Na urinario (mmol/L)'], ['nap', 'Na plasmatico (mmol/L)'], ['cru', 'Creatinina urinaria (mg/dL)'], ['crp', 'Creatinina plasmatica (mg/dL)']],
      c: v => { const r = (v.nau * v.crp) / (v.nap * v.cru) * 100; return `<b>${fmt(r, 2)} %</b>${r < 1 ? '< 1 %: quadro prerenale.' : r > 2 ? '> 2 %: danno renale intrinseco (NTA).' : 'Zona intermedia 1–2 %.'} Poco affidabile con diuretici (usa FEUrea).`; } },
    { id: 'winter', t: 'PaCO₂ attesa (Winter)', i: '🌬️', d: 'Compenso dell’acidosi metabolica', f: [['hco3', 'Bicarbonati (mmol/L)'], ['paco2', 'PaCO₂ misurata · facoltativa']],
      c: v => { const e = 1.5 * v.hco3 + 8; let s = `<b>${fmt(e - 2, 0)}–${fmt(e + 2, 0)} mmHg</b>PaCO₂ attesa.`; if (isFinite(v.paco2)) s += v.paco2 > e + 2 ? '<br>⚠️ PaCO₂ più alta: c’è anche un’acidosi respiratoria.' : v.paco2 < e - 2 ? '<br>⚠️ PaCO₂ più bassa: c’è anche un’alcalosi respiratoria.' : '<br>✅ Compenso adeguato.'; return s; } },
    { id: 'mentzer', t: 'Indice di Mentzer', i: '🩸', d: 'MCV ÷ RBC', f: [['mcv', 'MCV (fL)'], ['rbc', 'Globuli rossi (mln/µL)']],
      c: v => { const r = v.mcv / v.rbc; return `<b>${fmt(r)}</b>${r < 13 ? '< 13: orienta verso trait talassemico.' : '> 13: orienta verso carenza di ferro.'} Conferma con ferritina ed elettroforesi Hb.`; } },
    { id: 'homa', t: 'HOMA-IR', i: '🍞', d: 'Resistenza insulinica', f: [['glu', 'Glicemia a digiuno (mg/dL)'], ['ins', 'Insulina a digiuno (µU/mL)']],
      c: v => { const r = v.glu * v.ins / 405; return `<b>${fmt(r, 2)}</b>${r > 2.5 ? '> 2,5: probabile insulino-resistenza.' : 'Nella norma (< 2,5).'}`; } }
  ];
  function renderCalcs() {
    $('#view').innerHTML = `<h2 style="margin:4px 0 4px">🧮 12 calcolatori clinici</h2><p style="color:var(--ink2);margin:0 0 12px">Inserisci i valori: il risultato appare mentre scrivi.</p><div class="grid">${CALCS.map(c => `<div class="tile" onclick="lmGo('#/calc/${c.id}')"><i>${c.i}</i><b>${c.t}</b><span>${c.d}</span></div>`).join('')}</div>` + fine();
  }
  function renderCalc(id) {
    const c = CALCS.find(x => x.id === id); if (!c) return renderCalcs();
    $('#view').innerHTML = `<button class="back" onclick="lmGo('#/calc')">← Calcolatori</button><h2 style="margin:0 0 4px">${c.i} ${c.t}</h2><p style="color:var(--ink2);margin:0 0 12px">${c.d}</p><div class="card">${c.f.map(([k, l, opt]) => `<div class="f"><label>${l}</label>${opt ? `<select data-k="${k}">${opt.map(o => `<option>${o}</option>`).join('')}</select>` : `<input data-k="${k}" inputmode="decimal" autocomplete="off">`}</div>`).join('')}<div id="cres"></div></div><div class="fine">Strumento di studio: verifica sempre con i protocolli del tuo reparto.</div>`;
    const upd = () => {
      const v = {}; let ok = true;
      c.f.forEach(([k, l, opt]) => { const el = document.querySelector(`[data-k="${k}"]`); v[k] = opt ? el.value : num(el.value); if (!opt && !isFinite(v[k]) && !/facoltativ/.test(l)) ok = false; });
      $('#cres').innerHTML = ok ? `<div class="res">${c.c(v)}</div>` : '';
    };
    document.querySelectorAll('[data-k]').forEach(el => el.oninput = el.onchange = upd);
  }

  // ---------- flashcard (Pro · Bonus 1)
  function buildCards() {
    const cards = [];
    D.forEach(e => {
      const iv = (e.intervalli || []).map(g => (g.gruppo ? g.gruppo + ': ' : '') + g.valore).join('<br>');
      if (iv) cards.push({ id: e.num + 'a', e: e.num, q: `Qual è l’intervallo di riferimento di <u>${esc(e.nome)}</u>?`, a: iv });
      else cards.push({ id: e.num + 'a', e: e.num, q: `Come si legge <u>${esc(e.nome)}</u>?`, a: esc(e.come_si_legge || e.definizione) });
      if (e.critico) cards.push({ id: e.num + 'b', e: e.num, q: `Da quale valore <u>${esc(e.nome)}</u> è critico e va segnalato subito?`, a: `${e.critico.basso != null ? '≤ ' + fmt(e.critico.basso, 2) + ' ' : ''}${e.critico.alto != null ? '≥ ' + fmt(e.critico.alto, 2) + ' ' : ''}${esc(e.unita || '')}<br><small style="text-transform:none">${esc(e.critico.nota || '')}</small>` });
      else if (e.aumenta && e.aumenta.length) cards.push({ id: e.num + 'b', e: e.num, q: `Cita 3 cause di aumento di <u>${esc(e.nome)}</u>`, a: e.aumenta.slice(0, 4).map(esc).join('<br>') });
      else if (e.perla) cards.push({ id: e.num + 'b', e: e.num, q: `Perla clinica: <u>${esc(e.nome)}</u>`, a: esc(e.perla) });
    });
    return cards.slice(0, 300);
  }
  let CARDS = null;
  const DAYS = [0, 1, 3, 7, 16, 35];
  function dueCards() {
    const st = LS.get('srs', {}), now = Date.now();
    return CARDS.filter(c => !st[c.id] || st[c.id].d <= now).sort((a, b) => ((st[a.id] || { b: 0 }).b - (st[b.id] || { b: 0 }).b));
  }
  function renderFlash() {
    CARDS = CARDS || buildCards();
    const st = LS.get('srs', {}); const learned = Object.values(st).filter(x => x.b >= 3).length;
    const due = dueCards(); const c = due[0];
    const cap = c ? byNum[c.e].capitolo : '';
    $('#view').innerHTML = `<h2 style="margin:4px 0 4px">🃏 Flashcard intelligenti</h2><p style="color:var(--ink2);margin:0">Ripeti più spesso quelle che sbagli. ${CARDS.length} carte.</p>
      <div class="bar"><i style="width:${learned / CARDS.length * 100}%"></i></div><div style="font-size:13px;color:var(--ink2)">${learned} imparate · ${due.length} da ripassare oggi</div>
      ${c ? `<div class="fc" id="fc"><div class="in"><div class="fa"><small>${esc(cap)} · tocca per girare</small>${c.q}</div><div class="fb"><small>Risposta</small>${c.a}<div style="margin-top:12px"><a style="color:var(--brand);font-size:14px" href="#/e/${c.e}">Apri la scheda →</a></div></div></div></div>
      <div class="row3"><button class="rb" style="background:var(--red)" data-r="0">Sbagliata</button><button class="rb" style="background:#e0a106" data-r="1">Difficile</button><button class="rb" style="background:var(--grn)" data-r="2">La so</button></div>`
        : '<div class="card" style="text-align:center;margin-top:14px"><b style="font-size:20px">🎉 Ripasso di oggi completato!</b><p>Torna domani: le carte tornano quando stai per dimenticarle.</p></div>'}
      <button class="btn alt" style="margin-top:14px" onclick="if(confirm('Ricominciare da zero?')){localStorage.removeItem('lm_srs');lmGo('#/flash');location.reload()}">↺ Ricomincia da zero</button>` + fine();
    if (!c) return;
    $('#fc').onclick = () => $('#fc').classList.toggle('flip');
    document.querySelectorAll('.rb').forEach(b => b.onclick = () => {
      const s = LS.get('srs', {}); const cur = s[c.id] || { b: 0 }; const r = +b.dataset.r;
      const nb = r === 0 ? 0 : r === 1 ? Math.max(1, cur.b) : Math.min(5, cur.b + 1);
      s[c.id] = { b: nb, d: Date.now() + (r === 0 ? 60e3 : DAYS[nb] * 864e5) }; LS.set('srs', s); renderFlash();
    });
  }

  // ---------- referto completo (Pro · Bonus 2)
  const REF = [[1, 'Hb'], [4, 'MCV'], [8, 'Leucociti'], [15, 'Piastrine'], [20, 'Ferritina'], [29, 'INR'], [30, 'aPTT'], [32, 'D-dimero'], [38, 'ALT'], [39, 'AST'], [40, 'ALP'], [41, 'GGT'], [42, 'Bilirubina tot.'], [44, 'Albumina'], [50, 'Lipasi'], [51, 'Creatinina'], [53, 'Urea'], [63, 'Sodio'], [64, 'Potassio'], [66, 'Calcio'], [70, 'Bicarbonati'], [71, 'pH'], [74, 'Lattato'], [77, 'Troponina'], [78, 'CK'], [85, 'Glicemia'], [97, 'TSH'], [98, 'FT4'], [115, 'PCR'], [117, 'Procalcitonina']];
  function refGroup(e) { const sx = LS.get('sex', 'Donna'); const gs = e.intervalli || []; const i = gs.findIndex(g => (g.min != null || g.max != null) && new RegExp(sx, 'i').test(g.gruppo || '')); return i >= 0 ? i : Math.max(0, gs.findIndex(g => g.min != null || g.max != null)); }
  function renderReferto() {
    const vals = LS.get('ref', {}); const sx = LS.get('sex', 'Donna');
    $('#view').innerHTML = `<button class="back" onclick="lmGo('#/tools')">← Strumenti</button><h2 style="margin:0 0 4px">📋 Modalità “Referto completo”</h2><p style="color:var(--ink2);margin:0 0 10px">Inserisci i valori di un referto di esercitazione: l’app evidenzia quelli alterati e ti suggerisce il pattern.</p>
      <div class="chips">${['Donna', 'Uomo'].map(s => `<button class="chip ${s === sx ? 'on' : ''}" data-sx="${s}">${s}</button>`).join('')}<button class="chip" id="clr">🗑 Svuota</button></div>
      <div class="card" style="padding:8px 14px">${REF.map(([n, l]) => { const e = byNum[n]; return `<div class="ref-row"><div><b>${l}</b><small>${esc(e.intervalli[refGroup(e)] ? e.intervalli[refGroup(e)].valore : '')}</small></div><input data-n="${n}" inputmode="decimal" value="${esc(vals[n] ?? '')}"><i class="dot" id="d${n}"></i></div>`; }).join('')}</div>
      <h3 style="margin:16px 0 6px;font-family:inherit">🧠 Pattern suggeriti</h3><div id="pats"><div class="empty" style="padding:14px">Inserisci almeno 2 valori.</div></div>` + fine();
    document.querySelectorAll('[data-sx]').forEach(b => b.onclick = () => { LS.set('sex', b.dataset.sx); renderReferto(); });
    $('#clr').onclick = () => { LS.set('ref', {}); renderReferto(); };
    const upd = () => {
      const v = {}; const st = {};
      document.querySelectorAll('[data-n]').forEach(i => { const n = +i.dataset.n; const x = num(i.value); if (isFinite(x)) v[n] = x; });
      LS.set('ref', Object.fromEntries(Object.entries(v)));
      REF.forEach(([n]) => { const e = byNum[n]; const d = $('#d' + n); if (!(n in v)) { d.className = 'dot'; st[n] = 0; return; } const r = classify(e, refGroup(e), v[n]); const lo = e.intervalli[refGroup(e)]; st[n] = r ? (r[0] === 'grn' ? 0 : (lo && lo.min != null && v[n] < lo.min) || (e.critico && e.critico.basso != null && v[n] <= e.critico.basso) ? -1 : 1) : 0; if (r && r[0] === 'red') st[n] *= 2; d.className = 'dot ' + (r ? r[0] : ''); });
      $('#pats').innerHTML = patterns(v, st);
    };
    document.querySelectorAll('[data-n]').forEach(i => i.oninput = upd); upd();
  }
  function patterns(v, s) {
    const H = n => s[n] > 0, L = n => s[n] < 0, has = n => n in v, out = [];
    const crit = Object.keys(s).filter(n => Math.abs(s[n]) === 2).map(n => byNum[n].nome);
    if (crit.length) out.push(['🔴 Valori critici', 'Da segnalare subito: <b>' + crit.map(esc).join(', ') + '</b>.']);
    if (L(1)) { const t = has(4) ? (v[4] < 80 ? 'microcitica → pensa a carenza di ferro (guarda la ferritina) o talassemia' : v[4] > 100 ? 'macrocitica → B12, folati, alcol, fegato, tiroide' : 'normocitica → emorragia acuta, malattia cronica, rene, emolisi') : 'inserisci l’MCV per classificarla'; out.push(['🩸 Anemia', 'Hb bassa: anemia ' + t + '.' + (L(20) ? ' Ferritina bassa: carenza di ferro confermata.' : '')]); }
    if ((H(38) || H(39)) && v[38] > (v[40] || 0) / 3) out.push(['🧡 Pattern epatico citolitico', 'Transaminasi alte (“T di Transaminasi = Tessuto rotto”): epatite virale, farmaci, alcol, ischemia, steatosi.' + (has(38) && has(39) && v[39] / v[38] > 2 ? ' AST/ALT > 2: orienta verso alcol.' : '')]);
    if (H(40) && H(41)) out.push(['💛 Pattern colestatico', 'ALP + GGT alte: la bile non esce. Pensa a calcoli, stenosi, farmaci, infiltrazioni.' + (H(42) ? ' Con bilirubina alta: ittero colestatico.' : '')]);
    else if (H(40) && has(41) && !H(41)) out.push(['🦴 ALP isolata', 'ALP alta con GGT normale: origine ossea più probabile (crescita, Paget, metastasi).']);
    if (H(51) || H(53)) out.push(['🫘 Pattern renale', 'Creatinina/urea alte: insufficienza renale.' + (has(51) && has(53) && v[53] / v[51] > 40 ? ' Urea/creatinina molto alto: possibile causa prerenale (disidratazione, emorragia digestiva).' : '') + (H(64) ? ' Attenzione al potassio alto.' : '')]);
    if (L(70) || L(71)) out.push(['⚗️ Acidosi metabolica', 'pH/bicarbonati bassi: calcola l’anion gap (Calcolatori).' + (H(74) ? ' Lattato alto: acidosi lattica (shock, sepsi, ipoperfusione).' : '') + (H(85) ? ' Con glicemia alta: escludi chetoacidosi.' : '')]);
    if (H(115) || H(117) || H(8)) out.push(['🔥 Pattern infiammatorio/infettivo', 'PCR/leucociti alti: infiammazione o infezione.' + (H(117) ? ' Procalcitonina alta: infezione batterica probabile.' : '')]);
    if (H(77)) out.push(['❤️ Danno miocardico', 'Troponina alta: confronta con il valore a 1–3 h (curva) e con ECG e clinica.']);
    if (H(78) && !H(77)) out.push(['💪 Danno muscolare', 'CK alta con troponina normale: muscolo scheletrico (trauma, sforzo, statine, rabdomiolisi). Controlla potassio e creatinina.']);
    if (H(50)) out.push(['🥞 Pancreas', 'Lipasi alta: se > 3 volte il limite e dolore tipico, pensa a pancreatite acuta.']);
    if (H(29) || H(30)) out.push(['🩹 Coagulazione', 'INR/aPTT allungati: anticoagulanti, deficit di fattori, epatopatia, CID.' + (L(15) && H(32) ? ' Con piastrine basse e D-dimero alto: sospetta CID.' : '')]);
    if (L(15)) out.push(['🩸 Piastrinopenia', 'Piastrine basse: escludi pseudopiastrinopenia (EDTA), farmaci, infezioni, ipersplenismo.']);
    if (L(63)) out.push(['🧂 Iponatriemia', 'Sodio basso: valuta volemia, osmolalità e sodio urinario. Correggi lentamente.' + (H(85) ? ' Con iperglicemia calcola il sodio corretto.' : '')]);
    if (H(97) && L(98)) out.push(['🦋 Ipotiroidismo primario', 'TSH alto e FT4 basso.']); else if (L(97) && H(98)) out.push(['🦋 Ipertiroidismo', 'TSH basso e FT4 alto.']); else if (H(97) && has(98) && !L(98) && !H(98)) out.push(['🦋 Ipotiroidismo subclinico', 'TSH alto con FT4 normale: ripeti in 6–8 settimane.']);
    if (H(85)) out.push(['🍬 Iperglicemia', 'Glicemia alta: a digiuno ≥ 126 mg/dL (2 volte) = diabete. Guarda l’HbA1c.']);
    if (!out.length) return Object.keys(v).length >= 2 ? '<div class="pat">✅ Nessun pattern alterato con i valori inseriti.</div>' : '<div class="empty" style="padding:14px">Inserisci almeno 2 valori.</div>';
    return out.map(([t, x]) => `<div class="pat"><b>${t}</b><br>${x}</div>`).join('') + '<div class="fine">Solo per esercitazione: non usare per decisioni su pazienti reali.</div>';
  }

  // ---------- schede tascabili (Pro · Bonus 3)
  const SCHEDE = [['Emocromo', [1, 2, 3, 4, 8, 10, 15, 6]], ['Coagulazione', [29, 30, 31, 32, 15]], ['Elettroliti', [63, 64, 65, 66, 67, 69, 68]], ['Emogas', [71, 72, 70, 73, 74, 75]],
    ['Rene', [51, 52, 53, 54, 64]], ['Fegato e pancreas', [38, 39, 40, 41, 42, 44, 50]], ['Cuore', [77, 78, 81, 82, 32]], ['Metabolismo e tiroide', [85, 86, 92, 94, 97, 98]]];
  function schedaHTML([t, ns], i) {
    return `<div class="sch"><div class="sh-h"><span>CLINICA DIGITAL</span><b>${esc(t)}</b><i>${i + 1}/8</i></div>${ns.map(n => { const e = byNum[n]; const g = (e.intervalli || [])[0]; const c = e.critico; return `<div class="sh-r"><b>${esc((e.sigla || e.nome).split(/[ ,]/)[0])}</b><span>${esc(g ? g.valore : '')}</span><em>${c ? (c.basso != null ? '≤' + fmt(c.basso, 2) : '') + (c.basso != null && c.alto != null ? ' / ' : '') + (c.alto != null ? '≥' + fmt(c.alto, 2) : '') : ''}</em></div>`; }).join('')}<div class="sh-f">🔴 = valore critico · fai fede al tuo laboratorio</div></div>`;
  }
  function renderSchede() {
    $('#view').innerHTML = `<style>.sch{width:54mm;min-height:86mm;border:1.5px solid #73277C;border-radius:4mm;padding:3mm;background:#fff;color:#2E211A;font-size:7.6pt;line-height:1.25;break-inside:avoid;display:inline-block;vertical-align:top;margin:2mm}
      .sh-h{background:#73277C;color:#fff;border-radius:2.5mm;padding:2mm;margin-bottom:2mm;position:relative}.sh-h span{display:block;font-size:5.5pt;letter-spacing:.12em}.sh-h b{font-size:10pt}.sh-h i{position:absolute;right:2mm;top:2mm;font-style:normal;font-size:6pt}
      .sh-r{display:grid;grid-template-columns:12mm 1fr;border-bottom:.3mm dotted #ccc;padding:1mm 0}.sh-r em{grid-column:2;color:#d93025;font-style:normal;font-weight:700}.sh-r em:empty{display:none}.sh-f{font-size:5.5pt;color:#777;margin-top:1.5mm}</style>
      <button class="back" onclick="lmGo('#/tools')">← Strumenti</button><h2 style="margin:0 0 4px">🪪 8 schede tascabili</h2><p style="color:var(--ink2);margin:0 0 10px">Formato badge (54 × 86 mm). Stampale, plastificale e appendile al cordino.</p>
      <button class="btn cta" onclick="window.print()">🖨️ Stampa / salva in PDF</button><div id="print" style="margin-top:12px;text-align:center">${SCHEDE.map(schedaHTML).join('')}</div>` + fine();
  }

  // ---------- sfondi (Lite + Pro · Bonus)
  const SF = [['Elettroliti', [63, 64, 65, 66, 67, 69], '#73277C'], ['Emocromo', [1, 2, 8, 10, 15, 4], '#b0322a'], ['Coagulazione', [29, 30, 31, 32, 15], '#1f5fa8'], ['Emogas', [71, 72, 70, 73, 74, 75], '#0f7a6b'], ['Rene e fegato', [51, 53, 64, 38, 42, 44], '#8a5a12'], ['Cuore e glicemia', [77, 78, 81, 85, 86, 97], '#3b2a6e']];
  function drawWall([t, ns, col]) {
    const c = document.createElement('canvas'); c.width = 1080; c.height = 2340; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 0, 2340); g.addColorStop(0, col); g.addColorStop(1, '#120c16'); x.fillStyle = g; x.fillRect(0, 0, 1080, 2340);
    x.fillStyle = 'rgba(255,255,255,.75)'; x.font = '700 34px sans-serif'; x.textAlign = 'center'; x.fillText('CLINICA DIGITAL · VALORI CRITICI', 540, 900);
    x.fillStyle = '#fff'; x.font = '800 86px Georgia, serif'; x.fillText(t, 540, 1000);
    let y = 1110; ns.forEach(n => {
      const e = byNum[n], gg = (e.intervalli || [])[0], cr = e.critico;
      x.fillStyle = 'rgba(255,255,255,.12)'; roundRect(x, 90, y, 900, 170, 30); x.fill();
      x.textAlign = 'left'; x.fillStyle = '#fff'; x.font = '800 50px sans-serif'; x.fillText((e.sigla || e.nome).split(/[ ,]/)[0], 130, y + 68);
      x.font = '500 34px sans-serif'; x.fillStyle = 'rgba(255,255,255,.85)'; x.fillText('Rif. ' + (gg ? gg.valore : '').slice(0, 34), 130, y + 125);
      x.textAlign = 'right'; x.font = '800 40px sans-serif'; x.fillStyle = '#ff6b6b';
      if (cr) x.fillText((cr.basso != null ? '≤ ' + fmt(cr.basso, 2) : '') + (cr.basso != null && cr.alto != null ? '  ' : '') + (cr.alto != null ? '≥ ' + fmt(cr.alto, 2) : ''), 950, y + 68);
      y += 190;
    });
    x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.5)'; x.font = '500 28px sans-serif'; x.fillText('In rosso: avvisa subito · fai fede al tuo laboratorio', 540, y + 40);
    return c.toDataURL('image/png');
  }
  function roundRect(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }
  function renderSfondi() {
    $('#view').innerHTML = `${PRO ? `<button class="back" onclick="lmGo('#/tools')">← Strumenti</button>` : ''}<h2 style="margin:0 0 4px">📱 6 sfondi con i valori critici</h2><p style="color:var(--ink2);margin:0 0 12px">Ogni volta che sblocchi il telefono ripassi senza accorgertene. Tocca uno sfondo per scaricarlo (su iPhone: tieni premuto → “Salva nelle foto”).</p><div class="wp" id="wp"></div>` + fine();
    setTimeout(() => { $('#wp').innerHTML = SF.map((s, i) => `<a download="sfondo-${i + 1}-${s[0].replace(/\W+/g, '-').toLowerCase()}.png" href="${drawWall(s)}"><img src="" data-i="${i}" alt="${esc(s[0])}"></a>`).join(''); document.querySelectorAll('#wp a').forEach(a => a.querySelector('img').src = a.href); }, 30);
  }

  // ---------- strumenti, info
  function renderTools() {
    $('#view').innerHTML = `<h2 style="margin:4px 0 12px">🧰 Strumenti e bonus</h2><div class="grid">
      <div class="tile" onclick="lmGo('#/referto')"><i>📋</i><b>Referto completo</b><span>Inserisci un referto e trova il pattern</span></div>
      <div class="tile" onclick="lmGo('#/flash')"><i>🃏</i><b>300 flashcard</b><span>Ripasso intelligente</span></div>
      <div class="tile" onclick="lmGo('#/schede')"><i>🪪</i><b>Schede tascabili</b><span>8 schede da stampare</span></div>
      <div class="tile" onclick="lmGo('#/sfondi')"><i>📱</i><b>Sfondi</b><span>6 sfondi con i valori critici</span></div>
      <div class="tile" onclick="lmGo('#/calc')"><i>🧮</i><b>Calcolatori</b><span>12 formule cliniche</span></div>
      <div class="tile" onclick="lmPrefetch()"><i>📶</i><b>Mappe offline</b><span id="pf">Scarica le 150 mappe sul telefono</span></div>
      <div class="tile" onclick="lmGo('#/info')"><i>ℹ️</i><b>Guida e installazione</b><span>Come usarla · modalità notte</span></div></div>
      <div class="card" style="margin-top:12px"><b>♻️ Aggiornamenti a vita</b><p style="margin:4px 0 0;font-size:14px;color:var(--ink2)">Quando aggiungiamo esami o calcolatori li vedi qui in automatico, senza fare niente.</p></div>` + fine();
  }
  window.lmPrefetch = async () => {
    const el = $('#pf'); let k = 0;
    try { const c = await caches.open('lm-maps-v1'); for (let i = 1; i <= 150; i++) { const u = '../labmap/mappe/' + String(i).padStart(3, '0') + '.webp'; if (!(await c.match(u))) { const r = await fetch(u); if (r.ok) await c.put(u, r); } k++; if (el) el.textContent = `Scaricamento… ${k}/150`; } if (el) el.textContent = '✅ 150 mappe disponibili offline'; toast('Mappe salvate sul telefono'); }
    catch (e) { if (el) el.textContent = 'Errore: riprova con internet'; }
  };
  function renderInfo() {
    $('#view').innerHTML = `<h2 style="margin:4px 0 12px">ℹ️ Come usare LabMap</h2>
      <div class="card"><b>1. Cerca</b><p style="margin:4px 0 0">Scrivi 2–3 lettere o la sigla del referto (K, Hb, ALT, INR…).</p></div>
      <div class="card"><b>2. Semaforo</b><p style="margin:4px 0 0">Dentro l’esame scrivi il valore: 🔴 critico (avvisa subito), 🟡 fuori intervallo, 🟢 normale.</p></div>
      <div class="card"><b>3. Installala</b><p style="margin:4px 0 0"><b>iPhone:</b> Safari → tasto Condividi → “Aggiungi alla schermata Home”.<br><b>Android:</b> Chrome → ⋮ → “Installa app”.<br>Dopo averla aperta una volta funziona anche senza internet.</p></div>
      <div class="card"><b>🌙 Modalità notte</b><p style="margin:4px 0 8px">Per consultarla di notte senza abbagliarti.</p><button class="btn alt" onclick="lmDark()">Attiva / disattiva</button></div>
      <div class="card"><b>Assistenza</b><p style="margin:4px 0 0">Scrivici a <a href="mailto:emilly.support@gmail.com">emilly.support@gmail.com</a></p></div>` + fine();
  }
  function fine() { return '<div class="fine">LabMap ' + (PRO ? 'Pro' : 'Lite') + ' · Clinica Digital · Digital Kallvex, Lima (Perù)<br>Strumento di studio: non sostituisce le linee guida ufficiali, i protocolli del reparto né il giudizio clinico.</div>'; }

  // ---------- installazione
  let deferred = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (!location.hash || location.hash === '#/') renderList(); });
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  function installCard() {
    if (standalone() || LS.get('noinst', false)) return '';
    const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
    return `<div class="install"><b>📲 Installa LabMap sul telefono</b><p>${ios ? 'In Safari tocca <b>Condividi</b> (il quadrato con la freccia) → <b>“Aggiungi alla schermata Home”</b>.' : 'Così la apri con un tocco, anche senza internet.'}</p>${!ios && deferred ? '<button class="btn" id="inst">Installa adesso</button>' : ''}<div style="text-align:right;margin-top:6px"><a href="javascript:void 0" id="noinst" style="color:#fff;font-size:12px">Non mostrare più</a></div></div>`;
  }
  function bindInstall() {
    const b = $('#inst'); if (b) b.onclick = async () => { deferred.prompt(); await deferred.userChoice; deferred = null; renderList(); };
    const n = $('#noinst'); if (n) n.onclick = () => { LS.set('noinst', true); renderList(); };
  }

  // ---------- avvio
  document.addEventListener('DOMContentLoaded', () => {
    $('#q').oninput = () => { if (location.hash && location.hash !== '#/') go('#/'); else renderList(); };
    $('#zoom button').onclick = () => $('#zoom').style.display = 'none';
    const tabs = PRO ? [['cerca', '🔍', 'Cerca', '#/'], ['calc', '🧮', 'Calcoli', '#/calc'], ['flash', '🃏', 'Flashcard', '#/flash'], ['tools', '🧰', 'Strumenti', '#/tools'], ['fav', '⭐', 'Preferiti', '#/fav']]
      : [['cerca', '🔍', 'Cerca', '#/'], ['fav', '⭐', 'Preferiti', '#/fav'], ['sfondi', '📱', 'Sfondi', '#/sfondi'], ['info', 'ℹ️', 'Info', '#/info']];
    $('nav.tabs').innerHTML = tabs.map(([t, i, l, h]) => `<button data-t="${t}" onclick="lmGo('${h}')"><i>${i}</i>${l}</button>`).join('');
    route();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => { });
  });
})();
