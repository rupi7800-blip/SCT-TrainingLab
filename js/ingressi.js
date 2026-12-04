/* S.C.T. TrainingLab — Ingressi prepagati
   Per chi non paga la quota mensile ma un numero di ingressi acquistati in anticipo.
   Ogni persona ha dei MOVIMENTI: acquisti (quanti ingressi, a che prezzo, quando) e ingressi
   effettuati (uno per ogni ingresso spuntato). Ingressi rimasti = acquistati − effettuati.
   L'iscritto riceve un avviso quando ne mancano due, ne manca uno e quando sono terminati. */
(function () {
  'use strict';

  window.Ingressi = function (U) {
    const { S, esc, ic, toast, toastAzione, run, modal, confirmBox, today, fmt, fmtLong, nomeMese } = U;
    const FRASE = 'Ricorda di rinnovare i tuoi ingressi!';
    const VUOTO = [];
    const CONTO_VUOTO = Object.freeze({ acq: [], usi: [], totale: 0, usati: 0, rimasti: 0, spesa: 0, attivo: false, dal: null });

    const isAdmin = () => !!S.sess && S.sess.role === 'admin' && !S.sess.anteprima;
    const euro = n => n === null || n === undefined || n === '' ? '—' : '€ ' + Number(n).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const nomeDi = i => ((i.cognome ? i.cognome + ' ' : '') + i.nome).trim();
    const iscritto = id => ((S.d && S.d.iscritti) || []).find(x => String(x.id) === String(id));
    const ord = (a, b) => ((a.data || '') + (a.creato || '')).localeCompare((b.data || '') + (b.creato || ''));
    // date degli ingressi: "mar 2 dic" (con l'anno se non è quello corrente) e versione lunga "Martedì 2 dicembre 2025"
    const MB = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'], GB = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
    function dataBreve(s) {
      const [y, m, d] = String(s).slice(0, 10).split('-').map(Number), dt = new Date(y, m - 1, d);
      return GB[dt.getDay()] + ' ' + d + ' ' + MB[m - 1] + (y !== new Date().getFullYear() ? ' ' + y : '');
    }
    const dataLunga = s => fmtLong(s) + (Number(String(s).slice(0, 4)) !== new Date().getFullYear() ? ' ' + String(s).slice(0, 4) : '');
    // ultime date in cui è stato usato un ingresso (le più recenti per prime)
    function ultimi(c, n) {
      if (!c.usi.length) return '<p class="ing-date"><small>Nessun ingresso ancora segnato</small></p>';
      const l = c.usi.slice(-n).reverse();
      return '<p class="ing-date"><small>Ultimi ingressi</small>' + l.map((m, k) => '<span class="ing-dt' + (k === 0 ? ' last' : '') + '">' + esc(dataBreve(m.data)) + '</span>').join('') +
        (c.usi.length > n ? '<span class="ing-more">+' + (c.usi.length - n) + '</span>' : '') + '</p>';
    }
    const rimTxt = r => r <= 0 ? 'terminati' : r + (r === 1 ? ' rimasto' : ' rimasti');

    /* ------------------------------------------------------------- conti */
    function calcola(lista) {
      const acq = lista.filter(x => x.tipo === 'acquisto').sort(ord), usi = lista.filter(x => x.tipo === 'uso').sort(ord);
      const totale = acq.reduce((t, x) => t + (Number(x.quantita) || 0), 0), usati = usi.length;
      return { acq, usi, totale, usati, rimasti: totale - usati, spesa: acq.reduce((t, x) => t + (Number(x.prezzo) || 0), 0),
        attivo: acq.length > 0, dal: acq.length ? String(acq[0].data).slice(0, 7) : null };
    }
    // calcolati una volta per ogni caricamento dei dati (S.d.ingressi è un array nuovo a ogni lettura)
    let _arr = null, _conti = null;
    function contoDi(id) {
      const arr = (S.d && S.d.ingressi) || VUOTO;
      if (_arr !== arr || !_conti) {
        _arr = arr; _conti = new Map();
        arr.forEach(m => { const k = String(m.iscritto_id); if (!_conti.has(k)) _conti.set(k, []); _conti.get(k).push(m); });
        _conti.forEach((lista, k) => _conti.set(k, calcola(lista)));
      }
      return _conti.get(String(id)) || CONTO_VUOTO;
    }
    const isIngressi = i => !!i && contoDi(i.id).attivo;
    const dal = i => { const c = i ? contoDi(i.id) : CONTO_VUOTO; return c.attivo ? c.dal : null; };   // mese da cui non paga più la quota mensile
    const livello = r => r <= 0 ? 'end' : r <= 2 ? 'warn' : 'ok';
    // per il semaforo "Q" dell'elenco iscritti
    function stato(i) {
      const l = livello(contoDi(i.id).rimasti);
      return { c: l === 'end' ? 'red' : l === 'warn' ? 'yellow' : 'green', t: 'A ingressi · ' + rimTxt(contoDi(i.id).rimasti) };
    }

    /* --------------------------------------------- avvisi per l'iscritto */
    // ne mancano due · ne manca uno · terminati, sempre con la frase di rinnovo
    function problemi(i) {
      const c = i ? contoDi(i.id) : CONTO_VUOTO;
      if (!c.attivo) return [];
      if (c.rimasti === 2) return [{ c: 'yellow', t: 'Ti mancano 2 ingressi.', d: FRASE }];
      if (c.rimasti === 1) return [{ c: 'yellow', t: 'Ti manca 1 ingresso.', d: FRASE }];
      if (c.rimasti <= 0) return [{ c: 'red', t: 'Ingressi terminati.', d: FRASE }];
      return [];
    }
    const LK = 'sct-ing-letti';
    function lettiLocali() { try { return JSON.parse(localStorage.getItem(LK)) || []; } catch (e) { return []; } }
    function segnaLetti(ids) { try { localStorage.setItem(LK, JSON.stringify(Array.from(new Set(lettiLocali().concat(ids))).slice(-200))); } catch (e) { /* niente memoria */ } }
    const eVirtuale = id => String(id).indexOf('ING:') === 0;
    // avvisi "virtuali": calcolati dal telefono dell'iscritto, nessuna tabella in più; l'id cambia a ogni rinnovo
    function avvisi(i) {
      const p = problemi(i)[0]; if (!p) return [];
      const c = contoDi(i.id), ultimo = c.usi.length ? c.usi[c.usi.length - 1] : c.acq[c.acq.length - 1];
      const id = 'ING:' + i.id + ':' + Math.max(c.rimasti, 0) + ':' + ultimo.id;   // cambia a ogni nuovo movimento: dopo un rinnovo l'avviso torna nuovo
      return [{ id, destinatario_iscritto: i.id, iscritto_id: i.id, tipo: 'ingressi', titolo: p.t.replace(/\.$/, ''), testo: p.d,
        creato: ultimo.creato || (ultimo.data + 'T00:00:00Z'), letto: lettiLocali().indexOf(id) >= 0 }];
    }

    /* ----------------------------------------------------------- pallini */
    // i pallini mostrano i pacchetti in corso (dal primo non ancora esaurito): pieno = usato
    function pallini(c) {
      if (!c.acq.length) return '';
      let cum = 0, k = -1, prima = 0;
      for (let n = 0; n < c.acq.length; n++) { const q = Number(c.acq[n].quantita) || 0; if (cum + q > c.usati) { k = n; prima = cum; break; } cum += q; }
      if (k < 0) { k = c.acq.length - 1; prima = c.totale - (Number(c.acq[k].quantita) || 0); }
      let tot = 0; for (let n = k; n < c.acq.length; n++) tot += Number(c.acq[n].quantita) || 0;
      const usati = Math.max(0, Math.min(tot, c.usati - prima)), extra = Math.max(0, c.usati - c.totale);
      const corpo = tot <= 40 ? Array.from({ length: tot }, (_, n) => {
        const u = n < usati ? c.usi[prima + n] : null;
        return '<i class="ing-d' + (u ? ' u' : '') + '"' + (u ? ' title="Ingresso del ' + esc(dataBreve(u.data)) + '"' : '') + '></i>';
      }).join('')
        : '<span class="ing-bar"><i style="width:' + Math.round(usati / tot * 100) + '%"></i></span>';
      return '<div class="ing-dots ' + livello(c.rimasti) + '" role="img" aria-label="' + usati + ' usati su ' + tot + '">' + corpo +
        (extra ? '<span class="ing-extra">+' + extra + ' oltre</span>' : '') + '</div>';
    }

    /* ------------------------------------------------------ vista admin */
    function righe() {
      return U.veri().filter(i => i.attivo !== false).map(i => ({ i, c: contoDi(i.id) })).filter(r => r.c.attivo)
        .sort((a, b) => a.c.rimasti - b.c.rimasti || nomeDi(a.i).localeCompare(nomeDi(b.i)));
    }
    function cardHtml(r) {
      const { i, c } = r, l = livello(c.rimasti), id = esc(i.id);
      return `<article class="card ing-card ${l}">
        <div class="ing-top"><button type="button" class="ing-n" data-ing-det="${id}"><span class="av">${esc(U.iniziali(i))}</span>
          <span class="ing-nt"><b>${esc(nomeDi(i))}</b><small>${c.totale} acquistati · ${c.usati} usati${c.spesa ? ' · ' + esc(euro(c.spesa)) : ''}</small></span></button>
          <span class="ing-cnt ${l}"><b>${Math.max(0, c.rimasti)}</b><small>${c.rimasti === 1 ? 'rimasto' : 'rimasti'}</small></span></div>
        ${pallini(c)}
        ${ultimi(c, 5)}
        <div class="ing-act"><button type="button" class="btn sm primary" data-ing-uso="${id}">✓ Segna ingresso</button>
          <button type="button" class="btn sm ghost" data-ing-acq="${id}">+ Acquisto</button>
          <button type="button" class="btn sm ghost" data-ing-det="${id}">Dettagli ›</button></div>
      </article>`;
    }
    function view() {
      if (!isAdmin()) return '';
      const tutti = righe(), esaur = tutti.filter(r => r.c.rimasti >= 1 && r.c.rimasti <= 2), fin = tutti.filter(r => r.c.rimasti <= 0);
      const f = S.ingFiltro || 'tutti';
      const lista = f === 'rinnovo' ? tutti.filter(r => r.c.rimasti <= 2) : f === 'terminati' ? fin : tutti;
      const chip = (k, t, n) => `<button type="button" class="chip${f === k ? ' on' : ''}" data-ing-filtro="${k}">${t} <b>${n}</b></button>`;
      const off = S.d.ingressiOff ? '<div class="alert-b yellow static">⚠️ <span><b>Funzione non ancora attiva sul database.</b> Va eseguita la parte "v1.12" di supabase-setup.sql (vedi README).</span></div>' : '';
      return U.segIscritti('ingressi') + off + `
        <section class="hello"><h2>Ingressi</h2><p class="muted">Chi paga a ingressi prepagati invece della quota mensile.</p></section>
        ${tutti.length ? `<div class="chips">${chip('tutti', 'Tutti', tutti.length)}${chip('rinnovo', 'Da rinnovare', tutti.filter(r => r.c.rimasti <= 2).length)}${chip('terminati', 'Terminati', fin.length)}</div>` : ''}
        ${lista.length ? lista.map(cardHtml).join('') : `<div class="card pad ing-empty"><p class="muted">${tutti.length ? 'Nessuna persona in questo elenco.' : 'Nessuno a ingressi per ora. Tocca + per aggiungere una persona indicando quanti ingressi ha acquistato e a che prezzo.'}</p>
          ${tutti.length ? '' : `<button type="button" class="btn primary" data-ing-scegli>${ic('plus')} Aggiungi una persona</button>`}</div>`}
        ${tutti.length && (esaur.length || fin.length) ? '<p class="hint">Gli iscritti ricevono un avviso quando ne mancano due, ne manca uno e quando sono terminati.</p>' : ''}
        <button type="button" class="fab" data-ing-scegli aria-label="Aggiungi una persona agli ingressi">${ic('plus')}</button>`;
    }
    function bind(root) {
      if (!root) return;
      const on = (sel, fn) => root.querySelectorAll(sel).forEach(b => { b.onclick = e => { e.stopPropagation(); fn(b); }; });
      on('[data-ing-det]', b => apriDettaglio(b.dataset.ingDet));
      on('[data-ing-uso]', b => segnaUso(b.dataset.ingUso));
      on('[data-ing-acq]', b => formAcquisto({ iscritto_id: b.dataset.ingAcq }));
      on('[data-ing-scegli]', () => formAcquisto({ scegli: true }));
      on('[data-ing-filtro]', b => { S.ingFiltro = S.ingFiltro === b.dataset.ingFiltro ? 'tutti' : b.dataset.ingFiltro; U.render(); });
    }

    /* ----------------------------------------------------------- azioni */
    let _det = null;
    const occupati = new Set();
    async function ricarica() { await U.aggiorna(); U.render(); if (_det) _det.draw(); document.dispatchEvent(new CustomEvent('ingressi-cambiati')); }

    async function segnaUso(id, data) {
      if (!isAdmin() || occupati.has(id)) return;
      const i = iscritto(id); if (!i) return;
      if (contoDi(id).rimasti <= 0 && !await confirmBox('Ingressi terminati', nomeDi(i) + ' non ha più ingressi disponibili. Registrare comunque questo ingresso?', 'Registra')) return;
      occupati.add(id);
      try {
        const r = await run(() => DB.saveIngresso({ iscritto_id: id, tipo: 'uso', data: data || today() }));
        await ricarica();
        toastAzione(nomeDi(i) + ': ingresso segnato · ' + rimTxt(contoDi(id).rimasti), 'Annulla', async () => {
          try { await run(() => DB.deleteIngresso(r.id)); await ricarica(); } catch (e) { /* già segnalato */ }
        });
      } catch (e) { /* già segnalato */ }
      finally { occupati.delete(id); }
    }
    async function eliminaUso(m) {
      if (!isAdmin() || !m) return;
      try {
        await run(() => DB.deleteIngresso(m.id)); await ricarica();
        toastAzione('Ingresso del ' + fmt(m.data) + ' eliminato', 'Annulla', async () => {
          try { await run(() => DB.saveIngresso({ iscritto_id: m.iscritto_id, tipo: 'uso', data: m.data })); await ricarica(); } catch (e) { /* già segnalato */ }
        });
      } catch (e) { /* già segnalato */ }
    }

    /* ------------------------------------------------------ scheda dettaglio */
    function apriDettaglio(id) {
      if (!isAdmin() || !iscritto(id)) return;
      const w = document.createElement('div'); w.className = 'sheet';
      document.body.appendChild(w); document.body.classList.add('noscroll');
      const close = () => { w.remove(); if (_det && _det.w === w) _det = null; if (!document.querySelector('.sheet')) document.body.classList.remove('noscroll'); };
      const draw = () => {
        const i = iscritto(id); if (!i) return close();
        const c = contoDi(id), l = livello(c.rimasti), p = problemi(i)[0];
        w.innerHTML = `<div class="sheet-top"><button class="icbtn" data-x aria-label="Chiudi">${ic('back')}</button><b>Ingressi</b><span style="width:38px"></span></div>
          <div class="sheet-body">
            <div class="sch-head"><span class="av big">${esc(U.iniziali(i))}</span><div><h2>${esc(nomeDi(i))}</h2><p class="muted">${c.attivo ? 'A ingressi dal ' + esc(fmt(c.acq[0].data)) : 'Non ha ingressi'}</p></div></div>
            <section class="card pad ing-big ${l}">
              <div class="ing-top"><div><small class="muted">Ingressi rimasti</small><div class="ing-num ${l}">${Math.max(0, c.rimasti)}</div></div>
                <div class="ing-kv"><span>Acquistati <b>${c.totale}</b></span><span>Effettuati <b>${c.usati}</b></span><span>Spesa totale <b>${esc(euro(c.spesa))}</b></span></div></div>
              ${pallini(c)}
              ${p ? `<p class="ing-msg ${l}">L'iscritto riceve questo avviso: <b>${esc(p.t)}</b> ${esc(p.d)}</p>` : ''}
            </section>
            <div class="card pad ing-uso"><label>Data dell'ingresso<input class="inp" type="date" id="ing-d" value="${today()}" max="${today()}"></label>
              <button type="button" class="btn primary big" data-uso>✓ Segna ingresso</button></div>
            <h3 class="sec-t">Acquisti · ${c.acq.length}</h3>
            ${c.acq.length ? '<ul class="ing-list">' + c.acq.slice().reverse().map(m => `<li><span class="ing-li"><b>${esc(m.quantita)} ingressi · ${esc(euro(m.prezzo))}</b><small>${esc(fmt(m.data))}${m.prezzo != null && Number(m.quantita) ? ' · ' + esc(euro(Number(m.prezzo) / Number(m.quantita))) + ' a ingresso' : ''}${m.note ? ' · ' + esc(m.note) : ''}</small></span>
              <button type="button" class="icbtn" data-edit-acq="${esc(m.id)}" aria-label="Modifica acquisto">${ic('edit')}</button></li>`).join('') + '</ul>' : '<p class="muted small">Nessun acquisto.</p>'}
            <button type="button" class="btn ghost wide" data-acq>+ Nuovo acquisto</button>
            <h3 class="sec-t">Ingressi effettuati · ${c.usati}</h3>
            ${c.usi.length ? '<ul class="ing-list">' + c.usi.map((m, n) => ({ m, n: n + 1 })).reverse().map(x => `<li><span class="ing-num2">${x.n}</span><span class="ing-li"><b>${esc(dataLunga(x.m.data))}</b></span>
              <button type="button" class="icbtn" data-del-uso="${esc(x.m.id)}" aria-label="Elimina ingresso">${ic('trash')}</button></li>`).join('') + '</ul>' : '<p class="muted small">Nessun ingresso ancora segnato.</p>'}
            ${c.attivo ? '<button type="button" class="btn danger-o wide" data-rimuovi>Rimuovi dagli ingressi</button><p class="hint">Cancella acquisti e ingressi di questa persona (lo storico non si recupera): tornerà a pagare la quota mensile.</p>' : ''}
          </div>`;
        w.querySelector('[data-x]').onclick = close;
        w.querySelector('[data-uso]').onclick = () => {
          const d = w.querySelector('#ing-d').value;
          if (!d || d > today()) return toast('La data dell\'ingresso non può essere futura', 'err');
          segnaUso(id, d);
        };
        w.querySelector('[data-acq]').onclick = () => formAcquisto({ iscritto_id: id });
        w.querySelectorAll('[data-edit-acq]').forEach(b => b.onclick = () => formAcquisto({ mov: c.acq.find(x => String(x.id) === b.dataset.editAcq) }));
        w.querySelectorAll('[data-del-uso]').forEach(b => b.onclick = () => eliminaUso(c.usi.find(x => String(x.id) === b.dataset.delUso)));
        const rm = w.querySelector('[data-rimuovi]');
        if (rm) rm.onclick = async () => {
          const mesi = U.mesiSeTornaAMensile(i);
          if (!await confirmBox('Rimuovere dagli ingressi?', nomeDi(i) + ': verranno cancellati ' + c.acq.length + ' acquisti e ' + c.usati + ' ingressi (lo storico non si recupera). Tornerà a pagare la quota mensile' +
            (mesi.length ? ' e risulteranno da pagare ' + mesi.length + (mesi.length === 1 ? ' mese' : ' mesi') + ' (' + mesi.map(nomeMese).join(', ') + '), segnalati anche all\'iscritto: se non è giusto, correggi la Data iscrizione nella scheda o segna i mesi pagati con ✏️ nella griglia.' : '.'), 'Rimuovi')) return;
          const ok = await run(() => DB.deleteIngressiIscritto(id), 'Rimosso dagli ingressi').then(() => true).catch(() => false);
          if (!ok) return;
          close(); await ricarica();
        };
      };
      _det = { w, draw };
      draw();
    }

    /* -------------------------------------------------------------- form */
    function formAcquisto(opt) {
      if (!isAdmin()) return;
      const mov = opt.mov || null;
      const iid0 = mov ? mov.iscritto_id : opt.iscritto_id || '';
      const cand = opt.scegli ? U.veri().filter(i => i.attivo !== false && !contoDi(i.id).attivo).sort((a, b) => nomeDi(a).localeCompare(nomeDi(b))) : [];
      if (opt.scegli && !cand.length) return toast('Tutti gli iscritti attivi sono già a ingressi', 'err');
      const i0 = iid0 ? iscritto(iid0) : null;
      if (!opt.scegli && !i0) return;
      return modal(`<h3>${mov ? 'Modifica acquisto' : opt.scegli ? 'Aggiungi agli ingressi' : 'Nuovo acquisto'}</h3>
        ${opt.scegli ? `<label>Persona<select class="inp" name="iid"><option value="">Scegli…</option>${cand.map(i => `<option value="${esc(i.id)}">${esc(nomeDi(i))}</option>`).join('')}</select></label>` : `<p class="muted">${esc(nomeDi(i0))}</p>`}
        <div class="two"><label>Ingressi acquistati<input class="inp" name="q" type="number" inputmode="numeric" min="1" max="1000" step="1" value="${mov ? esc(mov.quantita) : ''}" placeholder="es. 10"></label>
        <label>Prezzo totale (€)<input class="inp" name="p" type="number" inputmode="decimal" min="0" max="99999" step="0.01" value="${mov && mov.prezzo !== null && mov.prezzo !== undefined ? esc(mov.prezzo) : ''}" placeholder="es. 60"></label></div>
        <p class="hint" data-pu></p>
        <label>Data acquisto<input class="inp" name="d" type="date" max="${today()}" value="${esc(mov ? mov.data : today())}"></label>
        <label>Nota <small class="muted">(facoltativa)</small><input class="inp" name="n" maxlength="200" value="${esc((mov && mov.note) || '')}"></label>
        <div class="m-row">${mov ? '<button type="button" class="btn danger-o" data-del>Elimina</button><span style="flex:1"></span>' : ''}<button type="button" class="btn ghost" data-close>Annulla</button><button type="button" class="btn primary" data-ok>Salva</button></div>`,
        (m, chiudi) => {
          const q = m.querySelector('[name=q]'), p = m.querySelector('[name=p]'), pu = m.querySelector('[data-pu]');
          const calcola2 = () => { const nq = Number(q.value), np = Number(p.value); pu.textContent = nq > 0 && p.value !== '' && np >= 0 ? '= ' + euro(np / nq) + ' a ingresso' : ''; };
          q.oninput = calcola2; p.oninput = calcola2; calcola2();
          setTimeout(() => (opt.scegli ? m.querySelector('[name=iid]') : q).focus(), 50);
          const del = m.querySelector('[data-del]');
          if (del) del.onclick = async () => {
            chiudi(true);
            if (!await confirmBox('Eliminare l\'acquisto?', mov.quantita + ' ingressi del ' + fmt(mov.data) + ': gli ingressi rimasti verranno ricalcolati.', 'Elimina')) return;
            await run(() => DB.deleteIngresso(mov.id), 'Acquisto eliminato').then(ricarica).catch(() => {});
          };
          m.querySelector('[data-ok]').onclick = async () => {
            const id2 = opt.scegli ? m.querySelector('[name=iid]').value : iid0;
            const nq = Number(q.value), pr = p.value.trim(), d = m.querySelector('[name=d]').value, nota = m.querySelector('[name=n]').value.trim();
            if (!id2) return toast('Scegli la persona', 'err');
            if (!Number.isInteger(nq) || nq < 1 || nq > 1000) return toast('Indica quanti ingressi sono stati acquistati (da 1 a 1000)', 'err');
            if (pr !== '' && (!(Number(pr) >= 0) || Number(pr) > 99999)) return toast('Il prezzo non è valido', 'err');
            if (!d || d > today()) return toast('La data di acquisto non può essere futura', 'err');
            const eraNuovo = !contoDi(id2).attivo;
            const ok = await run(() => DB.saveIngresso({ id: mov ? mov.id : undefined, iscritto_id: id2, tipo: 'acquisto', data: d, quantita: nq, prezzo: pr === '' ? null : Number(pr), note: nota }),
              mov ? 'Acquisto salvato' : 'Acquisto registrato').then(() => true).catch(() => false);
            if (!ok) return;
            chiudi(true); await ricarica();
            if (opt.scegli || eraNuovo) apriDettaglio(id2);   // dopo aver aggiunto una persona se ne vede subito la situazione
          };
        });
    }

    /* ------------------------------------------- blocchi per iscritti e schede */
    // riquadro per l'iscritto (home e profilo)
    function cardUtente(me, esteso) {
      if (!me || !contoDi(me.id).attivo) return '';
      const c = contoDi(me.id), l = livello(c.rimasti), p = problemi(me)[0];
      return `<section class="card pad ing-me ${l}">
        <div class="ing-top"><div><h3 class="sec-t" style="margin:0">🎟️ I tuoi ingressi</h3><small class="muted">${c.totale} acquistati · ${c.usati} effettuati</small></div>
          <span class="ing-cnt ${l}"><b>${Math.max(0, c.rimasti)}</b><small>${c.rimasti === 1 ? 'rimasto' : 'rimasti'}</small></span></div>
        ${pallini(c)}
        ${esteso ? '' : ultimi(c, 5)}
        ${p ? `<p class="ing-msg ${l}"><b>${esc(p.t)}</b> ${esc(p.d)}</p>` : ''}
        ${esteso ? `<h3 class="sec-t">Ultimi ingressi</h3>${c.usi.length ? '<ul class="ing-list">' + c.usi.slice(-8).reverse().map(m => `<li><span class="ing-li"><b>${esc(dataLunga(m.data))}</b></span></li>`).join('') + '</ul>' : '<p class="muted small">Nessun ingresso ancora segnato.</p>'}
          <h3 class="sec-t">Acquisti</h3><ul class="ing-list">${c.acq.slice().reverse().map(m => `<li><span class="ing-li"><b>${esc(m.quantita)} ingressi${m.prezzo !== null && m.prezzo !== undefined ? ' · ' + esc(euro(m.prezzo)) : ''}</b><small>${esc(fmt(m.data))}</small></span></li>`).join('')}</ul>` : ''}
      </section>`;
    }
    // riga nella scheda dell'iscritto (amministratore)
    function schedaHtml(i) {
      if (!isAdmin() || !i || !i.id || i.prova) return '';
      const c = contoDi(i.id);
      if (c.attivo) return `<div class="card freq on ing-sch"><div><b>🎟️ A ingressi · ${esc(rimTxt(c.rimasti))}</b><small>Paga a ingressi (primo acquisto: ${esc(nomeMese(c.dal))}): nessuna quota mensile da pagare.</small></div><button type="button" class="btn sm ghost" data-ing-det="${esc(i.id)}">Gestisci</button></div>`;
      return `<button type="button" class="btn ghost wide" data-ing-passa="${esc(i.id)}">🎟️ Passa a ingressi prepagati</button>`;
    }
    function bindScheda(w) {
      w.querySelectorAll('[data-ing-det]').forEach(b => b.onclick = () => apriDettaglio(b.dataset.ingDet));
      w.querySelectorAll('[data-ing-passa]').forEach(b => b.onclick = () => formAcquisto({ iscritto_id: b.dataset.ingPassa }));
    }

    return { view, bind, isIngressi, dal, stato, problemi, avvisi, eVirtuale, segnaLetti, cardUtente, schedaHtml, bindScheda, conto: contoDi, apriDettaglio, formAcquisto };
  };
})();
