/* PediaMap · Clinica Digital — consultazione rapida dei 40 temi del Manuale di Pediatria + calcolatore dosi (Lite / Pro) */
(function () {
  'use strict';
  const PRO = window.PM_EDITION === 'pro';
  const D = window.PM_TEMI, F = window.PM_FARMACI;
  const byId = {}; D.forEach(e => byId[e.id] = e);
  const $ = s => document.querySelector(s);
  const LS = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('pmko_' + k)) ?? d; } catch (e) { return d; } },
    set: (k, v) => localStorage.setItem('pmko_' + k, JSON.stringify(v))
  };
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').normalize('NFC').replace(/[^a-z0-9가-힣 ]/g, ' ');
  const num = v => (v === '' || v == null) ? NaN : parseFloat(String(v).replace(',', '.'));
  const fmt = (n, d = 1) => isFinite(n) ? (Math.round(n * 10 ** d) / 10 ** d).toLocaleString('ko-KR') : '—';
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
  window.pmFav = n => { let f = favs(); f = f.includes(n) ? f.filter(x => x !== n) : [n, ...f]; LS.set('fav', f); toast(f.includes(n) ? '⭐ 즐겨찾기에 추가했어요' : '즐겨찾기에서 뺐어요'); route(); };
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
    return (q ? '' : `<div class="chips"><button class="chip ${cap ? '' : 'on'}" onclick="pmCap('')">40개 주제 전체</button>${caps.map(c => `<button class="chip ${cap === c ? 'on' : ''}" onclick="pmCap('${esc(c)}')">${esc(c)}</button>`).join('')}</div>`)
      + (!q && !cap && fv.length ? `<div class="sec">⭐ 즐겨찾기</div><div class="list">${fv.map(item).join('')}</div><div class="sec">전체 주제</div>` : '')
      + (FL.length ? `<div class="sec">💊 약물</div><div class="list">${FL.map(f => `<div class="item" onclick="lmGo('#/dosi/${f.id}')"><div class="n">💊</div><div class="t"><b>${esc(f.n)}</b><span>${esc(f.cat)}</span></div></div>`).join('')}</div><div class="sec">주제</div>` : '')
      + (L.length ? `<div class="list">${L.map(item).join('')}</div>` : `<div class="empty">“${esc(q)}”에 대한 주제가 없어요.</div>`);
  }
  window.pmCap = c => { LS.set('cap', c); route(); };

  function vTema(id) {
    const e = byId[id]; if (!e) return vHome();
    $('#searchbox').classList.add('hide');
    const note = LS.get('note', {})[id] || '', fav = favs().includes(id);
    const pag = (e.pagine || []).filter(Boolean);
    const pages = []; if (pag.length) for (let p = pag[0]; p <= (pag[1] || pag[0]) && pages.length < 3; p++) pages.push(p);
    return `<div class="det"><button class="back" onclick="history.back()">← 뒤로</button>
<div class="card"><div class="badge">${esc(e.cap)} · 주제 ${e.id}</div><h1>${esc(e.titolo)}</h1><p style="color:var(--ink2);margin:6px 0 0">${esc(e.sottotitolo || '')}</p>
<div style="margin-top:12px"><button class="btn alt" onclick="pmFav(${id})">${fav ? '⭐ 즐겨찾기됨' : '☆ 즐겨찾기에 추가'}</button></div></div>
<div class="card"><div class="light l-red"><i></i>기다릴 수 없는 신호</div>${ul(e.rosso)}<div class="light l-yel"><i></i>다시 확인할 신호</div>${ul(e.giallo)}</div>
<div class="card"><h3>정의</h3><p>${esc(e.definizione)}</p><h3>임상 양상</h3>${ul(e.quadro)}</div>
<div class="card"><h3>처치</h3>${ul(e.condotta)}<h3>처방과 검사</h3>${ul(e.prescrizione)}<p class="fine">용량은 계산기 💊를 사용하고, 제품 허가사항과 소속 기관 프로토콜을 항상 확인하세요.</p></div>
<div class="box b-imp"><b>💎 임상 팁</b>${esc(e.perla)}</div>
<div class="box" style="background:var(--grnbg)"><b>👨‍👩‍👧 보호자에게 설명하기</b>${esc(e.genitori)}</div>
${PRO && pages.length ? `<div class="card map"><h3>매뉴얼 페이지</h3>${pages.map(p => `<img loading="lazy" src="../pediamap/pagine/${String(p).padStart(3, '0')}.webp" alt="페이지 ${p}" onclick="pmZoom(this.src)">`).join('')}<p class="fine">페이지를 누르면 커져요.</p></div>` : ''}
${PRO ? `<div class="card"><h3>📝 내 메모</h3><textarea class="note" placeholder="이 주제에 대한 메모를 적어 보세요…" oninput="pmNote(${id},this.value)">${esc(note)}</textarea></div>` : ''}
</div>`;
  }
  window.pmZoom = s => { const z = $('#zoom'); z.querySelector('img').src = s; z.classList.add('on'); };

  // ---------- calcolatore
  function calc(f, kg) {
    if (!isFinite(kg) || kg <= 0) return '';
    if (kg > 120) return '<div class="box b-imp">입력한 체중을 확인하세요.</div>';
    if (f.t === 'hs') {
      const d = kg <= 10 ? kg * 100 : kg <= 20 ? 1000 + (kg - 10) * 50 : 1500 + (kg - 20) * 20;
      const h = kg <= 10 ? kg * 4 : kg <= 20 ? 40 + (kg - 10) * 2 : 60 + (kg - 20);
      return `<div class="res"><b>${fmt(Math.min(h, 100), 0)} mL/시간</b>${fmt(Math.min(d, 2400), 0)} mL / 24시간<br><small>처음 10 kg은 4 mL/kg/h + 다음 10 kg은 2 mL/kg/h + 20 kg 초과분은 1 mL/kg/h (최대 100 mL/h)</small></div>`;
    }
    if (f.t === 'puff') {
      const p = Math.max(2, Math.min(10, Math.round(kg / 2)));
      return `<div class="res"><b>${p} puff</b>100 µg, 스페이서 사용<br><small>${esc(f.fr)}</small></div>`;
    }
    if (f.t === 'mlkg') {
      const ml = Math.min(kg * f.ml, f.max);
      return `<div class="res"><b>${fmt(ml, 0)} mL</b><small>${f.ml} mL/kg × ${fmt(kg)} kg${kg * f.ml > f.max ? ' (최대 ' + f.max + ' mL로 제한)' : ''} · ${esc(f.fr)}</small></div>`;
    }
    let mg, form;
    if (f.t === 'die') { const tot = kg * f.mg; mg = tot / f.div; form = `${f.mg} mg/kg/일 × ${fmt(kg)} kg = ${fmt(tot, 0)} mg/일 ÷ ${f.div} = ${fmt(mg, 1)} mg/회`; }
    else { mg = kg * f.mg; form = `${f.mg} mg/kg × ${fmt(kg)} kg = ${fmt(mg, 2)} mg`; }
    const capped = mg > f.max; if (capped) mg = f.max;
    const dd = mg < 1 ? 2 : mg < 10 ? 1 : 0;
    return `<div class="res"><b>${fmt(mg, dd)} mg / 1회</b>${esc(f.fr)}<br><small>${esc(form)}${capped ? ' → 최대 용량 ' + fmt(f.max, 2) + ' mg으로 제한' : ''} · ${esc(f.maxDie || '')}</small></div>`
      + (f.forms || []).map(x => `<div class="item" style="cursor:default"><div class="n">mL</div><div class="t"><b>${fmt(mg / x.c, 2)} mL</b><span>${esc(x.l)}</span></div></div>`).join('');
  }
  function vDosi(id) {
    $('#searchbox').classList.add('hide');
    const kg = LS.get('kg', ''), sel = id || LS.get('farmaco', 'paracetamolo'); const f = F.find(x => x.id === sel) || F[0];
    const cats = [...new Set(F.map(x => x.cat))];
    return `<div class="card"><h1 style="font-size:24px">💊 용량 계산기</h1>
<div class="f"><label>아이 체중 (kg)</label><input id="kg" type="number" inputmode="decimal" step="0.1" min="0" value="${esc(kg)}" oninput="pmKg(this.value)" placeholder="예: 14"></div>
<div class="f"><label>약물</label><select onchange="pmF(this.value)">${cats.map(c => `<optgroup label="${esc(c)}">${F.filter(x => x.cat === c).map(x => `<option value="${x.id}" ${x.id === f.id ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</optgroup>`).join('')}</select></div>
<div id="out">${calc(f, num(kg))}</div>${f.nota ? `<div class="box b-imp" style="margin-top:10px"><b>⚠️ 주의</b>${esc(f.nota)}</div>` : ''}</div>
<p class="fine">학습과 당직 보조용 계산 도구입니다. 용량은 제품 허가사항, 아이의 나이, 신장·간 기능, 소속 기관 프로토콜과 항상 대조해 확인하세요.</p>`;
  }
  window.pmKg = v => { LS.set('kg', v); const f = F.find(x => x.id === LS.get('farmaco', 'paracetamolo')) || F[0]; $('#out').innerHTML = calc(f, num(v)); };
  window.pmF = id => { LS.set('farmaco', id); route(); };

  // ---------- Pro: turno di guardia + flashcard
  function vGuardia() {
    $('#searchbox').classList.add('hide');
    return `<div class="card"><h1 style="font-size:24px">🚨 당직 모드</h1><p style="color:var(--ink2)">주제별 소아 위험 신호: 무엇을 기다리면 안 되는지, 언제 바로 의뢰해야 하는지.</p></div>`
      + caps.map(c => `<div class="sec">${esc(c)}</div>` + D.filter(e => e.cap === c).map(e => `<div class="card" onclick="lmGo('#/t/${e.id}')" style="cursor:pointer"><b>${esc(e.titolo)}</b><div class="light l-red" style="margin-top:8px"><i></i>바로 의뢰할 때</div>${ul(e.rosso)}</div>`).join('')).join('');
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
    return `<div class="card"><h1 style="font-size:24px">🃏 플래시카드</h1><p style="color:var(--ink2)">40개 주제 카드 ${CARDS.length}장 · 외운 카드 ${known}장. 틀린 카드는 더 자주 나와요.</p></div>
<div class="fc" id="fc" onclick="this.classList.toggle('flip')"><div class="in"><div class="fa"><small>${esc(cur.t)}</small>${esc(cur.d)}<small style="margin-top:14px">눌러서 뒤집기</small></div><div class="fb"><small>답</small>${esc(cur.r)}</div></div></div>
<div class="two"><button class="btn alt" onclick="pmAns(0)">❌ 다시 보기</button><button class="btn" onclick="pmAns(1)">✅ 알아요</button></div>`;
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
    return `<div class="card"><h1 style="font-size:24px">📲 휴대폰 배경화면</h1><p style="color:var(--ink2)">배경화면을 눌러 길게 누른 뒤 저장하고, 잠금 화면으로 설정하세요.</p>
<div class="grid">${[1, 2, 3, 4, 5, 6].map(i => `<a class="tile" href="../pediamap-ko/sfondi/${n}-${i}.png" target="_blank" download><img src="../pediamap-ko/sfondi/${n}-${i}.png" alt="" style="width:100%;border-radius:12px"></a>`).join('')}</div></div>
${PRO ? `<div class="card"><h3>🗂️ 포켓 카드</h3><p>용량과 위험 신호를 담은 명찰 크기 카드 8장은 이메일로 받은 PDF에 있어요. 출력해서 코팅해 쓰세요.</p></div>
<div class="card"><h3>♻️ 업데이트</h3><p>주제나 약물이 추가되면 앱이 자동으로 업데이트돼요. 가끔 인터넷에 연결해 열어 주세요.</p></div>` : ''}
<div class="card"><h3>📱 앱 설치하기</h3><p><b>iPhone:</b> Safari → 공유 → “홈 화면에 추가”.<br><b>Android:</b> Chrome → 메뉴 ⋮ → “앱 설치”.</p><p>한 번 열고 나면 인터넷 없이도 작동해요.</p></div>
<p class="fine">PediaMap은 학습·참고용 도구입니다. 공식 진료지침, 기관 프로토콜, 의약품 허가사항, 임상적 판단을 대신하지 않습니다. 문의: emilly.support@gmail.com</p>`;
  }

  // ---------- router
  const TABS = PRO ? [['home', '🔍', '주제', '#/'], ['dosi', '💊', '용량', '#/dosi'], ['guardia', '🚨', '당직', '#/guardia'], ['flash', '🃏', '카드', '#/flash'], ['altro', '⋯', '더보기', '#/altro']]
    : [['home', '🔍', '주제', '#/'], ['dosi', '💊', '용량', '#/dosi'], ['altro', '📲', '배경화면', '#/altro']];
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
