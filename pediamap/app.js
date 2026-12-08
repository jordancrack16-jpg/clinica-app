/* PediaMap · Clinica Digital — consultazione rapida dei 40 temi del Manuale di Pediatria + calcolatore dosi (Lite / Pro) */
(function () {
  'use strict';
  const PRO = window.PM_EDITION === 'pro';
  const D = window.PM_TEMI, F = window.PM_FARMACI;
  const byId = {}; D.forEach(e => byId[e.id] = e);
  const $ = s => document.querySelector(s);
  const LS = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('pm_' + k)) ?? d; } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('pm_' + k, JSON.stringify(v))
  };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ');
  const num = v => (v === '' || v == null) ? NaN : parseFloat(String(v).replace(',', '.'));
  const fmt = (n, d = 1) => isFinite(n) ? (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('it-IT') : '—';
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); setTimeout(() => t.classList.remove('on'), 1800); };
  const ul = a => '<ul>' + (a || []).map(x => `<li>${esc(x)}</li>`).join('') + '</ul>';

  if (LS.get('dark', false)) document.documentElement.classList.add('dark');
  window.lmDark = () => { const on = document.documentElement.classList.toggle('dark'); LS.set('dark', on); };

  // ---------- ricerca
  D.forEach(e => { e._k = norm([e.titolo, e.sottotitolo, e.cap, (e.sinonimi || []).join(' '), e.definizione].join(' ')); e._t = norm(e.titolo); });
  F.forEach(f => { f._k = norm(f.n + ' ' + f.cat + ' ' + (f.nota || '')); });
  function search(q) {
    q = norm(q).trim(); if (!q) return D;
    const w = q.split(/\s+/);
    return D.map(e => [(e._t.startsWith(q) ? 60 : 0) + (e._t.includes(q) ? 30 : 0) + (w.every(x => e._k.includes(x)) ? 20 : 0), e])
      .filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }
  const caps = [...new Set(D.map(e => e.cap))];

  // ---------- preferiti e note
  const favs = () => LS.get('fav', []);
  window.pmFav = n => { let f = favs(); f = f.includes(n) ? f.filter(x => x !== n) : [n, ...f]; LS.set('fav', f); toast(f.includes(n) ? '⭐ Aggiunto ai preferiti' : 'Tolto dai preferiti'); route(); };
  window.pmNote = (n, v) => { const o = LS.get('note', {}); o[n] = v; LS.set('note', o); };
  window.lmGo = h => { location.hash = h; };

  // ---------- viste
  function item(e) {
    return `<div class="item" onclick="lmGo('#/t/${e.id}')"><div class="n">${e.id}</div><div class="t"><b>${esc(e.titolo)}</b><span>${esc(e.sottotitolo || e.cap)}</span></div>${favs().includes(e.id) ? '<div class="star">⭐</div>' : ''}</div>`;
  }
  function vHome() {
    $('#searchbox').classList.remove('hide');
    const q = $('#q').value, cap = LS.get('cap', '');
    let L = search(q); if (!q && cap) L = L.filter(e => e.cap === cap);
    const fq = norm(q).trim(), FL = fq ? F.filter(f => f._k.includes(fq)) : [];
    const fv = favs().map(n => byId[n]).filter(Boolean);
    return (q ? '' : `<div class="chips"><button class="chip ${cap ? '' : 'on'}" onclick="pmCap('')">Tutti i 40 temi</button>${caps.map(c => `<button class="chip ${cap === c ? 'on' : ''}" onclick="pmCap('${esc(c)}')">${esc(c)}</button>`).join('')}</div>`)
      + (!q && !cap && fv.length ? `<div class="sec">⭐ Preferiti</div><div class="list">${fv.map(item).join('')}</div><div class="sec">Tutti i temi</div>` : '')
      + (FL.length ? `<div class="sec">💊 Farmaci</div><div class="list">${FL.map(f => `<div class="item" onclick="lmGo('#/dosi/${f.id}')"><div class="n">💊</div><div class="t"><b>${esc(f.n)}</b><span>${esc(f.cat)}</span></div></div>`).join('')}</div><div class="sec">Temi</div>` : '')
      + (L.length ? `<div class="list">${L.map(item).join('')}</div>` : `<div class="empty">Nessun tema trovato per “${esc(q)}”.</div>`);
  }
  window.pmCap = c => { LS.set('cap', c); route(); };

  function vTema(id) {
    const e = byId[id]; if (!e) return vHome();
    $('#searchbox').classList.add('hide');
    const note = LS.get('note', {})[id] || '', fav = favs().includes(id);
    const pag = (e.pagine || []).filter(Boolean);
    const pages = []; if (pag.length) for (let p = pag[0]; p <= (pag[1] || pag[0]) && pages.length < 3; p++) pages.push(p);
    return `<div class="det"><button class="back" onclick="history.back()">← Indietro</button>
<div class="card"><div class="badge">${esc(e.cap)} · Tema ${e.id}</div><h1>${esc(e.titolo)}</h1><p style="color:var(--ink2);margin:6px 0 0">${esc(e.sottotitolo || '')}</p>
<div style="margin-top:12px"><button class="btn alt" onclick="pmFav(${id})">${fav ? '⭐ Nei preferiti' : '☆ Aggiungi ai preferiti'}</button></div></div>
<div class="card"><div class="light l-red"><i></i>Non può aspettare</div>${ul(e.rosso)}<div class="light l-yel"><i></i>Da ricontrollare</div>${ul(e.giallo)}</div>
<div class="card"><h3>Definizione</h3><p>${esc(e.definizione)}</p><h3>Quadro clinico</h3>${ul(e.quadro)}</div>
<div class="card"><h3>Condotta</h3>${ul(e.condotta)}<h3>Prescrizione ed esami</h3>${ul(e.prescrizione)}<p class="fine">Per le dosi usa il calcolatore 💊 e verifica sempre la scheda tecnica e il protocollo del tuo reparto.</p></div>
<div class="box b-imp"><b>💎 Perla clinica</b>${esc(e.perla)}</div>
<div class="box" style="background:var(--grnbg)"><b>👨‍👩‍👧 Cosa dire ai genitori</b>${esc(e.genitori)}</div>
${PRO && pages.length ? `<div class="card map"><h3>La scheda del manuale</h3>${pages.map(p => `<img loading="lazy" src="../pediamap/pagine/${String(p).padStart(3, '0')}.webp" alt="Pagina ${p}" onclick="pmZoom(this.src)">`).join('')}<p class="fine">Tocca la pagina per ingrandirla.</p></div>` : ''}
${PRO ? `<div class="card"><h3>📝 Le mie note</h3><textarea class="note" placeholder="Scrivi qui i tuoi appunti su questo tema…" oninput="pmNote(${id},this.value)">${esc(note)}</textarea></div>` : ''}
</div>`;
  }
  window.pmZoom = s => { const z = $('#zoom'); z.querySelector('img').src = s; z.classList.add('on'); };

  // ---------- calcolatore
  function calc(f, kg) {
    if (!isFinite(kg) || kg <= 0) return '';
    if (kg > 120) return '<div class="box b-imp">Controlla il peso inserito.</div>';
    if (f.t === 'hs') {
      const d = kg <= 10 ? kg * 100 : kg <= 20 ? 1000 + (kg - 10) * 50 : 1500 + (kg - 20) * 20;
      const h = kg <= 10 ? kg * 4 : kg <= 20 ? 40 + (kg - 10) * 2 : 60 + (kg - 20);
      return `<div class="res"><b>${fmt(Math.min(h, 100), 0)} mL/ora</b>${fmt(Math.min(d, 2400), 0)} mL nelle 24 ore<br><small>4 mL/kg/h per i primi 10 kg + 2 mL/kg/h per i successivi 10 + 1 mL/kg/h oltre i 20 kg (max 100 mL/h)</small></div>`;
    }
    if (f.t === 'puff') {
      const p = Math.max(2, Math.min(10, Math.round(kg / 2)));
      return `<div class="res"><b>${p} puff</b>da 100 µg con distanziatore<br><small>${esc(f.fr)}</small></div>`;
    }
    if (f.t === 'mlkg') {
      const ml = Math.min(kg * f.ml, f.max);
      return `<div class="res"><b>${fmt(ml, 0)} mL</b><small>${f.ml} mL/kg × ${fmt(kg)} kg${kg * f.ml > f.max ? ' (limitato al massimo di ' + f.max + ' mL)' : ''} · ${esc(f.fr)}</small></div>`;
    }
    let mg, form;
    if (f.t === 'die') { const tot = kg * f.mg; mg = tot / f.div; form = `${f.mg} mg/kg/die × ${fmt(kg)} kg = ${fmt(tot, 0)} mg al giorno ÷ ${f.div} = ${fmt(mg, 1)} mg per dose`; }
    else { mg = kg * f.mg; form = `${f.mg} mg/kg × ${fmt(kg)} kg = ${fmt(mg, 2)} mg`; }
    const capped = mg > f.max; if (capped) mg = f.max;
    const dd = mg < 1 ? 2 : mg < 10 ? 1 : 0;
    return `<div class="res"><b>${fmt(mg, dd)} mg per dose</b>${esc(f.fr)}<br><small>${esc(form)}${capped ? ' → limitato alla dose massima di ' + fmt(f.max, 2) + ' mg' : ''} · ${esc(f.maxDie || '')}</small></div>`
      + (f.forms || []).map(x => `<div class="item" style="cursor:default"><div class="n">mL</div><div class="t"><b>${fmt(mg / x.c, 2)} mL</b><span>${esc(x.l)}</span></div></div>`).join('');
  }
  function vDosi(id) {
    $('#searchbox').classList.add('hide');
    const kg = LS.get('kg', ''), sel = id || LS.get('farmaco', 'paracetamolo'); const f = F.find(x => x.id === sel) || F[0];
    const cats = [...new Set(F.map(x => x.cat))];
    return `<div class="card"><h1 style="font-size:24px">💊 Calcolatore dosi</h1>
<div class="f"><label>Peso del bambino (kg)</label><input id="kg" type="number" inputmode="decimal" step="0.1" min="0" value="${esc(kg)}" oninput="pmKg(this.value)" placeholder="es. 14"></div>
<div class="f"><label>Farmaco</label><select onchange="pmF(this.value)">${cats.map(c => `<optgroup label="${esc(c)}">${F.filter(x => x.cat === c).map(x => `<option value="${x.id}" ${x.id === f.id ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select></div>
<div id="out">${calc(f, num(kg))}</div>${f.nota ? `<div class="box b-imp" style="margin-top:10px"><b>⚠️ Attenzione</b>${esc(f.nota)}</div>` : ''}</div>
<p class="fine">Strumento di calcolo per lo studio e il supporto al turno: la dose va sempre verificata con la scheda tecnica, l’età del bambino, la funzione renale/epatica e i protocolli del tuo reparto.</p>`;
  }
  window.pmKg = v => { LS.set('kg', v); const f = F.find(x => x.id === LS.get('farmaco', 'paracetamolo')) || F[0]; $('#out').innerHTML = calc(f, num(v)); };
  window.pmF = id => { LS.set('farmaco', id); route(); };

  // ---------- Pro: turno di guardia + flashcard
  function vGuardia() {
    $('#searchbox').classList.add('hide');
    return `<div class="card"><h1 style="font-size:24px">🚨 Turno di guardia</h1><p style="color:var(--ink2)">I segni di allarme pediatrici, tema per tema: cosa non può aspettare e quando inviare subito il bambino.</p></div>`
      + caps.map(c => `<div class="sec">${esc(c)}</div>` + D.filter(e => e.cap === c).map(e => `<div class="card" onclick="lmGo('#/t/${e.id}')" style="cursor:pointer"><b>${esc(e.titolo)}</b><div class="light l-red" style="margin-top:8px"><i></i>Invia subito se</div>${ul(e.rosso)}</div>`).join('')).join('');
  }
  const CARDS = []; D.forEach(e => (e.flashcard || []).forEach((c, i) => CARDS.push({ k: e.id + '-' + i, t: e.titolo, d: c.d, r: c.r })));
  function nextCard() {
    const s = LS.get('fc', {}), now = Date.now();
    const due = CARDS.filter(c => !s[c.k] || s[c.k].due <= now);
    const pool = due.length ? due : CARDS;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  let cur = null;
  function vFlash() {
    $('#searchbox').classList.add('hide');
    cur = nextCard(); const s = LS.get('fc', {}), known = Object.values(s).filter(x => x.box >= 3).length;
    return `<div class="card"><h1 style="font-size:24px">🃏 Flashcard</h1><p style="color:var(--ink2)">${CARDS.length} carte sui 40 temi · ${known} già memorizzate. Ripeti più spesso quelle che sbagli.</p></div>
<div class="fc" id="fc" onclick="this.classList.toggle('flip')"><div class="in"><div class="fa"><small>${esc(cur.t)}</small>${esc(cur.d)}<small style="margin-top:14px">Tocca per girare</small></div><div class="fb"><small>Risposta</small>${esc(cur.r)}</div></div></div>
<div class="two"><button class="btn alt" onclick="pmAns(0)">❌ Da ripassare</button><button class="btn" onclick="pmAns(1)">✅ La so</button></div>`;
  }
  window.pmAns = ok => {
    const s = LS.get('fc', {}), c = s[cur.k] || { box: 0 };
    c.box = ok ? Math.min(c.box + 1, 5) : 0;
    c.due = Date.now() + (ok ? [1, 1, 3, 7, 14, 30][c.box] * 864e5 : 6e4);
    s[cur.k] = c; LS.set('fc', s); route();
  };

  // ---------- altro: sfondi, schede, info
  function vAltro() {
    $('#searchbox').classList.add('hide');
    const n = PRO ? 'dosi' : 'allarme';
    return `<div class="card"><h1 style="font-size:24px">📲 Sfondi per il telefono</h1><p style="color:var(--ink2)">Tocca uno sfondo, tienilo premuto e salvalo. Poi impostalo come schermata di blocco.</p>
<div class="grid">${[1, 2, 3, 4, 5, 6].map(i => `<a class="tile" href="../pediamap/sfondi/${n}-${i}.png" target="_blank" download><img src="../pediamap/sfondi/${n}-${i}.png" alt="" style="width:100%;border-radius:12px"></a>`).join('')}</div></div>
${PRO ? `<div class="card"><h3>🗂️ Schede tascabili</h3><p>Le 8 schede formato badge con dosi e segni di allarme: le trovi in PDF nella tua area clienti Kivora, pronte da stampare e plastificare.</p></div>
<div class="card"><h3>♻️ Aggiornamenti</h3><p>L’app si aggiorna da sola quando aggiungiamo temi, farmaci o novità: basta aprirla con internet ogni tanto.</p></div>` : ''}
<div class="card"><h3>📱 Installa l’app</h3><p><b>iPhone:</b> Safari → Condividi → “Aggiungi alla schermata Home”.<br><b>Android:</b> Chrome → menu ⋮ → “Installa app”.</p><p>Dopo la prima apertura funziona anche senza internet.</p></div>
<p class="fine">PediaMap è uno strumento di studio e consultazione. Non sostituisce le linee guida ufficiali, i protocolli del tuo reparto, la scheda tecnica dei farmaci né il giudizio clinico. Assistenza: emilly.support@gmail.com</p>`;
  }

  // ---------- router
  const TABS = PRO ? [['home', '🔍', 'Temi', '#/'], ['dosi', '💊', 'Dosi', '#/dosi'], ['guardia', '🚨', 'Guardia', '#/guardia'], ['flash', '🃏', 'Flashcard', '#/flash'], ['altro', '⋯', 'Altro', '#/altro']]
    : [['home', '🔍', 'Temi', '#/'], ['dosi', '💊', 'Dosi', '#/dosi'], ['altro', '📲', 'Sfondi', '#/altro']];
  $('nav.tabs').innerHTML = TABS.map(([t, i, l, h]) => `<button data-t="${t}" onclick="lmGo('${h}')"><i>${i}</i>${l}</button>`).join('');
  function route() {
    const h = location.hash.replace(/^#\/?/, '').split('/');
    let html, tab = 'home';
    if (h[0] === 't') html = vTema(+h[1]);
    else if (h[0] === 'dosi') { html = vDosi(h[1]); tab = 'dosi'; if (h[1]) LS.set('farmaco', h[1]); }
    else if (h[0] === 'guardia' && PRO) { html = vGuardia(); tab = 'guardia'; }
    else if (h[0] === 'flash' && PRO) { html = vFlash(); tab = 'flash'; }
    else if (h[0] === 'altro') { html = vAltro(); tab = 'altro'; }
    else html = vHome();
    $('#view').innerHTML = html;
    document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
  }
  let tmr; $('#q').addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { if (location.hash && location.hash !== '#/') location.hash = '#/'; else route(); }, 120); });
  $('#zoom').addEventListener('click', () => $('#zoom').classList.remove('on'));
  window.addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
  route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('../sw.js').catch(() => {});
})();
