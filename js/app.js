/* S.C.T. TrainingLab — interfaccia */
(function () {
  'use strict';
  const { ymd, pad } = window.DB_UTIL;
  const $ = s => document.querySelector(s);
  const app = $('#app');
  const GIORNI = ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'];
  const GG = ['Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa', 'Do'];
  const MESI = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno', 'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];

  const S = {
    sess: null, d: null, view: null,
    month: firstOfMonth(new Date()), day: ymd(new Date()),
    q: '', filtro: 'tutti', scheda: null
  };

  /* ---------------------------------------------------------------- utilità */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
  function firstOfMonth(d) { return new Date(d.getFullYear(), d.getMonth(), 1); }
  function parse(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function today() { return ymd(new Date()); }
  function addDays(s, n) { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); }
  function fmt(s) { if (!s) return '—'; const d = parse(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); }
  function fmtLong(s) { const d = parse(s); return GIORNI[d.getDay()] + ' ' + d.getDate() + ' ' + MESI[d.getMonth()].toLowerCase(); }
  function nomeCompleto(i) { return (i.nome + ' ' + (i.cognome || '')).trim(); }
  function nomePuntato(i) { const c = (i.cognome || '').trim(); return i.nome + (c ? ' ' + c[0].toUpperCase() + '.' : ''); }
  // nome mostrato nelle schermate condivise: soprannome se c'è, altrimenti nome + iniziale del cognome
  function nomeVisibile(i) { const sp = (i.soprannome || '').trim(); return sp || nomePuntato(i); }
  function inizialiVis(i) { const sp = (i.soprannome || '').trim(); return sp ? sp.slice(0, 2).toUpperCase() : iniziali(i); }
  function compleannoIl(dn, ds) {
    if (!dn) return false;
    const md = dn.slice(5), y = Number(ds.slice(0, 4));
    if (md === '02-29' && !((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)) return ds.slice(5) === '02-28';
    return ds.slice(5) === md;
  }
  function veri() { return (S.d.iscritti || []).filter(i => !i.prova); }
  function meseAttivo(m) { return !((S.d.settings.mesi_off || []).includes(m)); }
  function compleanniDel(ds) { return veri().filter(i => i.attivo !== false && compleannoIl(i.data_nascita, ds)); }
  function anniIl(dn, ds) { return Number(ds.slice(0, 4)) - Number(dn.slice(0, 4)); }
  function prossimiCompleanni(giorni) {
    const out = []; let ds = today();
    for (let k = 0; k <= giorni; k++) { compleanniDel(ds).forEach(i => out.push({ i, ds, k })); ds = addDays(ds, 1); }
    return out;
  }
  function augWa(i) {
    const n = waNumber(i.telefono); if (!n) return '';
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent('Tanti auguri di buon compleanno ' + ((i.soprannome || '').trim() || i.nome) + '! 🎂 Dal Training Lab dello Sci Club Taino');
  }
  function compleanniHtml(lista, titolo) {
    if (!lista.length) return '';
    return `<section class="card pad bday"><h3 class="sec-t">🎂 ${esc(titolo)}</h3><ul class="rlist">${lista.map(x => {
      const wa = augWa(x.i);
      return `<li><span class="inf"><b>${esc(nomeCompleto(x.i))}${x.i.soprannome ? ' <small class="muted">“' + esc(x.i.soprannome) + '”</small>' : ''}</b><small>${x.k === 0 ? 'Oggi' : x.k === 1 ? 'Domani' : esc(fmtLong(x.ds))} · compie ${anniIl(x.i.data_nascita, x.ds)} anni</small></span>
        ${wa ? `<a class="btn sm ok-b" href="${esc(wa)}" target="_blank" rel="noopener">Auguri</a>` : ''}<button class="icbtn" data-open="${esc(x.i.id)}" aria-label="Apri scheda">${ic('r')}</button></li>`;
    }).join('')}</ul></section>`;
  }
  function iniziali(i) { return ((i.nome || '?')[0] + ((i.cognome || '')[0] || '')).toUpperCase(); }
  function eta(dn) { if (!dn) return null; const t = parse(today()), n = parse(dn); let a = t.getFullYear() - n.getFullYear(); if (t.getMonth() < n.getMonth() || (t.getMonth() === n.getMonth() && t.getDate() < n.getDate())) a--; return a; }
  function consensoDi(email) { if (!email) return null; const e = email.toLowerCase(); return (S.d.consensi || []).filter(c => (c.email || '').toLowerCase() === e).sort((a, b) => b.accettato_il.localeCompare(a.accettato_il))[0] || null; }
  function meseCorrente() { return today().slice(0, 7); }
  function nomeMese(m) { const [y, mm] = m.split('-').map(Number); return MESI[mm - 1] + ' ' + y; }

  const EYE_ON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18"/><path d="M10.6 5.1A10.6 10.6 0 0 1 12 5c6.4 0 10 7 10 7a17.6 17.6 0 0 1-3.2 4.2M6.6 6.6A17.3 17.3 0 0 0 2 12s3.6 7 10 7a9.9 9.9 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>';
  function pwField(attrs) {
    return '<span class="pw-wrap"><input class="inp" type="password" autocapitalize="off" autocorrect="off" spellcheck="false" ' + attrs + '><button type="button" class="pw-eye" aria-label="Mostra password" data-pweye>' + EYE_ON + '</button></span>';
  }
  function bindPw(root) {
    (root || document).querySelectorAll('[data-pweye]').forEach(b => b.onclick = () => {
      const i = b.previousElementSibling, show = i.type === 'password';
      i.type = show ? 'text' : 'password';
      b.innerHTML = show ? EYE_OFF : EYE_ON;
      b.setAttribute('aria-label', show ? 'Nascondi password' : 'Mostra password');
      i.focus();
    });
  }
  function toast(msg, tipo) {
    document.querySelectorAll('.toast').forEach(x => x.remove());
    const t = document.createElement('div');
    t.className = 'toast' + (tipo ? ' ' + tipo : ''); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600); setTimeout(() => t.remove(), 3000);
  }
  function toastAzione(msg, label, fn) {
    document.querySelectorAll('.toast:not(.err)').forEach(x => x.remove());
    const t = document.createElement('div'); t.className = 'toast act';
    const sp = document.createElement('span'); sp.textContent = msg;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
    b.onclick = () => { t.remove(); fn(); };
    t.append(sp, b); document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), 5200); setTimeout(() => t.remove(), 5600);
  }
  async function run(fn, okMsg) {
    try { const r = await fn(); if (okMsg) toast(okMsg); return r; }
    catch (e) { toast(e.message || 'Errore', 'err'); throw e; }
  }

  function modal(html, onMount) {
    return new Promise(resolve => {
      const w = document.createElement('div');
      w.className = 'modal-bg';
      w.innerHTML = '<div class="modal" role="dialog">' + html + '</div>';
      document.body.appendChild(w);
      const close = v => { w.remove(); document.removeEventListener('keydown', esc_); resolve(v); };
      const esc_ = e => { if (e.key === 'Escape' && w === Array.from(document.querySelectorAll('.modal-bg')).pop()) close(null); };
      document.addEventListener('keydown', esc_);
      w.addEventListener('click', e => { if (e.target === w) close(null); });
      w.querySelectorAll('[data-close]').forEach(b => b.onclick = () => close(null));
      onMount && onMount(w, close);
    });
  }
  function confirmBox(titolo, testo, si) {
    return modal('<h3>' + esc(titolo) + '</h3><p>' + esc(testo) + '</p><div class="m-row"><button class="btn ghost" data-close>Annulla</button><button class="btn danger" data-ok>' + esc(si || 'Conferma') + '</button></div>',
      (w, close) => { w.querySelector('[data-ok]').onclick = () => close(true); });
  }
  function askText(titolo, testo, placeholder, si, tipo) {
    return modal('<h3>' + esc(titolo) + '</h3>' + (testo ? '<p>' + esc(testo) + '</p>' : '') +
      (tipo === 'password' ? pwField('maxlength="72" placeholder="' + esc(placeholder || '') + '" autocomplete="new-password"') : '<input class="inp" maxlength="200" placeholder="' + esc(placeholder || '') + '">') + '<div class="m-row"><button class="btn ghost" data-close>Annulla</button><button class="btn primary" data-ok>' + esc(si || 'Conferma') + '</button></div>',
      (w, close) => {
        const i = w.querySelector('input'); bindPw(w); setTimeout(() => i.focus(), 50);
        w.querySelector('[data-ok]').onclick = () => close(i.value.trim());
        i.onkeydown = e => { if (e.key === 'Enter') close(i.value.trim()); };
      });
  }

  /* --------------------------------------------------------- stati semafori */
  function statoData(scad) {
    const pre = Number(S.d.settings.preavviso_giorni) || 30;
    if (!scad) return { c: 'red', t: 'Mancante' };
    const t = today();
    if (scad < t) return { c: 'red', t: 'Scaduto il ' + fmt(scad) };
    if (scad <= addDays(t, pre)) {
      const gg = Math.round((parse(scad) - parse(t)) / 86400000);
      return { c: 'yellow', t: (gg === 0 ? 'Scade oggi' : 'Scade tra ' + gg + ' gg') + ' (' + fmt(scad) + ')' };
    }
    return { c: 'green', t: 'Valido fino al ' + fmt(scad) };
  }
  function statoCert(i) { return statoData(i.certificato_scadenza); }
  function statoIscr(i) {
    const s = statoData(i.scadenza_iscrizione);
    if (s.c === 'red' && !i.scadenza_iscrizione) s.t = 'Non iscritto';
    if (s.c === 'green') s.t = 'Attiva fino al ' + fmt(i.scadenza_iscrizione);
    return s;
  }
  // Un pagamento con importo 0 è una quota segnata a mano come "non dovuta" (esonero): non conta come pagata.
  let _pgArr = null, _pgN = -1, _pgSet = null, _ndSet = null;
  function indicePagamenti() {
    const arr = S.d.pagamenti || [];
    if (_pgArr === arr && _pgN === arr.length) return;
    _pgArr = arr; _pgN = arr.length; _pgSet = new Set(); _ndSet = new Set();
    arr.forEach(p => {
      const k = String(p.iscritto_id) + '|' + String(p.mese).slice(0, 7), zero = p.importo !== null && p.importo !== undefined && p.importo !== '' && Number(p.importo) === 0;
      (zero ? _ndSet : _pgSet).add(k);
    });
  }
  function pagato(id, mese) { indicePagamenti(); return _pgSet.has(String(id) + '|' + String(mese).slice(0, 7)); }
  function esonerato(id, mese) { indicePagamenti(); return _ndSet.has(String(id) + '|' + String(mese).slice(0, 7)); }
  const statoPagamento = (id, mese) => pagato(id, mese) ? 'paid' : esonerato(id, mese) ? 'nd' : 'none';
  // UNICA regola per lo stato di una quota mensile: la usano griglia, scheda, elenco, banner e avvisi.
  // paid pagata · off non dovuta / fuori stagione / senza corso · pre prima dell'iscrizione · due da pagare · fut mese a venire
  // Frequenza disabilitata: le quote restano dovute fino al mese in cui è stata disabilitata (compreso), com'erano;
  // dopo non sono più dovute (fino all'eventuale riabilitazione, mese escluso). Chi era già disabilitato prima di questa
  // funzione (nessuna data) non ha quote dovute: restano visibili solo i mesi pagati.
  const meseDopo = m => { const [y, mm] = m.split('-').map(Number); return mm === 12 ? (y + 1) + '-01' : y + '-' + pad(mm + 1); };
  function sospeso(i, m) {
    const ps = Array.isArray(i.sospensioni) ? i.sospensioni : [];
    if (ps.some(x => x && x.da && m > x.da && (!x.a || m < x.a))) return true;
    // (solo se il database ha la colonna: altrimenti la data non si può salvare e si resta al comportamento di prima)
    return i.attivo === false && !ps.some(x => x && x.da && !x.a) && !(S.d && S.d.sospensioniOff);
  }
  function sospensioniDopo(i, attiva) {
    const ps = (Array.isArray(i.sospensioni) ? i.sospensioni : []).filter(x => x && x.da).map(x => ({ da: x.da, a: x.a || null }));
    const mc = meseCorrente(), k = ps.findIndex(x => !x.a);
    if (!attiva) { if (k < 0) ps.push({ da: mc, a: null }); return ps; }                 // disabilita: dal mese corrente non è più dovuta
    if (k >= 0) { ps[k].a = mc; if (ps[k].a <= meseDopo(ps[k].da)) ps.splice(k, 1); }    // riabilita: se nessun mese resta sospeso il periodo sparisce
    return ps;
  }
  function statoMese(i, m, senzaIngressi) {
    if (pagato(i.id, m)) return { c: 'paid', t: '✓', d: 'pagata' };
    if (esonerato(i.id, m)) return { c: 'off', t: '⊘', d: 'non dovuta (segnata a mano)', nd: true };
    if (i.quota_attiva === false) return { c: 'off', t: '·', d: 'quota non dovuta' };
    if (!senzaIngressi && ING.isIngressi(i)) return { c: 'off', t: '—', d: 'a ingressi' };   // paga a ingressi prepagati: nessuna quota mensile da pagare
    if (!mesiStagione().includes(m)) return { c: 'off', t: '—', d: 'fuori stagione' };
    if (!meseAttivo(m)) return { c: 'off', t: '—', d: 'mese senza corso' };
    const da = (i.data_iscrizione || '').slice(0, 7);
    if (da && m < da) return { c: 'pre', t: '–', d: 'prima dell\'iscrizione (' + nomeMese(da) + ')' };
    if (sospeso(i, m)) return { c: 'off', t: '—', d: 'frequenza disabilitata' };
    if (m <= meseCorrente()) return { c: 'due', t: '✕', d: 'da pagare' };
    return { c: 'fut', t: '·', d: 'mese a venire' };
  }
  // caricamento dati: una risposta più vecchia non può mai sovrascriverne una più recente
  let _lSeq = 0, _lApplied = 0;
  async function leggiDatiSicuro() { try { await leggiDati(); } catch (e) { toast(e.message || 'Aggiornamento non riuscito', 'err'); } }
  async function leggiDati() {
    const n = ++_lSeq, d = await DB.loadAll();
    if (n > _lApplied) { _lApplied = n; S.d = d; S._rv = (S._rv || 0) + 1; }
    return S.d;
  }
  function quoteArretrate(i) { return mesiStagione().filter(m => statoMese(i, m).c === 'due'); }
  function statoQuota(i) {
    if (i.quota_attiva === false) return { c: 'off', t: 'Quota non dovuta' };
    const m = meseCorrente(), arr = quoteArretrate(i);
    if (arr.length > 1) return { c: 'red', t: arr.length + ' quote da pagare' };
    if (arr.length === 1) return { c: 'red', t: nomeMese(arr[0]) + ' da pagare' };
    if (ING.isIngressi(i)) return ING.stato(i);
    const sm = statoMese(i, m);
    if (sm.c === 'paid') return { c: 'green', t: nomeMese(m) + ' pagata' };
    if (sm.nd) return { c: 'off', t: nomeMese(m) + ': non dovuta' };
    if (sm.c === 'pre') return { c: 'off', t: 'Quota dal mese di ' + nomeMese((i.data_iscrizione || '').slice(0, 7)) };
    return { c: 'off', t: nomeMese(m) + (sm.d === 'mese senza corso' ? ': niente corso' : sm.d === 'frequenza disabilitata' ? ': disabilitato' : ': fuori stagione') };
  }

  // modulo Allenamento del giorno (js/allenamenti.js)
  // modulo Ingressi prepagati (js/ingressi.js)
  const ING = window.Ingressi({
    S, esc, ic: (n, c) => ic(n, c), toast, toastAzione, run, modal, confirmBox, today, fmt, fmtLong, nomeMese,
    veri: () => veri(), iniziali: i => iniziali(i), segIscritti: c => segIscritti(c),
    // mesi che risulterebbero da pagare se la persona tornasse alla quota mensile (per avvisare prima di rimuoverla dagli ingressi)
    mesiSeTornaAMensile: i => mesiStagione().filter(m => statoMese(i, m, true).c === 'due'),
    aggiorna: () => leggiDatiSicuro(), render: () => render()
  });
  const ALL = window.Allenamenti({
    S, esc, ic: (n, c) => ic(n, c), toast, run, modal, confirmBox, today, parse, fmt, fmtLong, addDays, MESI, GIORNI,
    slotsDel: ds => slotsDel(ds), ricarica: () => ricarica()
  });

  /* --------------------------------------------------------------- lezioni */
  function inStagione(ds) {
    const s = S.d.settings;
    return (!s.stagione_inizio || ds >= s.stagione_inizio) && (!s.stagione_fine || ds <= s.stagione_fine);
  }
  function slotsDel(ds) {
    if (!inStagione(ds) || !meseAttivo(ds.slice(0, 7))) return [];
    const g = parse(ds).getDay();
    return S.d.settings.slots.filter(s => Number(s.giorno) === g).sort((a, b) => a.inizio.localeCompare(b.inizio));
  }
  function annullata(ds, slot) { return S.d.annullamenti.find(a => a.data === ds && a.slot === slot); }
  function assenza(iid, ds, slot) { return S.d.assenze.find(a => a.iscritto_id === iid && a.data === ds && a.slot === slot); }
  function partecipanti(ds, slot) {
    return veri().filter(i => i.attivo !== false && (i.lezioni || []).includes(slot) &&
      (!i.data_iscrizione || i.data_iscrizione <= ds))
      .sort((a, b) => (a.nome + a.cognome).localeCompare(b.nome + b.cognome));
  }
  function slotLabel(s) { return s.nome + ' ' + s.inizio + '–' + s.fine; }
  function lezioniTesto(i) {
    const sl = S.d.settings.slots, l = i.lezioni || [];
    if (!l.length) return 'Nessuna lezione';
    if (sl.length > 1 && sl.every(s => l.includes(s.id))) return 'Tutte le lezioni (' + sl.length + '/sett.)';
    return sl.filter(s => l.includes(s.id)).map(s => s.nome).join(' + ') || 'Nessuna lezione';
  }

  /* ------------------------------------------------------------------ avvio */
  async function boot() {
    // copie offline create dalla 1.9.0 (potevano contenere i dati di tutti gli iscritti): via, se non sono del nuovo formato
    try { const c0 = JSON.parse(localStorage.getItem('sct-copia-dati')); if (c0 && (c0.v !== 2 || !c0.sess || c0.sess.role !== 'iscritto')) localStorage.removeItem('sct-copia-dati'); } catch (e) { try { localStorage.removeItem('sct-copia-dati'); } catch (e2) {} }
    try { await DB.init(); } catch (e) { app.innerHTML = '<div class="center-msg"><h2>Connessione non riuscita</h2><p>' + esc(e.message) + '</p><button class="btn primary" onclick="location.reload()">Riprova</button></div>'; return; }
    // Il callback di Supabase gira mentre la libreria tiene il suo "lucchetto" interno:
    // se qui dentro si aspetta un'altra chiamata a Supabase (carica → getSession) tutto
    // si blocca (login, salvataggi, caricamenti). Per questo il lavoro va rimandato
    // con setTimeout, come raccomanda la documentazione di Supabase.
    if (DB.onAuth) DB.onAuth((ev) => {
      setTimeout(() => {
        if (ev === 'PASSWORD_RECOVERY') return nuovaPassword();
        // già sulla schermata di accesso: non ridisegnarla, si perderebbe quello che si sta scrivendo
        if (ev === 'SIGNED_OUT' && S.sess && S.sess.role === 'anon') return;
        if ((ev === 'SIGNED_IN' || ev === 'SIGNED_OUT') && !S._loading) carica();
      }, 0);
    });
    await carica();
  }
  async function carica() {
    S._loading = true;
    try {
      S.sess = await DB.session();
      if (['anon', 'privacy', 'non_abilitato'].includes(S.sess.role)) { S.d = null; S.view = null; S.realSess = null; }
      if (S.sess.role === 'anon') return renderLogin();
      if (S.sess.role === 'privacy') return renderPrivacyGate();
      if (S.sess.role === 'non_abilitato') return renderNonAbilitato();
      await leggiDati();
      S.offline = false; S.agg = Date.now();
      salvaCopia();
      if (!S.view) S.view = S.sess.role === 'admin' ? 'cal' : 'lezioni';
      render();
      notificaNuovi();
      promemoriaApertura();
    } catch (e) {
      const c = leggiCopia();
      const em = DB.localEmail ? await DB.localEmail() : null;   // utente della sessione salvata (nessuna rete)
      if (c && c.sess && c.sess.role === 'iscritto' && c.d && em && c.email === em && (!S.sess || S.sess.role === 'iscritto' || S.sess.role === undefined) && /connessione|fetch|network|load failed/i.test(e.message || '')) {
        S.sess = c.sess; S.d = c.d; S.offline = c.t;
        if (!S.view) S.view = S.sess.role === 'admin' ? 'cal' : 'lezioni';
        render(); return;
      }
      app.innerHTML = '<div class="center-msg"><h2>Errore</h2><p>' + esc(e.message) + '</p><button class="btn primary" onclick="location.reload()">Riprova</button></div>';
    } finally { S._loading = false; }
  }
  async function ricarica() {
    try {
      await leggiDati();
      salvaCopia();
      if (S.sess.anteprima) { const p = S.d.iscritti.find(i => i.id === S.sess.iscritto.id); if (p) S.sess.iscritto = p; }
      else if (S.sess.role === 'iscritto') S.sess = await DB.session();
      S.offline = false; S.agg = Date.now();
    } catch (e) { toast(e.message || 'Aggiornamento non riuscito', 'err'); }
    render();
  }
  // copia locale degli ultimi dati: l'app si apre in sola lettura anche senza connessione
  const COPIA = 'sct-copia-dati';
  function salvaCopia() {
    if (DB.mode !== 'online' || !S.sess || S.sess.anteprima) return;
    // i dati di tutti gli iscritti (quote comprese) non vengono MAI salvati sul dispositivo
    if (S.sess.role === 'admin') { cancellaCopia(); return; }
    try { localStorage.setItem(COPIA, JSON.stringify({ v: 2, email: S.sess.email, sess: S.sess, d: Object.assign({}, S.d, { nomiEventi: {}, consensi: [], registrazioni: [] }), t: Date.now() })); } catch (e) { /* memoria piena: pazienza */ }
  }
  function leggiCopia() { try { return JSON.parse(localStorage.getItem(COPIA)); } catch (e) { return null; } }
  function cancellaCopia() { try { localStorage.removeItem(COPIA); } catch (e) {} }
  async function entraAnteprima() {
    let p = S.d.iscritti.find(i => i.prova);
    if (!p) {
      const st = S.d.settings;
      p = await run(() => DB.saveIscritto({ nome: 'Prova', cognome: 'Iscritto', soprannome: '', prova: true, attivo: true, email: null,
        data_iscrizione: today(), scadenza_iscrizione: st.stagione_fine, certificato_tipo: 'non_agonistico', certificato_scadenza: addDays(today(), 20),
        lezioni: st.slots.map(x => x.id), data_nascita: null }), 'Account di prova creato').catch(() => null);
      if (!p) return;
      await leggiDati(); p = S.d.iscritti.find(i => i.id === p.id) || p;
    }
    S.realSess = S.sess;
    S.sess = { role: 'iscritto', email: '', iscritto: p, anteprima: true };
    S.view = 'lezioni'; render(); window.scrollTo(0, 0);
    promemoriaApertura();
  }
  function esciAnteprima() {
    if (!S.realSess) return;
    S.sess = S.realSess; S.realSess = null; S.view = 'imp'; render(); window.scrollTo(0, 0);
  }


  /* --------------------------------------------------- installazione dell'app */
  let promptInstall = null;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); promptInstall = e; document.querySelectorAll('[data-install]').forEach(x => x.hidden = false); });
  window.addEventListener('appinstalled', () => { promptInstall = null; document.querySelectorAll('[data-install]').forEach(x => x.hidden = true); toast('App installata sulla schermata Home'); });
  function installata() { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function installHtml() {
    if (installata()) return '';
    if (isIOS()) return `<div class="inst card pad"><b>📲 Installa l'app sull'iPhone</b><p>In <b>Safari</b> tocca <b>Condividi</b> <span class="ios-sh">⬆︎</span> e poi <b>“Aggiungi alla schermata Home”</b>.</p></div>`;
    return `<div class="inst card pad" data-install ${promptInstall ? '' : 'hidden'}><b>📲 Installa l'app sul telefono</b><p>Avrai l'icona del Training Lab sulla schermata Home.</p><button type="button" class="btn primary sm" data-doinstall>Installa</button></div>`;
  }
  async function doInstall() {
    if (!promptInstall) return toast('Apri il menu ⋮ di Chrome e scegli "Installa app"');
    promptInstall.prompt();
    try { await promptInstall.userChoice; } catch (e) {}
    promptInstall = null;
  }
  document.addEventListener('click', e => { if (e.target.closest('[data-doinstall]')) doInstall(); });

  /* ------------------------------------------------------------- accesso */
  function informativa() {
    const P = window.PRIVACY;
    return modal('<h3>Informativa privacy</h3><div class="privacy-txt">' + P.testo() + '</div><div class="m-row"><button class="btn primary" data-close>Ho capito</button></div>');
  }
  function renderLogin(reg) {
    const oggi = today();
    app.innerHTML = `
      <div class="login">
        <img src="icons/logo.png" alt="Sci Club Taino Training Lab" class="login-logo">
        <form id="f-login" class="card" novalidate>
          <h2>${reg ? 'Crea il tuo account' : 'Accedi'}</h2>
          ${reg ? `
          <div class="two"><label>Nome *<input class="inp" name="nome" autocomplete="given-name" maxlength="60" required></label>
          <label>Cognome *<input class="inp" name="cognome" autocomplete="family-name" maxlength="60" required></label></div>
          <label>Soprannome <small class="muted">(facoltativo)</small><input class="inp" name="soprannome" maxlength="30" placeholder="Come ti chiamano al Training Lab"></label>
          <label>Data di nascita *<input class="inp" type="date" name="nascita" max="${oggi}" min="1920-01-01" required></label>` : ''}
          <label>Email${reg ? ' *' : ''}<input class="inp" type="email" name="email" id="email" autocomplete="username" autocapitalize="off" autocorrect="off" spellcheck="false" required></label>
          <label>Password${reg ? ' * <small class="muted">(almeno 6 caratteri)</small>' : ''}${pwField('name="pw" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" minlength="6" required')}</label>
          ${DB.mode === 'online' ? `<label class="check"><input type="checkbox" name="ricorda"${DB.getRicorda() ? ' checked' : ''}> Resta collegato e memorizza la password</label>` : ''}
          ${reg ? `<label class="check priv"><input type="checkbox" name="privacy"> <span>Ho letto e accetto <button type="button" class="link inline" id="b-inf">l'informativa sulla privacy</button> e acconsento al trattamento dei miei dati per la gestione del Training Lab *</span></label>` : ''}
          <button class="btn primary big" type="submit">${reg ? 'Registrati' : 'Accedi'}</button>
          <button class="btn ghost" type="button" id="b-mode">${reg ? 'Ho già un account: accedi' : 'Prima volta? Crea l\'account'}</button>
          ${reg ? '' : '<button class="link" type="button" id="b-forgot">Password dimenticata</button>'}
          <p class="hint">Iscritti: usate la stessa email che avete comunicato al Training Lab.</p>
        </form>
        <div class="login-inst">${installHtml()}</div>
      </div>`;
    const f = $('#f-login');
    bindPw(f);
    if (!reg && DB.mode === 'online') precompila(f);
    $('#b-mode').onclick = () => renderLogin(!reg);
    const inf = $('#b-inf'); if (inf) inf.onclick = e => { e.preventDefault(); informativa(); };
    f.onsubmit = async e => {
      e.preventDefault();
      const email = f.email.value.trim(), pw = f.pw.value;
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('Inserisci un\'email valida', 'err');
      if (pw.length < 6) return toast('La password deve avere almeno 6 caratteri', 'err');
      const ric = f.ricorda ? f.ricorda.checked : true;
      if (DB.setRicorda) DB.setRicorda(ric);
      if (!reg) return run(() => DB.signIn(email, pw)).then(async () => { if (ric) await memorizzaCredenziali(email, pw); await carica(); }).catch(() => {});
      const nome = f.nome.value.trim(), cognome = f.cognome.value.trim(), nascita = f.nascita.value;
      if (!nome || !cognome) return toast('Inserisci nome e cognome', 'err');
      if (!nascita || nascita > oggi || nascita < '1920-01-01') return toast('Inserisci una data di nascita valida', 'err');
      if (!f.privacy.checked) return toast('Per registrarti devi accettare l\'informativa privacy', 'err');
      try {
        const r = await DB.signUp(email, pw, { nome, cognome, soprannome: f.soprannome.value.trim(), data_nascita: nascita, privacy_versione: window.PRIVACY.VERSIONE });
        if (ric) await memorizzaCredenziali(email, pw);
        if (r.needsConfirm) { toast('Ti abbiamo inviato una mail: conferma l\'indirizzo e poi accedi'); renderLogin(false); }
        else await carica();
      } catch (er) { toast(/already registered/i.test(er.message) ? 'Questa email è già registrata: accedi' : er.message, 'err'); }
    };
    const fg = $('#b-forgot');
    if (fg) fg.onclick = async () => {
      if (!f.email.value) return toast('Scrivi prima la tua email', 'err');
      await run(() => DB.resetPassword(f.email.value), 'Mail per reimpostare la password inviata').catch(() => {});
    };
  }
  async function memorizzaCredenziali(email, pw) {
    try {
      if (window.PasswordCredential && navigator.credentials && navigator.credentials.store)
        await navigator.credentials.store(new window.PasswordCredential({ id: email, password: pw, name: email }));
    } catch (e) { /* il browser non lo supporta: ci pensa il suo gestore password */ }
  }
  async function precompila(f) {
    try {
      if (!window.PasswordCredential || !navigator.credentials || !DB.getRicorda()) return;
      const c = await navigator.credentials.get({ password: true, mediation: 'optional' });
      if (c && c.password && f.isConnected && !f.email.value) { f.email.value = c.id; f.pw.value = c.password; }
    } catch (e) { /* niente credenziali salvate */ }
  }
  function renderPrivacyGate() {
    const P = window.PRIVACY;
    app.innerHTML = `<div class="login"><img src="icons/logo.png" class="login-logo" alt="">
      <div class="card gate"><h2>Informativa privacy</h2>
        <p class="muted">Per usare l'app devi leggere e accettare l'informativa sul trattamento dei dati.</p>
        <div class="privacy-txt">${P.testo()}</div>
        <label class="check priv"><input type="checkbox" id="c-priv"> <span>Ho letto e accetto l'informativa e acconsento al trattamento dei miei dati per la gestione del Training Lab</span></label>
        <button class="btn primary big" id="b-acc">Accetta e continua</button>
        <button class="btn ghost" id="b-out">Esci</button></div></div>`;
    $('#b-acc').onclick = async () => {
      if (!$('#c-priv').checked) return toast('Spunta la casella per accettare', 'err');
      await run(() => DB.accettaPrivacy(S.sess.uid, S.sess.email)).then(carica).catch(() => {});
    };
    $('#b-out').onclick = async () => { cancellaCopia(); await DB.signOut(); carica(); };
  }
  function nuovaPassword() {
    return modal(`<h3>Nuova password</h3><p>Scegli una nuova password (almeno 6 caratteri) e scrivila due volte.</p>
      <label>Nuova password${pwField('id="np1" autocomplete="new-password" maxlength="72"')}</label>
      <label>Ripeti la password${pwField('id="np2" autocomplete="new-password" maxlength="72"')}</label>
      <div class="m-row"><button class="btn ghost" data-close>Annulla</button><button class="btn primary" data-ok>Salva</button></div>`,
      (w, close) => {
        bindPw(w);
        setTimeout(() => w.querySelector('#np1').focus(), 50);
        w.querySelector('[data-ok]').onclick = async () => {
          const a = w.querySelector('#np1').value, b = w.querySelector('#np2').value;
          if (a.length < 6) return toast('La password deve avere almeno 6 caratteri', 'err');
          if (a !== b) return toast('Le due password non coincidono', 'err');
          try {
            await DB.updatePassword(a);
            if (DB.getRicorda && DB.getRicorda() && S.sess && S.sess.email) await memorizzaCredenziali(S.sess.email, a);
            toast('Password aggiornata'); close(true);
          } catch (e) { toast(e.message, 'err'); }
        };
      });
  }
  function renderNonAbilitato() {
    app.innerHTML = `<div class="center-msg">
      <img src="icons/logo.png" class="login-logo" alt="">
      <h2>Account non ancora abilitato</h2>
      <p>Registrazione ricevuta! L'email <b>${esc(S.sess.email)}</b> non è ancora collegata a una scheda del Training Lab.<br>L'amministratore ha ricevuto un avviso e ti abiliterà a breve: poi tocca "Riprova".</p>
      <div class="m-row"><button class="btn ghost" id="b-out">Esci</button><button class="btn primary" id="b-retry">Riprova</button></div></div>`;
    $('#b-out').onclick = async () => { cancellaCopia(); await DB.signOut(); carica(); };
    $('#b-retry').onclick = carica;
  }

  /* ------------------------------------------------------------ struttura */
  const ICONS = {
    cal: '<path d="M7 3v3M17 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
    isc: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><path d="M16 4.5a3 3 0 0 1 0 6M18 14c2 .7 3 2.8 3 6"/>',
    imp: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    les: '<path d="M4 6h16M4 12h16M4 18h10"/><circle cx="19" cy="18" r="2"/>',
    me: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8"/>',
    tel: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
    mail: '<path d="M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/><path d="m3 7 9 6 9-6"/>',
    bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/>',
    ev: '<path d="M12 2l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 17l-5.9 3.2 1.3-6.6L2.5 9l6.6-.8z"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    euro: '<path d="M17 6.5A6.5 6.5 0 0 0 7 12a6.5 6.5 0 0 0 10 5.5M4 10h9M4 14h9"/>',
    note: '<path d="M5 4h14v16H5z"/><path d="M9 9h6M9 13h6M9 17h3"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    back: '<path d="M15 18l-6-6 6-6"/>', plus: '<path d="M12 5v14M5 12h14"/>', out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    wk: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
    clip: '<path d="M21 11.5l-8.6 8.6a5.5 5.5 0 0 1-7.8-7.8l8.6-8.6a3.7 3.7 0 0 1 5.2 5.2l-8.6 8.6a1.8 1.8 0 0 1-2.6-2.6l7.9-7.9"/>',
    paste: '<path d="M9 4h6v3H9z"/><path d="M15 5h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h3"/><path d="M9 12h6M9 16h4"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4L12 5.6"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4L12 18.4"/>', l: '<path d="M15 18l-6-6 6-6"/>', r: '<path d="M9 18l6-6-6-6"/>'
  };
  const ic = (n, c) => '<svg class="ic ' + (c || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>';
  const WA = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" style="fill:currentColor;stroke:none"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2s.2-1.1.2-1.2-.2-.2-.5-.3z"/></svg>';

  function render() {
    const admin = S.sess.role === 'admin';
    const tabs = admin
      ? [['cal', 'Calendario', 'cal'], ['all', 'Allenamenti', 'wk'], ['eventi', 'Eventi', 'ev'], ['iscritti', 'Iscritti', 'isc'], ['imp', 'Impostazioni', 'imp']]
      : [['lezioni', 'Lezioni', 'les'], ['all', 'Allenamenti', 'wk'], ['eventi', 'Eventi', 'ev'], ['cal', 'Calendario', 'cal'], ['me', 'Profilo', 'me']];
    const demo = DB.mode === 'demo' ? demoBar() : '';
    // la griglia delle quote esiste solo per l'amministratore (mai per un iscritto o in anteprima)
    if (S.view !== 'quote') { S.qgEdit = false; S.qgMode = 'paid'; }
    if (['quote', 'iscritti', 'imp', 'ingressi'].includes(S.view) && (S.sess.role !== 'admin' || S.sess.anteprima)) S.view = S.sess.role === 'admin' ? 'cal' : 'lezioni';
    let body = '';
    if (S.view === 'cal') body = viewCal();
    else if (S.view === 'iscritti') body = viewIscritti();
    else if (S.view === 'quote') body = viewQuote();
    else if (S.view === 'ingressi') body = ING.view();
    else if (S.view === 'imp') body = viewImp();
    else if (S.view === 'lezioni') body = viewLezioni();
    else if (S.view === 'me') body = viewMe();
    else if (S.view === 'eventi') body = viewEventi();
    else if (S.view === 'all') body = ALL.view();
    const ante = S.sess.anteprima ? `<div class="ante">👁 Anteprima come iscritto (account di prova)<button class="btn sm" id="b-esci-ante">Torna amministratore</button></div>` : '';
    const offl = S.offline ? `<div class="offl">📡 Sei offline · dati del ${esc(new Date(S.offline).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))}<button class="btn sm" id="b-retry-on">Riprova</button></div>` : '';
    app.innerHTML = demo + ante + offl + `
      <header class="top">
        <img src="icons/logo.png" alt="" class="top-logo">
        <div class="top-t"><b>Training Lab</b><small>${admin ? 'Amministratore' : esc(nomeCompleto(S.sess.iscritto || { nome: '' }))}</small></div>
        <span data-update-slot></span>
        <button class="icbtn bell" id="b-avvisi" aria-label="Avvisi">${ic('bell')}${badgeAvvisi() ? `<i class="bell-n">${badgeAvvisi() > 9 ? '9+' : badgeAvvisi()}</i>` : ''}</button>
      </header>
      <main id="main">${body}</main>
      <nav class="tabs">${tabs.map(t => `<button class="tab${S.view === t[0] || ((S.view === 'quote' || S.view === 'ingressi') && t[0] === 'iscritti') ? ' on' : ''}" data-tab="${t[0]}">${ic(t[2])}<span>${t[1]}</span></button>`).join('')}</nav>`;
    const bav = $('#b-avvisi'); if (bav) bav.onclick = openAvvisi;
    const bea = $('#b-esci-ante'); if (bea) bea.onclick = esciAnteprima;
    const bro = $('#b-retry-on'); if (bro) bro.onclick = () => carica();
    app.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { S.view = b.dataset.tab; render(); window.scrollTo(0, 0); });
    if (DB.mode === 'demo') bindDemo();
    bind();
    ALL.bind($('#main'));
    ING.bind($('#main'));
    posizionaGriglia();
    piazzaAggiorna();
  }
  // Il tasto "Aggiorna" viene creato una sola volta da aggiornamenti.js: teniamo il riferimento
  // e lo rimettiamo nell'intestazione a ogni ridisegno (altrimenti sparirebbe al primo tocco).
  let tastoAggiorna = null;
  function piazzaAggiorna() {
    const ub = tastoAggiorna || document.querySelector('.upd-btn');
    if (!ub) return;
    tastoAggiorna = ub;
    const slot = document.querySelector('[data-update-slot]');
    if (slot) { if (!slot.contains(ub)) { ub.classList.remove('upd-float'); slot.appendChild(ub); } }
    else if (!document.body.contains(ub)) { ub.classList.add('upd-float'); document.body.appendChild(ub); }
  }
  async function controllaAggiornamenti(b) {
    if (!window.AppUpdate) return toast('Controllo non disponibile', 'err');
    if (b) { b.disabled = true; b.textContent = 'Controllo in corso…'; }
    const nuovo = await window.AppUpdate.check();
    if (nuovo) { window.AppUpdate.apply(); return; }
    if (b) { b.disabled = false; b.textContent = 'Controlla aggiornamenti'; }
    toast('Hai già l\'ultima versione (' + window.APP_VERSION + ')');
  }

  function demoBar() {
    const v = DB.getVista();
    return `<div class="demo">Modalità prova · dati solo su questo dispositivo
      <select id="demo-vista"><option value="admin"${v === 'admin' ? ' selected' : ''}>Vista amministratore</option>
      ${(DB._all || []).map(i => `<option value="${esc(i.id)}"${v === i.id ? ' selected' : ''}>Vista iscritto: ${esc(nomeCompleto(i))}</option>`).join('')}</select></div>`;
  }
  function bindDemo() {
    const s = $('#demo-vista');
    if (s) s.onchange = async () => { DB.setVista(s.value); S.view = null; await carica(); };
  }

  /* ------------------------------------------------------------ calendario */
  function viewCal() {
    const admin = S.sess.role === 'admin';
    const m = S.month, y = m.getFullYear(), mo = m.getMonth();
    const start = (new Date(y, mo, 1).getDay() + 6) % 7;
    const days = new Date(y, mo + 1, 0).getDate();
    const me = S.sess.iscritto;
    let cells = '';
    for (let k = 0; k < start; k++) cells += '<div class="d empty"></div>';
    for (let g = 1; g <= days; g++) {
      const ds = y + '-' + pad(mo + 1) + '-' + pad(g);
      let sl = slotsDel(ds);
      if (!admin && me) sl = sl.filter(s => (me.lezioni || []).includes(s.id));
      const cls = ['d'];
      let badge = '';
      if (sl.length) {
        const tutteAnn = sl.every(s => annullata(ds, s.id));
        cls.push(tutteAnn ? 'ann' : 'les');
        if (!tutteAnn) {
          const nAss = admin ? sl.filter(s => !annullata(ds, s.id)).reduce((t, s) => t + partecipanti(ds, s.id).filter(i => assenza(i.id, ds, s.id)).length, 0)
            : sl.filter(s => assenza(me.id, ds, s.id)).length;
          if (nAss) badge = admin ? `<i class="badge">${nAss}</i>` : '<i class="badge">A</i>';
        }
      }
      const nEv = eventiDel(ds).length;
      if (admin && compleanniDel(ds).length) badge += '<i class="bdot">🎂</i>';
      if (nEv) cls.push(sl.length ? 'hasev' : 'evday');
      if (ds === today()) cls.push('today');
      if (ds === S.day) cls.push('sel');
      const wk = ALL.haAllenamento(ds) ? '<i class="wkdot" aria-hidden="true"></i>' : '';
      cells += `<button class="${cls.join(' ')}" data-day="${ds}" aria-label="${esc(fmtLong(ds))}"><span>${g}</span>${badge}${nEv ? '<i class="evdot"></i>' : ''}${wk}</button>`;
    }
    const oggiB = admin ? compleanniHtml(compleanniDel(today()).map(i => ({ i, ds: today(), k: 0 })), 'Compleanni di oggi') : '';
    const qm = admin ? quoteMeseMancanti() : [];
    const qBan = qm.length ? `<button class="alert-b yellow" data-goquote><span class="ab-t"><span>💶 <b>${qm.length}</b> ${qm.length === 1 ? 'quota' : 'quote'} di ${esc(nomeMese(meseCorrente()))} da pagare</span></span><span class="ab-go">Vedi ›</span></button>` : '';
    return bannerCertificati() + qBan + oggiB + `
      <section class="card cal">
        <div class="cal-h">
          <button class="icbtn" data-mon="-1" aria-label="Mese precedente">${ic('l')}</button>
          <h2>${MESI[mo]} ${y}</h2>
          ${y === new Date().getFullYear() && mo === new Date().getMonth() && S.day === today() ? '' : '<button class="btn sm ghost cal-oggi" data-oggi>Oggi</button>'}
          <button class="icbtn" data-mon="1" aria-label="Mese successivo">${ic('r')}</button>
        </div>
        ${inStagione(ymd(m)) || inStagione(y + '-' + pad(mo + 1) + '-' + pad(new Date(y, mo + 1, 0).getDate())) ? (meseAttivo(y + '-' + pad(mo + 1)) ? '' : '<p class="m-off">Mese senza corso: nessun allenamento</p>') : ''}
        <div class="grid wd">${GG.map(x => '<div>' + x + '</div>').join('')}</div>
        <div class="grid">${cells}</div>
        <div class="legend"><span><i class="lg les"></i>Lezione</span><span><i class="lg ann"></i>Annullata</span><span><i class="lg ev"></i>Evento</span><span><i class="lg wk"></i>Allenamento</span>${admin ? '<span>🎂 Compleanno</span>' : ''}<span><i class="badge s">${admin ? 'n' : 'A'}</i>${admin ? 'Assenti' : 'Tua assenza'}</span></div>
      </section>
      ${admin ? giornoAdmin(S.day) : giornoIscritto(S.day)}
      ${ALL.giornoHtml(S.day)}
      ${eventiGiorno(S.day)}
      ${admin ? compleanniHtml(compleanniDel(S.day).map(i => ({ i, ds: S.day, k: Math.round((parse(S.day) - parse(today())) / 86400000) })), 'Compleanni del giorno') : ''}`;
  }

  function giornoAdmin(ds) {
    const sl = slotsDel(ds);
    let h = `<section class="day"><h2 class="day-t">${esc(fmtLong(ds))}</h2>`;
    if (!sl.length) return h + `<p class="muted card pad">${inStagione(ds) ? 'Nessuna lezione in questo giorno.' : 'Fuori dal periodo della stagione.'}</p></section>`;
    sl.forEach(s => {
      const ann = annullata(ds, s.id);
      const part = partecipanti(ds, s.id);
      const ass = part.filter(i => assenza(i.id, ds, s.id));
      h += `<div class="card slot">
        <div class="slot-h"><div><b>${esc(s.nome)}</b> · ${esc(s.inizio)}–${esc(s.fine)}${S.d.settings.luogo ? '<br><small class="muted">' + esc(S.d.settings.luogo) + '</small>' : ''}</div>
          <span class="slot-act">${ann ? '' : `<button class="btn sm ghost" data-pres="${ds}|${s.id}">Presenze</button>`}${ann ? `<button class="btn sm ghost" data-ripr="${s.id}">Ripristina</button>` : `<button class="btn sm ghost" data-annulla="${s.id}">Annulla</button>`}</span></div>`;
      if (ann) { h += `<p class="ann-msg">Lezione annullata${ann.motivo ? ': ' + esc(ann.motivo) : ''}</p></div>`; return; }
      h += `<div class="counts"><span class="cnt ok">${part.length - ass.length} presenti</span><span class="cnt ko">${ass.length} ${ass.length === 1 ? 'assente' : 'assenti'}</span><span class="cnt">${part.length} iscritti</span></div>`;
      if (!part.length) h += '<p class="muted">Nessun iscritto a questa lezione.</p>';
      h += '<ul class="plist">' + part.map(i => {
        const a = assenza(i.id, ds, s.id);
        return `<li class="${a ? 'abs' : ''}">
          <button class="pname" data-open="${i.id}"><span class="av">${esc(inizialiVis(i))}</span><span><b>${esc(nomeVisibile(i))}</b>${a ? `<small>Assente${a.nota ? ' · ' + esc(a.nota) : ''}</small>` : '<small>Presente</small>'}</span></button>
          <span class="dots">${dot(statoCert(i), 'C')}${dot(statoIscr(i), 'I')}${dot(statoQuota(i), 'Q')}</span>
          <button class="pill ${a ? 'ko' : 'ok'}" data-toggle="${i.id}|${s.id}" aria-label="Cambia presenza">${a ? '✕' : '✓'}</button>
        </li>`;
      }).join('') + '</ul></div>';
    });
    return h + '</section>';
  }

  function giornoIscritto(ds) {
    const me = S.sess.iscritto;
    const sl = slotsDel(ds).filter(s => (me.lezioni || []).includes(s.id));
    let h = `<section class="day"><h2 class="day-t">${esc(fmtLong(ds))}</h2>`;
    if (!sl.length) return h + '<p class="muted card pad">Nessuna tua lezione in questo giorno.</p></section>';
    return h + sl.map(s => lezioneCard(ds, s)).join('') + '</section>';
  }
  function lezioneCard(ds, s) {
    const me = S.sess.iscritto;
    const ann = annullata(ds, s.id), a = assenza(me.id, ds, s.id), passata = ds < today();
    let stato, btn = '';
    if (ann) stato = `<span class="tag gray">Annullata${ann.motivo ? ' · ' + esc(ann.motivo) : ''}</span>`;
    else if (a) {
      stato = `<span class="tag red">Assente${a.nota ? ' · ' + esc(a.nota) : ''}</span>`;
      if (!passata) btn = `<button class="btn sm ghost" data-mepres="${ds}|${s.id}">Ci sarò</button>`;
    } else {
      stato = `<span class="tag green">Presente</span>`;
      if (!passata) btn = `<button class="btn sm danger-o" data-meass="${ds}|${s.id}">Segnala assenza</button>`;
    }
    return `<div class="card les-card${ann ? ' is-ann' : ''}" data-pres="${ds}|${s.id}" role="button" tabindex="0">
      <div class="lc-date"><b>${parse(ds).getDate()}</b><small>${MESI[parse(ds).getMonth()].slice(0, 3)}</small></div>
      <div class="lc-body"><b>${esc(GIORNI[parse(ds).getDay()])} · <span class="nw">${esc(s.inizio)}–${esc(s.fine)}</span></b><span class="lc-tags">${stato}${!ann && ALL.haAllenamento(ds, s.id) ? '<span class="tag wk">🏋️ Allenamento</span>' : ''}</span><small class="lc-more">👥 Vedi chi c'è ›</small></div>
      ${btn}</div>`;
  }
  function dot(st, l) { return `<i class="dot ${st.c}" title="${esc(st.t)}">${l}</i>`; }


  /* -------------------------------------------- scheda presenze di una lezione */
  async function openPresenze(ds, slotId) {
    const s = S.d.settings.slots.find(x => x.id === slotId);
    if (!s) return;
    const ann = annullata(ds, slotId);
    const w = document.createElement('div');
    w.className = 'sheet';
    document.body.appendChild(w);
    document.body.classList.add('noscroll');
    const close = () => { w.remove(); document.body.classList.remove('noscroll'); };
    const head = `<div class="sheet-top"><button class="icbtn" data-x aria-label="Chiudi">${ic('back')}</button><b>Presenze</b><span style="width:38px"></span></div>`;
    const titolo = `<div class="pres-h"><div class="lc-date"><b>${parse(ds).getDate()}</b><small>${MESI[parse(ds).getMonth()].slice(0, 3)}</small></div>
      <div><h2>${esc(fmtLong(ds))}</h2><p class="muted">${s.nome === GIORNI[parse(ds).getDay()] ? '' : esc(s.nome) + ' · '}Ore ${esc(s.inizio)}–${esc(s.fine)}${S.d.settings.luogo ? ' · ' + esc(S.d.settings.luogo) : ''}</p></div></div>`;
    w.innerHTML = head + `<div class="sheet-body">${titolo}<p class="muted pad">Caricamento…</p></div>`;
    w.querySelector('[data-x]').onclick = close;
    if (ann) {
      w.querySelector('.sheet-body').innerHTML = titolo + `<p class="ann-msg">Lezione annullata${ann.motivo ? ': ' + esc(ann.motivo) : ''}</p>`;
      return;
    }
    const admin = S.sess.role === 'admin';
    let lista;
    try {
      lista = admin
        ? partecipanti(ds, slotId).map(i => ({ id: i.id, nome: i.nome, iniziale: (i.cognome || '').trim().slice(0, 1).toUpperCase(), soprannome: i.soprannome, assente: !!assenza(i.id, ds, slotId) }))
        : await DB.presenzeLezione(ds, slotId);
    }
    catch (e) { w.querySelector('.sheet-body').innerHTML = titolo + `<p class="muted pad">${esc(e.message)}</p>`; return; }
    const nomeP = p => esc((p.soprannome || '').trim() || (p.nome + (p.iniziale ? ' ' + p.iniziale + '.' : '')));
    const avP = p => (p.soprannome || '').trim() ? p.soprannome.trim().slice(0, 2).toUpperCase() : (p.nome[0] || '') + (p.iniziale || '');
    lista.sort((a, b) => nomeP(a).localeCompare(nomeP(b)));
    const pres = lista.filter(p => !p.assente), ass = lista.filter(p => p.assente);
    const futura = ds >= today();
    const li = (arr, cls) => arr.length ? '<ul class="pres-list ' + cls + '">' + arr.map(p => p.id
        ? `<li><button class="pres-row" data-popen="${esc(p.id)}"><span class="av sm">${esc(avP(p))}</span><span class="pn">${nomeP(p)}</span><span class="chev">›</span></button></li>`
        : `<li><span class="av sm">${esc(avP(p))}</span>${nomeP(p)}</li>`).join('') + '</ul>' : '<p class="muted small">Nessuno</p>';
    w.querySelector('.sheet-body').innerHTML = titolo + `
      <div class="counts big"><span class="cnt ok">${pres.length} ${futura ? (pres.length === 1 ? 'sarà presente' : 'saranno presenti') : (pres.length === 1 ? 'presente' : 'presenti')}</span><span class="cnt ko">${ass.length} ${ass.length === 1 ? 'assente' : 'assenti'}</span></div>
      <h3 class="sec-t">${futura ? 'Ci saranno' : 'Presenti'} · ${pres.length}</h3>${li(pres, 'ok')}
      <h3 class="sec-t">Assenti · ${ass.length}</h3>${li(ass, 'ko')}
      <p class="hint">Gli iscritti risultano presenti salvo assenza segnalata.${admin ? ' Tocca un nome per aprire la scheda.' : ''}</p>`;
    w.querySelectorAll('[data-popen]').forEach(b => b.onclick = () => openScheda(b.dataset.popen));
  }



  /* ------------------------------------------------------------------ avvisi */
  function avvisiVisibili() {
    const av = (S.d && S.d.avvisi) || [];
    if (S.sess.role === 'admin') return av.filter(a => a.per_admin);
    const me = S.sess.iscritto; return me ? ING.avvisi(me).concat(av.filter(a => a.destinatario_iscritto === me.id)) : [];
  }
  // gli avvisi degli ingressi sono calcolati sul telefono (id 'ING:…'): lo stato "letto" resta lì; gli altri vanno al database
  async function segnaLettiMisti(ids) {
    const virt = ids.filter(x => ING.eVirtuale(x)), reali = ids.filter(x => !ING.eVirtuale(x));
    if (virt.length) ING.segnaLetti(virt);
    if (reali.length) await DB.segnaLetti(reali);
  }
  function quoteMeseMancanti() {
    if (S.sess.role !== 'admin' || !S.d) return [];
    const m = meseCorrente();
    return veri().filter(i => i.attivo !== false && statoMese(i, m).c === 'due')
      .sort((a, b) => (a.cognome + a.nome).localeCompare(b.cognome + b.nome));
  }
  function nonLetti() { return avvisiVisibili().filter(a => !a.letto); }
  function badgeAvvisi() { return nonLetti().length + quoteMeseMancanti().length; }
  function registrazioneDi(i) {
    const e = (i.email || '').toLowerCase(); if (!e) return null;
    const r = (S.d.registrazioni || []).find(x => (x.email || '').toLowerCase() === e);
    if (r) return { data: (r.creato || '').slice(0, 10) };
    const c = consensoDi(e); return c ? { data: (c.accettato_il || '').slice(0, 10) } : null;
  }
  const AV_IC = { ingressi: '🎟️', cert_mancante: '❗', modifica: '✏️', cert_30: '🟡', cert_15: '🟠', cert_scaduto: '🔴', nuovo: '🆕', collegato: '🔗', doppione: '⚠️' };
  function openAvvisi() {
    const w = document.createElement('div');
    w.className = 'sheet';
    document.body.appendChild(w); document.body.classList.add('noscroll');
    const close = () => { w.remove(); document.body.classList.remove('noscroll'); render(); };
    const admin = S.sess.role === 'admin';
    const draw = () => {
      const lista = avvisiVisibili(), nl = nonLetti();
      const notifOk = 'Notification' in window && Notification.permission === 'granted';
      w.innerHTML = `<div class="sheet-top"><button class="icbtn" data-x aria-label="Chiudi">${ic('back')}</button><b>Avvisi</b><span style="width:38px"></span></div>
        <div class="sheet-body">
          ${'Notification' in window && !notifOk && Notification.permission !== 'denied' ? `<div class="card pad notif-ask"><b>Ricevi gli avvisi sul telefono</b><p class="muted small">Ti avvisiamo quando apri l'app e ci sono novità (scadenze certificato${admin ? ', nuovi iscritti' : ''}).</p><button class="btn primary sm" data-notif>Attiva notifiche</button></div>` : ''}
          ${(() => { const qm = quoteMeseMancanti(); if (!admin || !qm.length) return ''; return `<section class="card pad qm"><h3 class="sec-t">💶 Quote di ${esc(nomeMese(meseCorrente()))} da pagare · ${qm.length}</h3>
            <ul class="rlist">${qm.map(i => `<li><span class="inf"><b>${esc(nomeCompleto(i))}</b><small>${quoteArretrate(i).length > 1 ? esc(quoteArretrate(i).length + ' quote in sospeso') : 'Quota del mese'}</small></span><button class="btn sm ghost" data-qopen="${esc(i.id)}">Apri ›</button></li>`).join('')}</ul>
            <p class="hint">Quando segni la quota come pagata nella scheda, l'iscritto sparisce da questo elenco.</p></section>`; })()}
          ${nl.length ? `<button class="btn ghost wide" data-tutti>Segna tutti come letti (${nl.length})</button>` : ''}
          ${lista.length ? '<ul class="avlist">' + lista.map(a => `<li class="${a.letto ? '' : 'new'}">
              <span class="av-ic">${AV_IC[a.tipo] || '🔔'}</span>
              <div class="av-b"><b>${esc(a.titolo)}</b>${a.testo ? `<p>${esc(a.testo)}</p>` : ''}<small>${fmt((a.creato || '').slice(0, 10))}</small>
                <div class="av-act">${admin && a.iscritto_id && S.d.iscritti.some(i => i.id === a.iscritto_id) ? `<button class="link" data-aopen="${esc(a.iscritto_id)}|${esc(a.id)}">Apri scheda ›</button>` : ''}
                ${!a.letto ? `<button class="link" data-aletto="${esc(a.id)}">Segna come letto</button>` : ''}
                ${admin && a.per_admin && a.letto ? `<button class="link muted-l" data-adel="${esc(a.id)}">Elimina</button>` : ''}</div></div></li>`).join('') + '</ul>'
            : '<p class="muted card pad">Nessun avviso.</p>'}
          <p class="hint">Il certificato medico viene controllato ogni mattina: avviso se manca, a 1 mese, a 15 giorni e alla scadenza.</p>
        </div>`;
      w.querySelector('[data-x]').onclick = close;
      const nb = w.querySelector('[data-notif]');
      if (nb) nb.onclick = async () => { try { await Notification.requestPermission(); } catch (e) {} draw(); if (Notification.permission === 'granted') toast('Notifiche attivate'); };
      const tutti = w.querySelector('[data-tutti]');
      if (tutti) tutti.onclick = async () => { await run(() => segnaLettiMisti(nonLetti().map(a => a.id))).catch(() => {}); await leggiDatiSicuro(); draw(); };
      w.querySelectorAll('[data-aletto]').forEach(b => b.onclick = async () => { await run(() => segnaLettiMisti([b.dataset.aletto])).catch(() => {}); await leggiDatiSicuro(); draw(); });
      w.querySelectorAll('[data-adel]').forEach(b => b.onclick = async () => { await run(() => DB.eliminaAvviso(b.dataset.adel)).catch(() => {}); await leggiDatiSicuro(); draw(); });
      w.querySelectorAll('[data-qopen]').forEach(b => b.onclick = () => {
        openScheda(b.dataset.qopen);
        // quando la scheda si chiude, ridisegna gli avvisi con i dati aggiornati
        const obs = new MutationObserver(() => { if (document.querySelectorAll('.sheet').length === 1) { obs.disconnect(); draw(); } });
        obs.observe(document.body, { childList: true });
      });
      w.querySelectorAll('[data-aopen]').forEach(b => b.onclick = async () => {
        const [iid, aid] = b.dataset.aopen.split('|');
        const a = (S.d.avvisi || []).find(x => x.id === aid);
        if (a && !a.letto) { try { await DB.segnaLetti([aid]); await leggiDati(); } catch (e) {} }
        draw(); openScheda(iid);
      });
    };
    draw();
  }
  // notifica di sistema per gli avvisi nuovi (all'apertura dell'app)
  async function notificaNuovi() {
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      const KEY = 'sct-avvisi-notificati';
      let fatti = []; try { fatti = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) {}
      const nuovi = nonLetti().filter(a => !fatti.includes(a.id)).slice(0, 3);
      if (!nuovi.length) return;
      const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
      for (const a of nuovi) {
        const opt = { body: a.testo || '', icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'sct-' + a.id };
        if (reg && reg.showNotification) await reg.showNotification('Training Lab · ' + a.titolo, opt);
        else new Notification('Training Lab · ' + a.titolo, opt);
      }
      fatti = fatti.concat(nuovi.map(a => a.id)).slice(-300);
      try { localStorage.setItem(KEY, JSON.stringify(fatti)); } catch (e) {}
    } catch (e) { /* notifiche non disponibili */ }
  }
  // banner fisso per i certificati scaduti
  function bannerCertificati() {
    if (S.sess.role === 'admin') {
      const sc = veri().filter(i => i.attivo !== false && statoCert(i).c === 'red');
      const ys = veri().filter(i => i.attivo !== false && statoCert(i).c === 'yellow');
      if (!sc.length && !ys.length) return '';
      return `<button class="alert-b ${sc.length ? 'red' : 'yellow'}" data-gocert><span class="ab-t">${sc.length ? `<span>🔴 <b>${sc.length}</b> ${sc.length === 1 ? 'certificato scaduto o mancante' : 'certificati scaduti o mancanti'}</span>` : ''}${ys.length ? `<span>🟡 <b>${ys.length}</b> in scadenza</span>` : ''}</span><span class="ab-go">Vedi ›</span></button>`;
    }
    return problemiIscritto(S.sess.iscritto).map(p => `<div class="alert-b ${p.c} static">${p.c === 'red' ? '🔴' : '🟡'} <span><b>${esc(p.t)}</b> ${esc(p.d)}</span></div>`).join('');
  }
  function problemiIscritto(me) {
    if (!me) return [];
    const out = [], c = statoCert(me), s = statoIscr(me), arr = quoteArretrate(me);
    if (c.c === 'red') out.push({ c: 'red', t: 'Certificato medico ' + (me.certificato_scadenza ? 'scaduto' : 'mancante') + '.', d: (me.certificato_scadenza ? 'È scaduto il ' + fmt(me.certificato_scadenza) + '. ' : '') + 'Consegna il nuovo certificato all\'allenatore.' });
    else if (c.c === 'yellow') out.push({ c: 'yellow', t: 'Certificato in scadenza.', d: 'Scade il ' + fmt(me.certificato_scadenza) + ': prenota la visita.' });
    if (s.c === 'red') out.push({ c: 'red', t: me.scadenza_iscrizione ? 'Iscrizione scaduta.' : 'Iscrizione da completare.', d: me.scadenza_iscrizione ? 'È scaduta il ' + fmt(me.scadenza_iscrizione) + ': rinnovala con l\'allenatore.' : 'Completa l\'iscrizione con l\'allenatore.' });
    else if (s.c === 'yellow') out.push({ c: 'yellow', t: 'Iscrizione in scadenza.', d: 'Scade il ' + fmt(me.scadenza_iscrizione) + ': ricordati di rinnovarla.' });
    if (arr.length) out.push({ c: 'red', t: arr.length === 1 ? 'Quota da pagare.' : arr.length + ' quote da pagare.', d: arr.map(nomeMese).join(', ') + (S.d.settings.quota_mensile ? ' · € ' + Number(S.d.settings.quota_mensile).toLocaleString('it-IT', { minimumFractionDigits: 2 }) + ' al mese' : '') + '.' });
    ING.problemi(me).forEach(x => out.push(x));   // ne mancano due / ne manca uno / terminati
    return out;
  }
  // promemoria a ogni apertura dell'app (iscritto)
  let ultimoPromemoria = 0;
  async function promemoriaApertura() {
    if (S.sess.role !== 'iscritto' || !S.sess.iscritto) return;
    const pr = problemiIscritto(S.sess.iscritto);
    ultimoPromemoria = Date.now();
    if (!pr.length) return;
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
        const body = pr.map(p => p.t + ' ' + p.d).join('\n'), opt = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'sct-promemoria', renotify: true };
        if (reg && reg.showNotification) await reg.showNotification('Training Lab · Promemoria', opt); else new Notification('Training Lab · Promemoria', opt);
      }
    } catch (e) {}
    modal('<h3>Promemoria</h3>' + pr.map(p => `<div class="alert-b ${p.c} static">${p.c === 'red' ? '🔴' : '🟡'} <span><b>${esc(p.t)}</b> ${esc(p.d)}</span></div>`).join('') +
      ('Notification' in window && Notification.permission === 'default' ? '<button class="btn ghost wide" data-notif2>Ricevi i promemoria anche come notifica</button>' : '') +
      '<div class="m-row"><button class="btn primary" data-close>Ho capito</button></div>', (w) => {
        const nb = w.querySelector('[data-notif2]');
        if (nb) nb.onclick = async () => { try { await Notification.requestPermission(); } catch (e) {} nb.remove(); };
      });
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && S.sess && S.d && Date.now() - ultimoPromemoria > 30 * 60 * 1000) promemoriaApertura();
  });

  /* ------------------------------------------------------------------ eventi */
  function eventiDel(ds) { return (S.d.eventi || []).filter(e => e.data === ds); }
  function hm(t) { return t ? String(t).slice(0, 5) : ''; }
  function mapsUrl(e) {
    if (e.maps_url) return e.maps_url;
    return e.luogo ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(e.luogo) : '';
  }
  function costoTxt(c) {
    if (c === null || c === undefined || c === '') return '';
    const n = Number(c);
    return n === 0 ? 'Gratuito' : '€ ' + n.toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function partecipo(e) { const me = S.sess.iscritto; return !!me && (S.d.pe || []).some(p => p.evento_id === e.id && p.iscritto_id === me.id); }
  function nPart(e) {
    if (S.sess.role === 'admin') return (S.d.pe || []).filter(p => p.evento_id === e.id).length;
    return (S.d.conteggi || {})[e.id] || 0;
  }
  function eventoCard(e, compatto) {
    const admin = S.sess.role === 'admin', passato = e.data < today(), url = mapsUrl(e), n = nPart(e), io = partecipo(e);
    const d = parse(e.data), costo = costoTxt(e.costo);
    let azioni = '';
    if (admin) azioni = `<button class="btn sm ghost" data-ev-list="${e.id}">${ic('isc')} Partecipanti · ${n}</button><button class="btn sm ghost" data-ev-edit="${e.id}">${ic('edit')} Modifica</button>`;
    else if (!passato) azioni = (io
      ? `<button class="btn sm ok-b" data-ev-part="${e.id}|0">✓ Partecipo</button>`
      : `<button class="btn sm primary" data-ev-part="${e.id}|1">Partecipo</button>`) + `<button class="btn sm ghost" data-ev-chi="${e.id}">${ic('isc')} Chi partecipa · ${n}</button>`;
    else azioni = (io ? '<span class="tag green">Hai partecipato</span>' : '') + `<button class="btn sm ghost" data-ev-chi="${e.id}">${ic('isc')} Chi ha partecipato · ${n}</button>`;
    return `<article class="card evcard${passato ? ' past' : ''}">
      <div class="ev-top"><div class="lc-date ev"><b>${d.getDate()}</b><small>${MESI[d.getMonth()].slice(0, 3)}</small></div>
        <div class="ev-tt"><h3>${esc(e.titolo)}</h3><small class="muted">${esc(GIORNI[d.getDay()])} ${d.getDate()} ${MESI[d.getMonth()].toLowerCase()} ${d.getFullYear()}</small></div>
        ${!admin && io ? '<span class="tag green">Ci sei</span>' : ''}</div>
      <ul class="ev-info">
        ${e.ora ? `<li>${ic('clock')}<span>Ore ${esc(hm(e.ora))}${e.ora_fine ? '–' + esc(hm(e.ora_fine)) : ''}</span></li>` : ''}
        ${e.luogo ? `<li>${ic('pin')}<a href="${esc(url)}" target="_blank" rel="noopener">${esc(e.luogo)}<small>Apri in Maps ›</small></a></li>` : ''}
        ${costo ? `<li>${ic('euro')}<span>${esc(costo)}</span></li>` : ''}
        ${e.note && !compatto ? `<li>${ic('note')}<span class="ev-note">${esc(e.note)}</span></li>` : ''}
        <li>${ic('isc')}<span>${n} ${n === 1 ? 'partecipante' : 'partecipanti'}${(() => { const l = (S.d.nomiEventi || {})[e.id] || []; return l.length ? '<span class="ev-nomi">' + l.map(p => esc((p.soprannome || '').trim() || (p.nome + (p.iniziale ? ' ' + p.iniziale + '.' : '')))).join(', ') + '</span>' : ''; })()}</span></li>
      </ul>
      ${azioni ? `<div class="ev-act">${azioni}</div>` : ''}
    </article>`;
  }
  function eventiGiorno(ds) {
    const evs = eventiDel(ds);
    if (!evs.length) return '';
    return `<h3 class="sec-t">Eventi del giorno</h3>` + evs.map(e => eventoCard(e)).join('');
  }
  function viewEventi() {
    const admin = S.sess.role === 'admin', t = today();
    const evs = (S.d.eventi || []).slice().sort((a, b) => (a.data + (a.ora || '')).localeCompare(b.data + (b.ora || '')));
    const futuri = evs.filter(e => e.data >= t), passati = evs.filter(e => e.data < t).reverse();
    return `<section class="hello"><h2>Eventi</h2><p class="muted">${admin ? 'Crea gli eventi del Training Lab: gli iscritti segnano "Partecipo".' : 'Tocca "Partecipo" per segnalare che ci sarai.'}</p></section>
      ${futuri.length ? futuri.map(e => eventoCard(e)).join('') : '<p class="muted card pad">Nessun evento in programma.</p>'}
      ${passati.length ? `<details class="past-box"><summary>Eventi passati · ${passati.length}</summary>${passati.slice(0, 30).map(e => eventoCard(e, true)).join('')}</details>` : ''}
      ${admin ? `<button class="fab" id="b-newev" aria-label="Nuovo evento">${ic('plus')}</button>` : ''}`;
  }
  function openEventoForm(id) {
    const e = id ? Object.assign({}, S.d.eventi.find(x => x.id === id)) : { titolo: '', data: S.day >= today() ? S.day : today(), ora: '', ora_fine: '', luogo: '', maps_url: '', costo: '', note: '' };
    const w = document.createElement('div');
    w.className = 'sheet';
    document.body.appendChild(w); document.body.classList.add('noscroll');
    const close = () => { w.remove(); document.body.classList.remove('noscroll'); };
    w.innerHTML = `<div class="sheet-top"><button class="icbtn" data-x aria-label="Chiudi">${ic('back')}</button><b>${id ? 'Modifica evento' : 'Nuovo evento'}</b>
        ${id ? `<button class="icbtn" data-del aria-label="Elimina">${ic('trash')}</button>` : '<span style="width:38px"></span>'}</div>
      <div class="sheet-body"><form class="form" id="f-ev">
        <label>Titolo *<input class="inp" name="titolo" maxlength="120" required value="${esc(e.titolo)}" placeholder="es. Uscita in MTB, Cena sociale…"></label>
        <label>Data *<input class="inp" type="date" name="data" required value="${esc(e.data)}"></label>
        <div class="two"><label>Ora inizio<input class="inp" type="time" name="ora" value="${esc(hm(e.ora))}"></label>
        <label>Ora fine<input class="inp" type="time" name="ora_fine" value="${esc(hm(e.ora_fine))}"></label></div>
        <label>Luogo<input class="inp" name="luogo" maxlength="200" value="${esc(e.luogo || '')}" placeholder="es. Rifugio Campo dei Fiori, Varese"><small class="hint">Toccando il luogo si apre Google Maps per raggiungerlo.</small></label>
        <label>Link Maps (facoltativo)<input class="inp" name="maps_url" type="url" maxlength="500" value="${esc(e.maps_url || '')}" placeholder="Incolla il link di condivisione di Google Maps"><small class="hint">Se lo lasci vuoto viene usato l'indirizzo scritto sopra.</small></label>
        <label>Costo (€)<input class="inp" name="costo" type="number" min="0" step="0.5" inputmode="decimal" value="${e.costo === null || e.costo === undefined ? '' : esc(e.costo)}" placeholder="0 = gratuito, vuoto = non indicato"></label>
        <label>Note<textarea class="inp" name="note" rows="4" maxlength="2000" placeholder="Cosa portare, ritrovo, abbigliamento…">${esc(e.note || '')}</textarea></label>
      </form></div>
      <div class="sheet-foot"><button class="btn primary big" id="b-saveev">${id ? 'Salva evento' : 'Crea evento'}</button></div>`;
    w.querySelector('[data-x]').onclick = close;
    const f = w.querySelector('#f-ev');
    const del = w.querySelector('[data-del]');
    if (del) del.onclick = async () => {
      if (!await confirmBox('Eliminare l\'evento?', e.titolo + ' — verranno cancellate anche le partecipazioni.', 'Elimina')) return;
      await run(() => DB.deleteEvento(id), 'Evento eliminato').catch(() => {}); close(); await ricarica();
    };
    w.querySelector('#b-saveev').onclick = async () => {
      const fd = new FormData(f), o = { id: id || undefined };
      ['titolo', 'data', 'ora', 'ora_fine', 'luogo', 'maps_url', 'note'].forEach(k => o[k] = (fd.get(k) || '').toString().trim());
      const c = (fd.get('costo') || '').toString().trim(); o.costo = c === '' ? null : Math.max(0, Number(c.replace(',', '.')) || 0);
      if (!o.titolo) return toast('Inserisci il titolo', 'err');
      if (!o.data) return toast('Inserisci la data', 'err');
      if (o.ora && o.ora_fine && o.ora_fine <= o.ora) return toast('L\'ora di fine deve essere dopo l\'inizio', 'err');
      if (o.maps_url && !/^https?:\/\//i.test(o.maps_url)) return toast('Il link Maps deve iniziare con https://', 'err');
      const saved = await run(() => DB.saveEvento(o), id ? 'Evento salvato' : 'Evento creato').catch(() => null);
      if (!saved) return;
      close(); S.day = o.data; await ricarica();
    };
  }
  async function openChiPartecipa(id) {
    const e = (S.d.eventi || []).find(x => x.id === id); if (!e) return;
    const w = document.createElement('div');
    w.className = 'sheet';
    document.body.appendChild(w); document.body.classList.add('noscroll');
    const close = () => { w.remove(); document.body.classList.remove('noscroll'); };
    const head = `<div class="sheet-top"><button class="icbtn" data-x aria-label="Chiudi">${ic('back')}</button><b>Chi partecipa</b><span style="width:38px"></span></div>
      <div class="sheet-body"><div class="pres-h"><div class="lc-date ev"><b>${parse(e.data).getDate()}</b><small>${MESI[parse(e.data).getMonth()].slice(0, 3)}</small></div>
      <div><h2>${esc(e.titolo)}</h2><p class="muted">${esc(fmtLong(e.data))}${e.ora ? ' · ore ' + esc(hm(e.ora)) : ''}</p></div></div>`;
    w.innerHTML = head + '<p class="muted pad">Caricamento…</p></div>';
    w.querySelector('[data-x]').onclick = close;
    let lista;
    try { lista = await DB.partecipantiEvento(id); } catch (er) { w.querySelector('.sheet-body p.muted').textContent = er.message; return; }
    const me = S.sess.iscritto, io = partecipo(e);
    const nomeP = p => (p.soprannome || '').trim() || (p.nome + (p.iniziale ? ' ' + p.iniziale + '.' : ''));
    const avP = p => (p.soprannome || '').trim() ? p.soprannome.trim().slice(0, 2).toUpperCase() : (p.nome[0] || '') + (p.iniziale || '');
    w.innerHTML = head + `<div class="counts big"><span class="cnt ok">${lista.length} ${lista.length === 1 ? 'partecipante' : 'partecipanti'}</span>${io ? '<span class="cnt">Ci sei anche tu</span>' : ''}</div>
      ${lista.length ? '<ul class="pres-list ok">' + lista.map(p => `<li><span class="av sm">${esc(avP(p))}</span>${esc(nomeP(p))}</li>`).join('') + '</ul>' : '<p class="muted small">Ancora nessuno: sii il primo!</p>'}
      </div>`;
    w.querySelector('[data-x]').onclick = close;
    void me;
  }
  function openEventoPartecipanti(id) {
    const e = S.d.eventi.find(x => x.id === id); if (!e) return;
    const ids = (S.d.pe || []).filter(p => p.evento_id === id).map(p => p.iscritto_id);
    const lista = S.d.iscritti.filter(i => ids.includes(i.id)).sort((a, b) => (a.nome + a.cognome).localeCompare(b.nome + b.cognome));
    const altri = veri().filter(i => i.attivo !== false && !ids.includes(i.id)).sort((a, b) => (a.nome + a.cognome).localeCompare(b.nome + b.cognome));
    const w = document.createElement('div');
    w.className = 'sheet';
    document.body.appendChild(w); document.body.classList.add('noscroll');
    const close = () => { w.remove(); document.body.classList.remove('noscroll'); };
    const tot = lista.length, costo = Number(e.costo) || 0;
    w.innerHTML = `<div class="sheet-top"><button class="icbtn" data-x aria-label="Chiudi">${ic('back')}</button><b>Partecipanti</b><span style="width:38px"></span></div>
      <div class="sheet-body">
        <div class="pres-h"><div class="lc-date ev"><b>${parse(e.data).getDate()}</b><small>${MESI[parse(e.data).getMonth()].slice(0, 3)}</small></div>
          <div><h2>${esc(e.titolo)}</h2><p class="muted">${esc(fmtLong(e.data))}${e.ora ? ' · ore ' + esc(hm(e.ora)) : ''}</p></div></div>
        <div class="counts big"><span class="cnt ok">${tot} ${tot === 1 ? 'partecipante' : 'partecipanti'}</span>${costo ? `<span class="cnt">Totale quote € ${(tot * costo).toLocaleString('it-IT', { minimumFractionDigits: 2 })}</span>` : ''}</div>
        <h3 class="sec-t">Partecipano · ${tot}</h3>
        ${tot ? '<ul class="pres-list ok">' + lista.map(i => `<li><button class="pres-row" data-popen="${esc(i.id)}"><span class="av sm">${esc(inizialiVis(i))}</span><span class="pn">${esc(nomeVisibile(i))}</span><span class="chev">›</span></button></li>`).join('') + '</ul>' : '<p class="muted small">Ancora nessuno.</p>'}
        ${altri.length ? `<h3 class="sec-t">Aggiungi un iscritto</h3><select class="inp" id="ev-add"><option value="">Scegli…</option>${altri.map(i => `<option value="${esc(i.id)}">${esc(nomeCompleto(i))}</option>`).join('')}</select>` : ''}
        <p class="hint">Tocca un nome per aprire la scheda.</p>
      </div>`;
    w.querySelector('[data-x]').onclick = close;
    w.querySelectorAll('[data-popen]').forEach(b => b.onclick = () => openScheda(b.dataset.popen));
    const add = w.querySelector('#ev-add');
    if (add) add.onchange = async () => {
      if (!add.value) return;
      await run(() => DB.partecipa(id, add.value, true), 'Partecipante aggiunto').catch(() => {});
      await ricarica(); close(); openEventoPartecipanti(id);
    };
  }

  /* -------------------------------------------------------- lezioni (iscritto) */
  function viewLezioni() {
    const me = S.sess.iscritto;
    const out = [];
    let ds = today();
    for (let k = 0; k < 60 && out.length < 12; k++) {
      slotsDel(ds).filter(s => (me.lezioni || []).includes(s.id)).forEach(s => out.push([ds, s]));
      ds = addDays(ds, 1);
    }
    const bd = compleannoIl(me.data_nascita, today());
    return `${bd ? `<section class="card pad bday big"><h2>🎂 Buon compleanno, ${esc((me.soprannome || '').trim() || me.nome)}!</h2><p>Tanti auguri da tutto il Training Lab dello Sci Club Taino!</p></section>` : ''}${bannerCertificati()}${installHtml()}<section class="hero"><h2>Ciao ${esc((me.soprannome || '').trim() || me.nome)}!</h2>
      <p>${out.length ? 'Prossima lezione: <b>' + esc(out[0][0] === today() ? 'oggi' : fmtLong(out[0][0])) + '</b> alle ' + esc(out[0][1].inizio) : 'Nessuna lezione in programma.'}</p>
      <small>Risulti sempre presente: se non puoi venire, segnala l'assenza.</small></section>
      ${ALL.oggiHtml(today())}
      ${ING.cardUtente(me)}
      ${hiftCard()}
      ${statoCards(me)}
      ${(() => { const ev = (S.d.eventi || []).filter(e => e.data >= today()).slice(0, 2); return ev.length ? '<h3 class="sec-t">Prossimi eventi</h3>' + ev.map(e => eventoCard(e, true)).join('') : ''; })()}
      <h3 class="sec-t">Prossime lezioni</h3>
      ${out.length ? out.map(x => lezioneCard(x[0], x[1])).join('') : '<p class="muted card pad">Nessuna lezione in programma.</p>'}
      ${mesiCorsoHtml()}`;
  }
  /* pulsante HIFT Lab (attivabile dall'amministratore in Impostazioni) */
  function hiftEscluso(id) { const h = S.d.settings.hift; return !!(h && id && (h.esclusi || []).includes(id)); }
  function hiftLink() {
    const h = S.d.settings.hift, me = S.sess && S.sess.iscritto;
    if (!h || !h.attivo || !/^https:\/\//.test(h.url || '')) return null;
    return me && hiftEscluso(me.id) ? null : h;
  }
  async function salvaEsclusioneHift(id, escludi) {
    const h = Object.assign({}, S.d.settings.hift);
    h.esclusi = (h.esclusi || []).filter(x => x !== id).concat(escludi ? [id] : []);
    return run(() => DB.saveSettings(Object.assign({}, S.d.settings, { hift: h })), escludi ? 'Pulsante HIFT Lab disattivato per questo iscritto' : 'Pulsante HIFT Lab attivato per questo iscritto').catch(() => null);
  }
  function hiftCard() {
    const h = hiftLink(); if (!h) return '';
    return `<a class="card hift-link" href="${esc(h.url)}" target="_blank" rel="noopener"><img src="icons/hift-lab.png" alt="" width="84" height="112"><div><b>HIFT Lab</b><small>Allenamenti funzionali: WOD, HIFT Method, programmi personali, diario e progressi</small></div><span aria-hidden="true">↗</span></a>`;
  }
  function statoCards(i) {
    const admin = S.sess.role === 'admin';
    const c = statoCert(i), s = statoIscr(i), q = statoQuota(i);
    void admin;
    return `<div class="stati">
      <div class="st ${c.c}"><small>Certificato medico</small><b>${esc(c.t)}</b></div>
      <div class="st ${s.c}"><small>Iscrizione</small><b>${esc(s.t)}</b></div>
      ${q ? `<div class="st ${q.c}"><small>Quota mensile</small><b>${esc(q.t)}</b></div>` : ''}</div>`;
  }
  function viewMe() {
    const me = S.sess.iscritto;
    return `<section class="card pad">
      <div class="sch-head"><span class="av big">${esc(iniziali(me))}</span><div><h2>${esc(nomeCompleto(me))}</h2><p class="muted">${esc(lezioniTesto(me))}</p></div></div>
      <dl class="info">
        ${me.soprannome ? `<dt>Soprannome</dt><dd>${esc(me.soprannome)}</dd>` : ''}
        <dt>Data di nascita</dt><dd>${fmt(me.data_nascita)}</dd>
        <dt>Telefono</dt><dd>${esc(me.telefono || '—')}</dd>
        <dt>Email</dt><dd>${esc(me.email || '—')}</dd>
        <dt>Iscritto dal</dt><dd>${fmt(me.data_iscrizione)}</dd>
        <dt>Iscrizione</dt><dd>${me.scadenza_iscrizione ? 'scade il ' + fmt(me.scadenza_iscrizione) : 'da completare'}</dd>
        <dt>Certificato</dt><dd>${me.certificato_tipo === 'agonistico' ? 'Agonistico' : 'Non agonistico'}<br><b>scade il ${fmt(me.certificato_scadenza)}</b></dd>
      </dl>
      <button class="link" data-inf>Informativa privacy</button></section>
      <form class="card pad" id="f-me">
        <h3 class="sec-t">Modifica i tuoi dati</h3>
        <div class="two"><label>Nome *<input class="inp" name="nome" maxlength="60" required value="${esc(me.nome)}"></label>
        <label>Cognome<input class="inp" name="cognome" maxlength="60" value="${esc(me.cognome || '')}"></label></div>
        <label>Data di nascita<input class="inp" type="date" name="data_nascita" max="${today()}" min="1920-01-01" value="${esc(me.data_nascita || '')}"></label>
        <button class="btn primary big" type="submit">Salva</button>
        <p class="hint">Gli altri dati (telefono, email, iscrizione, certificato, quote) li aggiorna l'allenatore.</p>
      </form>
      ${statoCards(me)}
      ${ING.isIngressi(me) ? ING.cardUtente(me, true) : quoteGrid(me)}
      ${hiftCard()}
      ${installHtml()}
      ${DB.mode === 'online' && !S.sess.anteprima ? `<button class="btn ghost wide" id="b-pw">Cambia password</button><button class="btn ghost wide" id="b-logout">${ic('out')} Esci</button>` : ''}
      <button class="btn ghost wide" data-checkupd>Controlla aggiornamenti</button>
      <p class="ver">Versione ${esc(window.APP_VERSION)}</p>`;
  }

  function quoteGrid(me) {
    if (me.quota_attiva === false) return '<section class="card pad"><h3 class="sec-t">Quote mensili</h3><p class="muted">Per te la quota mensile non è dovuta.</p></section>';
    const mesi = mesiStagione(), mc = meseCorrente();
    if (!mesi.length) return '';
    return `<section class="card pad"><h3 class="sec-t">Le tue quote mensili${S.d.settings.quota_mensile ? ' · € ' + esc(S.d.settings.quota_mensile) : ''}</h3>
      <div class="mesi">${mesi.map(m => { const sm = statoMese(me, m);
        return `<div class="mese ${sm.c}${sm.nd ? ' nd' : ''}${m === mc ? ' cur' : ''}" title="${esc(sm.d)}"><small>${MESI[Number(m.slice(5)) - 1].slice(0, 3)}</small><b>${sm.t}</b></div>`; }).join('')}</div>
      <p class="hint">✓ pagata · ✕ da pagare · – prima della tua iscrizione · — mese senza corso · ⊘ non dovuta</p></section>`;
  }
  function mesiCorsoHtml() {
    const mesi = mesiStagione(); if (!mesi.length) return '';
    return `<section class="card pad"><h3 class="sec-t">Mesi del corso</h3><div class="mchips">${mesi.map(m => `<span class="mchip${meseAttivo(m) ? ' on' : ''}">${MESI[Number(m.slice(5)) - 1].slice(0, 3)}${meseAttivo(m) ? '' : ' · no'}</span>`).join('')}</div>
      <p class="hint">In rosso i mesi con allenamenti, in grigio quelli senza corso.</p></section>`;
  }

  /* --------------------------------------------------------------- iscritti */
  function viewIscritti() {
    const all = veri().sort((a, b) => (a.cognome + a.nome).localeCompare(b.cognome + b.nome));
    const cnt = {
      cert: all.filter(i => i.attivo !== false && statoCert(i).c !== 'green').length,
      iscr: all.filter(i => i.attivo !== false && statoIscr(i).c !== 'green').length,
      quota: all.filter(i => i.attivo !== false && statoQuota(i).c === 'red').length
    };
    const q = S.q.toLowerCase();
    let list = all.filter(i => !q || (nomeCompleto(i) + ' ' + (i.cognome + ' ' + i.nome) + ' ' + (i.telefono || '') + ' ' + (i.email || '')).toLowerCase().includes(q));
    if (S.filtro === 'cert') list = list.filter(i => i.attivo !== false && statoCert(i).c !== 'green');
    if (S.filtro === 'iscr') list = list.filter(i => i.attivo !== false && statoIscr(i).c !== 'green');
    if (S.filtro === 'quota') list = list.filter(i => i.attivo !== false && statoQuota(i).c === 'red');
    if (S.filtro === 'inattivi') list = list.filter(i => i.attivo === false);
    // "Tutti": attivi e disabilitati insieme; i disabilitati compaiono in trasparenza
    const f = (k, t, n) => `<button class="chip${S.filtro === k ? ' on' : ''}" data-filtro="${k}">${t}${n != null ? ' <b>' + n + '</b>' : ''}</button>`;
    const emails = new Set(all.map(i => (i.email || '').toLowerCase()).filter(Boolean));
    const nuove = (S.d.registrazioni || []).filter(r => r.email && !emails.has(r.email.toLowerCase()) && r.email.toLowerCase() !== (S.sess.email || ''));
    const reqHtml = nuove.length ? `<section class="card pad req"><h3 class="sec-t">Nuove registrazioni da abilitare · ${nuove.length}</h3>
      <ul class="rlist">${nuove.map(r => `<li><span class="inf"><b>${esc((r.cognome + ' ' + r.nome).trim() || r.email)}</b><small>${esc(r.email)}${r.data_nascita ? ' · nato/a il ' + fmt(r.data_nascita) : ''}</small></span>
      <button class="btn sm primary" data-reg="${esc(r.user_id)}">Crea scheda</button></li>`).join('')}</ul>
      <p class="hint">Si sono registrati nell'app ma non hanno ancora una scheda: creala e potranno entrare.</p></section>` : '';
    const bdays = compleanniHtml(prossimiCompleanni(7), 'Compleanni nei prossimi 7 giorni');
    return segIscritti('iscritti') + bannerCertificati() + reqHtml + bdays + `
      <div class="search"><input class="inp" id="q" type="search" placeholder="Cerca per nome, telefono, email…" value="${esc(S.q)}"></div>
      <div class="chips">${f('tutti', 'Tutti', all.length)}${f('cert', 'Certificati', cnt.cert)}${f('iscr', 'Iscrizioni', cnt.iscr)}${f('quota', 'Quote', cnt.quota)}${f('inattivi', 'Disabilitati', all.filter(i => i.attivo === false).length)}</div>
      <div class="legend l2"><span><i class="dot green">C</i>Certificato</span><span><i class="dot green">I</i>Iscrizione</span><span><i class="dot green">Q</i>Quota mese</span></div>
      <ul class="ilist card">${list.length ? list.map(i => `
        <li class="${i.attivo === false ? 'dis' : ''}"><button class="irow" data-open="${i.id}">
          <span class="av">${esc(iniziali(i))}</span>
          <span class="inf"><b>${esc((i.cognome ? i.cognome + ' ' : '') + i.nome)}${i.soprannome ? ' <small class="muted">“' + esc(i.soprannome) + '”</small>' : ''}</b><small>${i.attivo === false ? '<span class="tag gray">Frequenza disabilitata</span>' : esc(lezioniTesto(i))}${DB.mode === 'online' ? (registrazioneDi(i) ? ' · 📱' : ' · <span class="noreg">non registrato</span>') : ''}</small></span>
          <span class="dots">${dot(statoCert(i), 'C')}${dot(statoIscr(i), 'I')}${dot(statoQuota(i), 'Q')}</span>
        </button></li>`).join('') : '<li class="muted pad">Nessun iscritto' + (S.q || S.filtro !== 'tutti' ? ' con questi criteri' : ': tocca + per aggiungerne uno') + '.</li>'}</ul>
      <button class="fab" id="b-new" aria-label="Nuovo iscritto">${ic('plus')}</button>`;
  }

  /* -------------------------------------------- griglia quote (solo amministratore) */
  function segIscritti(cur) {
    return `<div class="seg" role="tablist"><button type="button" class="${cur === 'iscritti' ? 'on' : ''}" data-vista="iscritti">Elenco</button><button type="button" class="${cur === 'quote' ? 'on' : ''}" data-vista="quote">Griglia quote</button><button type="button" class="${cur === 'ingressi' ? 'on' : ''}" data-vista="ingressi">Ingressi</button></div>`;
  }
  function viewQuote() {
    if (S.sess.role !== 'admin' || S.sess.anteprima) return '';   // protezione: dati visibili solo all'amministratore
    const mesi = mesiStagione(), mc = meseCorrente();
    const tutti = veri().sort((a, b) => ((a.cognome || '') + ' ' + a.nome).localeCompare((b.cognome || '') + ' ' + b.nome));
    const righe = tutti.map(i => {
      const celle = mesi.map(m => statoMese(i, m));
      return { i, celle, arr: celle.filter(c => c.c === 'due').length };
    }).filter(r => r.i.attivo !== false || r.celle.some(c => c.c === 'paid' || c.c === 'due'));   // i disabilitati restano finché hanno mesi pagati o da pagare
    const inRegola = righe.filter(r => !r.arr).length, inArretrato = righe.length - inRegola;
    const lista = S.soloDovuti ? righe.filter(r => r.arr) : righe;
    const nomeR = i => (i.cognome ? i.cognome + ' ' : '') + i.nome;
    const aggTxt = new Date(S.agg || Date.now()).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
    const head = mesi.map(m => `<th class="${m === mc ? 'cur' : ''}${meseAttivo(m) ? '' : ' off'}" scope="col">${esc(MESI[Number(m.slice(5)) - 1].slice(0, 3))}<small>${esc(m.slice(2, 4))}</small></th>`).join('');
    // totali in euro: quote pagate × quota mensile impostata in Impostazioni
    const q = Number(S.d.settings.quota_mensile) || 0, arr2 = n => Math.round(n * 100) / 100;
    const eur = n => arr2(n).toLocaleString('it-IT', { minimumFractionDigits: Number.isInteger(arr2(n)) ? 0 : 2, maximumFractionDigits: 2 });
    const euro = n => '€ ' + arr2(n).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    let totP = 0, totD = 0;
    const foot = mesi.map(m => {
      let p = 0, d = 0; righe.forEach(r => { const c = r.celle[mesi.indexOf(m)]; if (c.c === 'paid') p++; else if (c.c === 'due') d++; });
      totP += p; totD += d;
      if (!p && !d) return `<td class="${m === mc ? 'cur' : ''}"></td>`;
      return `<td class="${m === mc ? 'cur' : ''}${d ? ' ko' : ' ok'}" title="${p} pagate su ${p + d}${q ? ' · incassato ' + euro(p * q) : ''}"><b>${q ? eur(p * q) : p}</b><small>${p}/${p + d}</small></td>`;
    }).join('');
    const totHtml = mesi.length ? `<section class="card pad qg-tot"><div><small>Totale incassato · stagione</small><b>${q ? euro(totP * q) : '—'}</b><span>${totP} ${totP === 1 ? 'quota pagata' : 'quote pagate'}${q ? ' × ' + euro(q) : ''}</span></div>
      <div class="due"><small>Ancora da incassare</small><b>${q ? euro(totD * q) : '—'}</b><span>${totD} ${totD === 1 ? 'quota non pagata' : 'quote non pagate'}</span></div>
      ${q ? '' : '<p class="hint">Imposta la quota mensile in Impostazioni per vedere i totali in euro.</p>'}</section>` : '';
    return segIscritti('quote') + `
      <div class="qg-sum">${mesi.length ? `<span class="cnt ok">${inRegola} in regola</span><span class="cnt ko">${inArretrato} con quote da pagare</span>` : ''}
        <button type="button" class="chip${S.qgEdit ? ' on' : ''}" data-qg-edit>✏️ Modifica</button>
        <button type="button" class="chip${S.soloDovuti ? ' on' : ''}" data-qg-solo>Solo da pagare</button></div>
      ${S.qgEdit ? `<div class="qg-editbar"><div class="qg-modes" role="group" aria-label="Cosa segnare toccando una cella"><span>✏️ Segna come:</span>
        ${[['paid', '✓ Pagata'], ['none', '✕ Non pagata'], ['nd', '⊘ Non dovuta']].map(m => `<button type="button" class="chip${(S.qgMode || 'paid') === m[0] ? ' on' : ''}" data-qg-mode="${m[0]}" aria-pressed="${(S.qgMode || 'paid') === m[0]}">${m[1]}</button>`).join('')}</div>
        <button type="button" class="link" data-qg-edit>Fine</button></div>` : ''}
      ${mesi.length ? `<div class="qg-wrap${S.qgEdit ? ' edit' : ''}" id="qg"><table class="qg${S.qgEdit ? ' edit' : ''}"><caption class="sr">Quote mensili per iscritto</caption>
        <thead><tr><th class="qg-n" scope="col">Iscritto</th>${head}</tr></thead>
        <tbody>${lista.length ? lista.map(r => `<tr class="${r.i.attivo === false ? 'dis' : ''}"><th class="qg-n" scope="row"><button type="button" data-qg-open="${esc(r.i.id)}" title="${esc(nomeR(r.i))}"><b>${esc(nomeR(r.i))}</b><small class="${r.arr ? 'ko' : 'ok'}">${r.i.attivo === false ? 'disabilitato' + (r.arr ? ' · ' + r.arr + ' da pagare' : '') : r.i.quota_attiva === false ? 'quota non dovuta' : r.arr ? r.arr + ' da pagare' : ING.isIngressi(r.i) ? 'a ingressi' : 'in regola'}</small></button></th>${r.celle.map((c, k) => `<td class="c ${c.c}${c.nd ? ' nd' : ''}${mesi[k] === mc ? ' cur' : ''}"${S.qgEdit ? ` data-qc="${esc(r.i.id)}|${esc(mesi[k])}" role="button" tabindex="0"` : ''} title="${esc(nomeR(r.i) + ' · ' + nomeMese(mesi[k]) + ': ' + c.d + (S.qgEdit ? ' (tocca per cambiare)' : ''))}" aria-label="${esc(nomeR(r.i) + ', ' + nomeMese(mesi[k]) + ': ' + c.d)}">${c.t}</td>`).join('')}</tr>`).join('') : `<tr><td class="qg-empty" colspan="${mesi.length + 1}">${S.soloDovuti ? 'Nessuna quota da pagare 🎉' : 'Nessun iscritto'}</td></tr>`}</tbody>
        <tfoot><tr><th class="qg-n" scope="row">${q ? 'Incassato €' : 'Pagate'}<small>pagate/dovute</small></th>${foot}</tr></tfoot></table></div>` : '<p class="muted card pad">Imposta le date della stagione per vedere i mesi.</p>'}
      ${totHtml}
      <div class="qg-leg"><span><i class="qk paid">✓</i>Pagata</span><span><i class="qk due">✕</i>Da pagare</span><span><i class="qk off">—</i>Senza corso / disabilitato</span><span><i class="qk nd">⊘</i>Non dovuta (segnata a mano)</span><span><i class="qk pre">–</i>Prima dell'iscrizione</span><span><i class="qk fut">·</i>A venire</span></div>
      <p class="hint qg-upd"><span>Aggiornata alle ${esc(aggTxt)} · si aggiorna da sola ogni 30 secondi e a ogni apertura.</span> <button type="button" class="link" id="qg-refresh">Aggiorna ora</button></p>
      <p class="hint">Tocca un nome per aprire la scheda. Con <b>✏️ Modifica</b> segni i pagamenti direttamente dalle celle. Dati visibili solo a te.</p>`;
  }
  // all'apertura la griglia scorre fino al mese corrente
  function posizionaGriglia() {
    if (S.view !== 'quote' || !S._qgPrimo) return;
    S._qgPrimo = false;
    const w = $('#qg'), c = w && w.querySelector('thead th.cur');
    // il mese corrente (con quello precedente) subito dopo la colonna dei nomi
    if (w && c) w.scrollLeft = Math.max(0, c.offsetLeft - 118 - c.offsetWidth - 4);
  }
  // modifica diretta dalla griglia (solo amministratore): una cella = un mese di un iscritto
  let _qCoda = Promise.resolve(), _qOps = 0;
  const _schedaBusy = new Set();
  function applicaPagamentoLocale(id, mese, stato, importo, pagatoIl) {   // stato: 'paid' | 'nd' (non dovuta) | 'none'
    const imp = stato === 'nd' ? 0 : (importo !== undefined ? importo : (Number(S.d.settings.quota_mensile) || null));
    const altri = (S.d.pagamenti || []).filter(p => !(String(p.iscritto_id) === String(id) && String(p.mese).slice(0, 7) === mese));
    S.d.pagamenti = stato !== 'none' ? altri.concat({ iscritto_id: id, mese, importo: imp, pagato_il: pagatoIl || today() }) : altri;
    S._rv = (S._rv || 0) + 1;                  // scarta eventuali letture automatiche partite prima
    document.dispatchEvent(new Event('quote-cambiate'));   // scheda aperta ed elenco si ridisegnano con i nuovi colori
  }
  function conTimeout(pr, ms) {
    return Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(new Error('Salvataggio troppo lento: controlla la connessione. Lo stato reale viene riletto dal database.')), ms))]);
  }
  // imposta una quota come pagata / non pagata (solo amministratore).
  // "Annulla" ripristina il pagamento ORIGINALE (stesso importo e stessa data), non uno nuovo.
  async function impostaQuota(id, mese, stato, conAnnulla, ripristina) {   // stato: 'paid' | 'nd' | 'none'
    if (!S.sess || S.sess.role !== 'admin' || S.sess.anteprima || !S.d) return;
    const i = S.d.iscritti.find(x => x.id === id); if (!i || !/^\d{4}-\d{2}$/.test(mese)) return;
    const nome = ((i.cognome ? i.cognome + ' ' : '') + i.nome).trim();
    const prima = (S.d.pagamenti || []).find(p => String(p.iscritto_id) === String(id) && String(p.mese).slice(0, 7) === mese) || null;
    const statoPrima = statoPagamento(id, mese);
    const imp = ripristina ? ripristina.importo : S.d.settings.quota_mensile, il = ripristina ? ripristina.pagato_il : null;
    applicaPagamentoLocale(id, mese, stato, ripristina ? ripristina.importo : undefined, il);   // subito a video
    if (S.view === 'quote') renderGriglia(); else render();
    // le scritture restano SEMPRE in fila, anche dopo un timeout: l'ultima scrittura è quella dell'ultimo tocco
    const vera = _qCoda.then(() => DB.setPagamento(id, mese, stato !== 'none', imp, il, stato === 'nd'));
    _qCoda = vera.catch(() => {});
    _qOps++;
    const fine = async () => {
      _qOps--;
      if (!_qOps && S.sess && S.sess.role === 'admin') {   // a scrittura davvero finita rilegge dal database: si vede com'è davvero
        try {
          const n = ++_lSeq, nuovo = await DB.loadAll();
          if (!_qOps && n > _lApplied) { _lApplied = n; S.d = nuovo; S._rv = (S._rv || 0) + 1; document.dispatchEvent(new Event('quote-cambiate')); }   // se è arrivato un altro tocco, i dati a video non si toccano
        } catch (e) { toast(e.message || 'Aggiornamento non riuscito', 'err'); }
        if (!_qOps && S.d && S.sess && S.sess.role === 'admin') { if (S.view === 'quote') renderGriglia(); else render(); }
      }
    };
    vera.then(fine, fine);
    try {
      await conTimeout(vera, 20000);   // il timeout serve solo ad avvisare: la scrittura prosegue in fila
      const msg = nome + ' · ' + nomeMese(mese) + ': ' + (stato === 'paid' ? 'segnata pagata' : stato === 'nd' ? 'segnata non dovuta' : 'segnata non pagata');
      if (conAnnulla) toastAzione(msg, 'Annulla', () => impostaQuota(id, mese, statoPrima, false, prima));   // ripristina lo stato (e il pagamento) di prima
      else toast(msg);
    } catch (e) { toast(e.message || 'Salvataggio non riuscito', 'err'); }
  }
  function togglaQuota(id, mese) {
    if (!S.sess || S.sess.role !== 'admin' || S.sess.anteprima || S.view !== 'quote' || !S.d) return;
    // "Segna come": pagata / non pagata / non dovuta. Toccare una cella già in quello stato la riporta a non pagata.
    const att = statoPagamento(id, mese), modo = S.qgMode || 'paid';
    const nuovo = modo === 'none' ? (att === 'none' ? null : 'none') : (att === modo ? 'none' : modo);
    if (nuovo === null) return toast('Questa cella è già segnata non pagata');
    return impostaQuota(id, mese, nuovo, true);
  }
  // ridisegna mantenendo la posizione di scorrimento della griglia e della pagina
  function renderGriglia() {
    const w = $('#qg'), sl = w ? w.scrollLeft : 0, st = w ? w.scrollTop : 0, y = window.scrollY;
    const fk = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.qc : null;   // cella con il focus (tastiera)
    render();
    const n = $('#qg'); if (n) { n.scrollLeft = sl; n.scrollTop = st; }
    window.scrollTo(0, y);
    if (fk) { const el = Array.from(document.querySelectorAll('[data-qc]')).find(e => e.dataset.qc === fk); if (el) el.focus({ preventScroll: true }); }
  }
  // aggiornamento automatico: ogni 30 s mentre la griglia è aperta, e subito quando si torna nell'app
  async function aggiornaGriglia(manuale) {
    if (S.view !== 'quote' || S._qgBusy || _qOps || !S.sess || S.sess.role !== 'admin') return;
    if (!manuale && (document.hidden || document.querySelector('.sheet, .modal-bg') || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || ''))) return;
    S._qgBusy = true;
    try {
      const rv = S._rv || 0;
      const n = ++_lSeq, nuovo = await DB.loadAll();
      // dopo l'attesa: stessa schermata, stesso utente amministratore e nessun altro ricaricamento nel frattempo
      if (S.view !== 'quote' || !S.sess || S.sess.role !== 'admin' || (S._rv || 0) !== rv || document.querySelector('.sheet, .modal-bg')) return;
      if (n < _lApplied) return;               // nel frattempo è arrivata una lettura più recente
      _lApplied = n; S.d = nuovo; S._rv = (S._rv || 0) + 1; S.agg = Date.now(); S.offline = false;
      renderGriglia();
      if (manuale) toast('Griglia aggiornata');
    } catch (e) { if (manuale) toast(e.message || 'Aggiornamento non riuscito', 'err'); }
    finally { S._qgBusy = false; }
  }
  setInterval(() => aggiornaGriglia(false), 30000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') aggiornaGriglia(false); });
  window.addEventListener('online', () => aggiornaGriglia(false));

  /* ------------------------------------------------------- scheda personale */
  function telDigits(t) { return String(t || '').replace(/[^\d+]/g, ''); }
  function waNumber(t) {
    let n = telDigits(t).replace(/^\+/, '').replace(/^00/, '');
    if (/^3\d{8,9}$/.test(n)) n = '39' + n;
    return n;
  }
  function mesiStagione() {
    const s = S.d.settings, out = [];
    if (!s.stagione_inizio || !s.stagione_fine) return out;
    let d = parse(s.stagione_inizio.slice(0, 7) + '-01');
    const end = s.stagione_fine.slice(0, 7);
    while (ymd(d).slice(0, 7) <= end && out.length < 24) { out.push(ymd(d).slice(0, 7)); d.setMonth(d.getMonth() + 1); }
    return out;
  }

  function openScheda(id, prefill) {
    const st = S.d.settings;
    const i = id ? JSON.parse(JSON.stringify(S.d.iscritti.find(x => x.id === id))) : {
      nome: '', cognome: '', telefono: '', email: '', data_iscrizione: today(), scadenza_iscrizione: st.stagione_fine,
      certificato_scadenza: '', certificato_tipo: 'non_agonistico', lezioni: st.slots.map(s => s.id), attivo: true, note: '', data_nascita: '', soprannome: ''
    };
    if (!id && prefill) Object.assign(i, prefill);
    if (id && i) i.note = (S.d.note || {})[id] || '';
    if (!i) return;
    S.scheda = i;
    const w = document.createElement('div');
    w.className = 'sheet';
    document.body.appendChild(w);
    document.body.classList.add('noscroll');
    // quando cambiano gli ingressi (acquisto, ingresso segnato…) la scheda aperta si aggiorna, senza perdere quanto stai scrivendo
    const onIng = () => { if (w._sync) w._sync(); draw(); };
    const close = () => { w.remove(); document.body.classList.remove('noscroll'); S.scheda = null; document.removeEventListener('ingressi-cambiati', onIng); document.removeEventListener('quote-cambiate', onIng); };
    document.addEventListener('ingressi-cambiati', onIng);
    document.addEventListener('quote-cambiate', onIng);
    const draw = () => {
      const tel = telDigits(i.telefono);
      const ass = id ? S.d.assenze.filter(a => a.iscritto_id === id).sort((a, b) => b.data.localeCompare(a.data)) : [];
      const mesi = mesiStagione(), mc = meseCorrente();
      w.innerHTML = `
        <div class="sheet-top"><button class="icbtn" data-x aria-label="Chiudi">${ic('back')}</button><b>${id ? 'Scheda iscritto' : 'Nuovo iscritto'}</b>
          ${id ? `<button class="icbtn" data-del aria-label="Elimina">${ic('trash')}</button>` : '<span></span>'}</div>
        <div class="sheet-body">
          ${id ? `<div class="sch-head"><span class="av big">${esc(iniziali(i))}</span><div><h2>${esc(nomeCompleto(i))}</h2><p class="muted">${esc(lezioniTesto(i))}</p></div></div>
          <div class="contacts">
            <a class="cbtn${tel ? '' : ' off'}" href="${tel ? 'tel:' + esc(tel) : '#'}">${ic('tel')}<span>Chiama</span></a>
            <a class="cbtn wa${tel ? '' : ' off'}" href="${tel ? 'https://wa.me/' + esc(waNumber(i.telefono)) : '#'}" target="_blank" rel="noopener">${WA}<span>WhatsApp</span></a>
            <a class="cbtn${i.email ? '' : ' off'}" href="${i.email ? 'mailto:' + esc(i.email) : '#'}">${ic('mail')}<span>Mail</span></a>
          </div>
          ${(() => { const r = registrazioneDi(i); return r ? `<p class="regline ok">📱 Registrato nell'app${r.data ? ' dal ' + fmt(r.data) : ''}</p>` : `<p class="regline no">📵 Non ancora registrato nell'app${i.email ? '' : ' · manca l\'email'}</p>`; })()}
          <div class="card freq ${i.attivo !== false ? 'on' : 'off'}">
            <div><b>Frequenza ${i.attivo !== false ? 'abilitata' : 'disabilitata'}</b><small>${i.attivo !== false ? 'Compare nelle lezioni e può segnare assenze ed eventi.' : 'Non compare nelle lezioni né nelle presenze. I dati restano salvati.'}</small></div>
            <button type="button" class="switch${i.attivo !== false ? ' on' : ''}" data-freq role="switch" aria-checked="${i.attivo !== false}" aria-label="Abilita o disabilita la frequenza"><i></i></button>
          </div>
          ${i.attivo === false ? `<div class="card pad dis-dal"><label>Quote dovute fino al mese di<input class="inp" type="month" data-disab-dal${S.d.sospensioniOff ? ' disabled' : ''} value="${esc(((Array.isArray(i.sospensioni) ? i.sospensioni : []).find(x => x && !x.a) || {}).da || '')}"></label>
            <small class="hint">I mesi fino a questo restano visibili nella griglia come erano (pagati o da pagare); dopo non sono più dovuti.${S.d.sospensioniOff ? ' ⚠ Per ricordare questa data serve aggiornare il database (parte "v1.13" di supabase-setup.sql).' : ''}</small></div>` : ''}
          <div class="card freq ${i.quota_attiva !== false ? 'on' : 'off'}">
            <div><b>Quota mensile ${i.quota_attiva !== false ? 'attiva' : 'disattivata'}</b><small>${i.quota_attiva !== false ? 'Deve pagare la quota ogni mese di corso.' : 'Non deve pagare la quota (vale per tutti i mesi).'}</small></div>
            <button type="button" class="switch${i.quota_attiva !== false ? ' on' : ''}" data-quota role="switch" aria-checked="${i.quota_attiva !== false}" aria-label="Attiva o disattiva la quota"><i></i></button>
          </div>
          ${(() => { const on = !hiftEscluso(id), gen = !!(st.hift && st.hift.attivo); return `<div class="card freq ${on && gen ? 'on' : 'off'}">
            <div><b>Pulsante HIFT Lab ${on ? 'attivo' : 'disattivato'}</b><small>${!gen ? 'Spento per tutti in Impostazioni: ' + (on ? 'quando lo riaccendi, questo iscritto lo vedrà.' : 'anche riaccendendolo, questo iscritto non lo vedrà.') : on ? 'Vede il pulsante che apre l\'app HIFT Lab.' : 'Non vede il pulsante HIFT Lab.'}</small></div>
            <button type="button" class="switch${on ? ' on' : ''}" data-hift role="switch" aria-checked="${on}" aria-label="Attiva o disattiva il pulsante HIFT Lab per questo iscritto"><i></i></button>
          </div>`; })()}
          ${compleannoIl(i.data_nascita, today()) ? `<p class="bday-line">🎂 Oggi compie ${anniIl(i.data_nascita, today())} anni!${augWa(i) ? ` <a href="${esc(augWa(i))}" target="_blank" rel="noopener">Manda gli auguri su WhatsApp ›</a>` : ''}</p>` : ''}
          ${statoCards(i)}
          ${ING.schedaHtml(i)}
          <p class="privline">${(() => { const c = consensoDi(i.email); return DB.mode === 'demo' ? '' : c ? '🔒 Privacy accettata il ' + fmt(c.accettato_il.slice(0, 10)) + ' (v. ' + esc(c.versione) + ')' : '🔒 Privacy: non ancora accettata (l\'iscritto non si è ancora registrato nell\'app)'; })()}</p>` : ''}
          <form id="f-sch" class="form">
            <h3 class="sec-t">Anagrafica</h3>
            <div class="two"><label>Nome *<input class="inp" name="nome" required maxlength="60" value="${esc(i.nome)}"></label>
            <label>Cognome<input class="inp" name="cognome" maxlength="60" value="${esc(i.cognome)}"></label></div>
            <label>Soprannome <small class="muted">(facoltativo: compare al posto del nome nelle presenze)</small><input class="inp" name="soprannome" maxlength="30" value="${esc(i.soprannome || '')}" placeholder="es. Gigi"></label>
            <label>Data di nascita${i.data_nascita && eta(i.data_nascita) != null ? ' <small class="muted">(' + eta(i.data_nascita) + ' anni)</small>' : ''}<input class="inp" type="date" name="data_nascita" max="${today()}" value="${esc(i.data_nascita || '')}"></label>
            <label>Telefono<input class="inp" name="telefono" type="tel" maxlength="30" placeholder="es. 347 1234567" value="${esc(i.telefono || '')}"></label>
            <label>Email<input class="inp" name="email" type="email" maxlength="120" value="${esc(i.email || '')}"><small class="hint">Serve all'iscritto per accedere all'app e segnalare le assenze.</small></label>

            <h3 class="sec-t">Lezioni settimanali</h3>
            <div class="chips">${st.slots.map(s => `<button type="button" class="chip${(i.lezioni || []).includes(s.id) ? ' on' : ''}" data-slot="${s.id}">${esc(slotLabel(s))}</button>`).join('')}</div>
            ${st.slots.length > 1 ? `<div class="quick"><button type="button" class="link" data-allslots>Tutte</button>${st.slots.map(s => `<button type="button" class="link" data-onlyslot="${s.id}">Solo ${esc(s.nome)}</button>`).join('')}</div>` : ''}

            <h3 class="sec-t">Iscrizione</h3>
            <div class="two"><label>Data iscrizione<input class="inp" type="date" name="data_iscrizione" value="${esc(i.data_iscrizione || '')}"></label>
            <label>Scadenza<input class="inp" type="date" name="scadenza_iscrizione" value="${esc(i.scadenza_iscrizione || '')}"></label></div>
            <div class="quick"><button type="button" class="link" data-rinnova>Rinnova fino a fine stagione (${fmt(st.stagione_fine)})</button><button type="button" class="link" data-anno>+1 anno</button></div>

            <h3 class="sec-t">Certificato medico</h3>
            <div class="two"><label>Tipo<select class="inp" name="certificato_tipo">
              <option value="non_agonistico"${i.certificato_tipo !== 'agonistico' ? ' selected' : ''}>Non agonistico</option>
              <option value="agonistico"${i.certificato_tipo === 'agonistico' ? ' selected' : ''}>Agonistico</option></select></label>
            <label>Scadenza<input class="inp" type="date" name="certificato_scadenza" value="${esc(i.certificato_scadenza || '')}"></label></div>

            <input type="checkbox" name="attivo" hidden${i.attivo !== false ? ' checked' : ''}>
            <label>Note riservate <small class="muted">(🔒 visibili solo a te)</small><textarea class="inp" name="note" rows="2" maxlength="1000">${esc(i.note || '')}</textarea></label>
          </form>

          ${id && i.quota_attiva === false ? '<h3 class="sec-t">Quote mensili</h3><p class="muted card pad">Quota disattivata: questo iscritto non deve pagare.</p>' : ''}
          ${id && i.quota_attiva !== false ? `<h3 class="sec-t">Quote mensili${st.quota_mensile ? ' · € ' + esc(st.quota_mensile) : ''}</h3>
          <div class="mesi">${mesi.map(m => { const sm = statoMese(i, m), nm = MESI[Number(m.slice(5)) - 1].slice(0, 3), cur = m === mc ? ' cur' : '';
            return sm.c === 'off' && !sm.nd ? `<div class="mese off${cur}" title="${esc(sm.d)}"><small>${nm}</small><b>—</b></div>`
              : `<button type="button" class="mese ${sm.c}${sm.nd ? ' nd' : ''}${cur}" data-mese="${m}" title="${esc(sm.d)}"><small>${nm}</small><b>${sm.t}</b></button>`; }).join('')}</div>
          <p class="hint">Tocca un mese per segnarlo pagato / non pagato (⊘ non dovuta si segna dalla griglia). ✓ pagata · ✕ da pagare · – prima dell'iscrizione · — senza corso.</p>` : ''}
          ${id ? `<h3 class="sec-t">Assenze segnalate</h3>
          ${ass.length ? '<ul class="alist">' + ass.slice(0, 30).map(a => { const s = st.slots.find(x => x.id === a.slot); return `<li><b>${fmt(a.data)}</b> ${esc(s ? s.nome : '')}${a.nota ? ' · ' + esc(a.nota) : ''}</li>`; }).join('') + '</ul>' : '<p class="muted">Nessuna assenza.</p>'}` : ''}
        </div>
        <div class="sheet-foot"><button class="btn primary big" id="b-save">${id ? 'Salva modifiche' : 'Aggiungi iscritto'}</button></div>`;

      const f = w.querySelector('#f-sch');
      const sync = () => {
        const fd = new FormData(f);
        ['nome', 'cognome', 'soprannome', 'data_nascita', 'telefono', 'email', 'data_iscrizione', 'scadenza_iscrizione', 'certificato_tipo', 'certificato_scadenza', 'note'].forEach(k => i[k] = (fd.get(k) || '').toString().trim());
        i.attivo = f.attivo.checked;
      };
      w._sync = sync;
      w.querySelector('[data-x]').onclick = close;
      ING.bindScheda(w);
      const fqq = w.querySelector('[data-quota]');
      if (fqq) fqq.onclick = async () => {
        sync();
        const nuovo = i.quota_attiva === false;
        const ok = await run(() => DB.saveIscritto(Object.assign({}, S.d.iscritti.find(x => x.id === id), { quota_attiva: nuovo })), nuovo ? 'Quota attivata: deve pagare' : 'Quota disattivata: non deve pagare').catch(() => null);
        if (!ok) return;
        i.quota_attiva = nuovo; await leggiDatiSicuro(); draw(); render();
      };
      const fh = w.querySelector('[data-hift]');
      if (fh) fh.onclick = async () => {
        sync();
        const ok = await salvaEsclusioneHift(id, !hiftEscluso(id));
        if (!ok) return;
        await leggiDatiSicuro(); draw(); render();
      };
      const fq = w.querySelector('[data-freq]');
      if (fq) fq.onclick = async () => {
        sync();
        const nuovo = i.attivo === false;
        if (!nuovo && !await confirmBox('Disabilitare la frequenza?', nomeCompleto(i) + ' non comparirà più nelle lezioni e nelle presenze finché non la riabiliti. Dati, quote e storico restano salvati.', 'Disabilita')) return;
        const periodi = sospensioniDopo(S.d.iscritti.find(x => x.id === id), nuovo);
        const ok = await run(() => DB.saveIscritto(Object.assign({}, S.d.iscritti.find(x => x.id === id), { attivo: nuovo, sospensioni: periodi })), nuovo ? 'Frequenza abilitata' : 'Frequenza disabilitata').catch(() => null);
        if (!ok) return;
        i.attivo = nuovo; i.sospensioni = periodi; await leggiDatiSicuro(); draw(); render();
      };
      const dd = w.querySelector('[data-disab-dal]');
      if (dd) dd.onchange = async () => {
        if (!/^\d{4}-\d{2}$/.test(dd.value)) return;
        if (S.d.sospensioniOff) return toast('Per salvare questa data serve aggiornare il database (parte "v1.13" di supabase-setup.sql)', 'err');
        sync();
        const rec = S.d.iscritti.find(x => x.id === id), ps = (Array.isArray(rec.sospensioni) ? rec.sospensioni : []).map(x => ({ da: x.da, a: x.a || null })), k = ps.findIndex(x => !x.a);
        if (k >= 0) ps[k].da = dd.value; else ps.push({ da: dd.value, a: null });
        const ok = await run(() => DB.saveIscritto(Object.assign({}, rec, { sospensioni: ps })), 'Mese salvato').catch(() => null);
        if (!ok) return;
        i.sospensioni = ps; await leggiDatiSicuro(); draw(); render();
      };
      w.querySelectorAll('[data-slot]').forEach(b => b.onclick = () => {
        sync(); const s = b.dataset.slot; i.lezioni = i.lezioni || [];
        i.lezioni = i.lezioni.includes(s) ? i.lezioni.filter(x => x !== s) : i.lezioni.concat(s); draw();
      });
      const all = w.querySelector('[data-allslots]'); if (all) all.onclick = () => { sync(); i.lezioni = st.slots.map(s => s.id); draw(); };
      w.querySelectorAll('[data-onlyslot]').forEach(b => b.onclick = () => { sync(); i.lezioni = [b.dataset.onlyslot]; draw(); });
      w.querySelector('[data-rinnova]').onclick = () => { sync(); i.scadenza_iscrizione = st.stagione_fine; if (!i.data_iscrizione) i.data_iscrizione = today(); draw(); };
      w.querySelector('[data-anno]').onclick = () => {
        sync(); const base = i.scadenza_iscrizione && i.scadenza_iscrizione > today() ? i.scadenza_iscrizione : (i.data_iscrizione || today());
        const d = parse(base); d.setFullYear(d.getFullYear() + 1); i.scadenza_iscrizione = ymd(d); draw();
      };
      w.querySelectorAll('[data-mese]').forEach(b => b.onclick = async () => {
        const m = b.dataset.mese, k = id + '|' + m;
        if (_schedaBusy.has(k)) return;        // un secondo tocco mentre il primo è in corso non deve ripetere l'operazione (la scheda si ridisegna: il blocco sta fuori dal pulsante)
        _schedaBusy.add(k);
        try { sync(); await impostaQuota(id, m, pagato(id, m) ? 'none' : 'paid', true); }   // stessa via della griglia: in coda, subito a video, con Annulla (⊘ → pagata)
        finally { _schedaBusy.delete(k); }
      });
      const del = w.querySelector('[data-del]');
      if (del) del.onclick = async () => {
        if (!await confirmBox('Eliminare ' + nomeCompleto(i) + '?', 'Verranno cancellati anche quote e assenze. Per tenerlo in archivio disabilita invece la frequenza.', 'Elimina')) return;
        await run(() => DB.deleteIscritto(id), 'Iscritto eliminato').catch(() => {});
        close(); await ricarica();
      };
      w.querySelector('#b-save').onclick = async () => {
        sync();
        if (!i.nome) return toast('Il nome è obbligatorio', 'err');
        if (i.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(i.email)) return toast('Email non valida', 'err');
        const saved = await run(() => DB.saveIscritto(Object.assign({}, i)), id ? 'Scheda salvata' : 'Iscritto aggiunto').catch(() => null);
        if (!saved) return;
        await ricarica();
        if (!id) { close(); openScheda(saved.id); } else { close(); }
      };
    };
    draw();
  }

  /* ----------------------------------------------------------- impostazioni */
  function viewImp() {
    const s = S.d.settings;
    return `
      <section class="card pad">
        <h3 class="sec-t">Giorni e orari delle lezioni</h3>
        <div id="slots">${s.slots.map((x, k) => slotRow(x, k)).join('')}</div>
        <button class="btn ghost sm" id="b-addslot">${ic('plus')} Aggiungi lezione settimanale</button>
        <label>Luogo (facoltativo)<input class="inp" id="i-luogo" maxlength="120" value="${esc(s.luogo || '')}" placeholder="es. Palestra comunale di Taino"></label>
        <h3 class="sec-t">Stagione</h3>
        <div class="two"><label>Inizio<input class="inp" type="date" id="i-sin" value="${esc(s.stagione_inizio || '')}"></label>
        <label>Fine<input class="inp" type="date" id="i-sfi" value="${esc(s.stagione_fine || '')}"></label></div>
        <p class="hint">Le lezioni compaiono nel calendario solo in questo periodo. Le singole date (festività…) si annullano dal calendario.</p>
        <h3 class="sec-t">Mesi del corso</h3>
        <div class="mesi">${mesiStagione().map(m => `<button type="button" class="mese tog${meseAttivo(m) ? ' paid' : ' off'}" data-mtog="${m}"><small>${MESI[Number(m.slice(5)) - 1].slice(0, 3)}</small><b>${meseAttivo(m) ? '✓' : '—'}</b></button>`).join('')}</div>
        <p class="hint">Tocca un mese per attivarlo (✓) o disattivarlo (—). Nei mesi disattivati non ci sono lezioni e la quota non è dovuta. Gli iscritti vedono quali mesi sono attivi. Ricordati di salvare.</p>
        <h3 class="sec-t">Quote e avvisi</h3>
        <div class="two"><label>Quota mensile (€)<input class="inp" type="number" min="0" step="0.5" id="i-quota" value="${esc(s.quota_mensile || 0)}"></label>
        <label>Giallo da (giorni prima)<input class="inp" type="number" min="1" max="120" id="i-pre" value="${esc(s.preavviso_giorni || 30)}"></label></div>
        <h3 class="sec-t">Collegamento HIFT Lab</h3>
        <label class="check"><input type="checkbox" id="i-hift"${s.hift && s.hift.attivo ? ' checked' : ''}> Mostra agli iscritti il pulsante HIFT Lab</label>
        <label>Indirizzo dell'app<input class="inp" type="url" id="i-hifturl" maxlength="200" value="${esc((s.hift && s.hift.url) || '')}" placeholder="https://…"></label>
        <p class="hint">Il pulsante compare nella home e nel profilo degli iscritti e apre HIFT Lab in una nuova scheda. Ricordati di salvare.</p>
        ${(() => { const ex = veri().filter(i => hiftEscluso(i.id)); return ex.length ? `<p class="hint">Disattivato per ${ex.length === 1 ? '1 iscritto' : ex.length + ' iscritti'} dalla scheda anagrafica: ${ex.map(i => esc(nomeCompleto(i))).join(', ')}.</p>` : '<p class="hint">Per spegnerlo solo per alcuni iscritti usa l\'interruttore nella loro scheda anagrafica.</p>'; })()}
        ${hiftCard()}
        <button class="btn primary big" id="b-saveimp">Salva impostazioni</button>
      </section>
      <section class="card pad">
        <h3 class="sec-t">Controlla l'app come iscritto</h3>
        <p class="muted small">Usa l'account di prova per vedere e provare l'app esattamente come la vede un iscritto. Non compare negli elenchi né nelle presenze.</p>
        <button class="btn ghost wide" id="b-ante">👁 Passa all'account di prova iscritto</button>
      </section>
      <section class="card pad">
        <h3 class="sec-t">Dati</h3>
        <button class="btn ghost wide" id="b-csv">Esporta elenco iscritti (CSV)</button>
        ${DB.mode === 'demo' ? `<button class="btn ghost wide" id="b-example">Carica iscritti di esempio</button><button class="btn danger-o wide" id="b-reset">Azzera la prova</button>
          <p class="hint">Modalità prova: per condividere i dati con gli iscritti collega Supabase (vedi README).</p>`
          : `<button class="btn ghost wide" id="b-pw">Cambia password</button><button class="btn ghost wide" id="b-logout">${ic('out')} Esci</button>`}
        <button class="btn ghost wide" data-inf>Informativa privacy</button>
        <button class="btn ghost wide" data-checkupd>Controlla aggiornamenti</button>
        <p class="ver">S.C.T. TrainingLab · versione ${esc(window.APP_VERSION)}</p>
      </section>`;
  }
  function slotRow(x, k) {
    return `<div class="slotrow" data-k="${k}">
      <input class="inp" data-f="nome" value="${esc(x.nome)}" maxlength="30" placeholder="Nome">
      <select class="inp" data-f="giorno">${[1, 2, 3, 4, 5, 6, 0].map(g => `<option value="${g}"${Number(x.giorno) === g ? ' selected' : ''}>${GIORNI[g]}</option>`).join('')}</select>
      <input class="inp" type="time" data-f="inizio" value="${esc(x.inizio)}">
      <input class="inp" type="time" data-f="fine" value="${esc(x.fine)}">
      <button class="icbtn" data-rmslot="${k}" aria-label="Rimuovi">${ic('trash')}</button></div>`;
  }
  function leggiSlots() {
    const cur = S.d.settings.slots;
    return Array.from(document.querySelectorAll('.slotrow')).map(r => {
      const k = Number(r.dataset.k), g = f => r.querySelector('[data-f="' + f + '"]').value;
      return { id: (cur[k] && cur[k].id) || 's' + Date.now().toString(36) + k, nome: g('nome').trim() || GIORNI[Number(g('giorno'))], giorno: Number(g('giorno')), inizio: g('inizio') || '19:00', fine: g('fine') || '20:00' };
    });
  }
  function csv() {
    const st = S.d.settings;
    const rows = [['Cognome', 'Nome', 'Telefono', 'Email', 'Lezioni', 'Data iscrizione', 'Scadenza iscrizione', 'Tipo certificato', 'Scadenza certificato', 'Quota ' + nomeMese(meseCorrente()), 'Ingressi rimasti', 'Attivo']];
    veri().forEach(i => rows.push([i.cognome, i.nome, i.telefono, i.email, lezioniTesto(i), fmt(i.data_iscrizione), fmt(i.scadenza_iscrizione),
      i.certificato_tipo === 'agonistico' ? 'Agonistico' : 'Non agonistico', fmt(i.certificato_scadenza), (sm => sm.c === 'paid' ? 'Pagata' : i.attivo === false ? 'Non attivo' : sm.c === 'due' ? 'Da pagare' : sm.c === 'fut' ? 'Mese a venire' : 'Non dovuta')(statoMese(i, meseCorrente())), ING.isIngressi(i) ? ING.conto(i.id).rimasti : '', i.attivo !== false ? 'Sì' : 'No']));
    const txt = '﻿' + rows.map(r => r.map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/csv;charset=utf-8' }));
    a.download = 'iscritti-traininglab-' + today() + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    void st;
  }

  /* ---------------------------------------------------------------- eventi */
  function bind() {
    const main = $('#main');
    main.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => { S.view = b.dataset.vista; S._qgPrimo = S.view === 'quote'; render(); window.scrollTo(0, 0); if (S.view === 'quote') aggiornaGriglia(false); });
    main.querySelectorAll('[data-qg-open]').forEach(b => b.onclick = () => openScheda(b.dataset.qgOpen));
    main.querySelectorAll('[data-qg-edit]').forEach(b => b.onclick = () => { S.qgEdit = !S.qgEdit; if (!S.qgEdit) S.qgMode = 'paid'; renderGriglia(); });
    main.querySelectorAll('[data-qg-mode]').forEach(b => b.onclick = () => { S.qgMode = b.dataset.qgMode; renderGriglia(); });
    main.querySelectorAll('[data-qc]').forEach(td => {
      const go = () => { const [id, m] = td.dataset.qc.split('|'); togglaQuota(id, m); };
      td.onclick = go;
      td.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
    main.querySelectorAll('[data-qg-solo]').forEach(b => b.onclick = () => { S.soloDovuti = !S.soloDovuti; renderGriglia(); });
    const qgr = $('#qg-refresh'); if (qgr) qgr.onclick = () => aggiornaGriglia(true);
    main.querySelectorAll('[data-oggi]').forEach(b => b.onclick = () => { S.month = firstOfMonth(new Date()); S.day = today(); render(); });
    main.querySelectorAll('[data-mon]').forEach(b => b.onclick = () => {
      S.month = new Date(S.month.getFullYear(), S.month.getMonth() + Number(b.dataset.mon), 1); render();
    });
    main.querySelectorAll('[data-day]').forEach(b => b.onclick = () => {
      S.day = b.dataset.day; render();
      const d = document.querySelector('.day'); if (d) d.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    main.querySelectorAll('[data-open]').forEach(b => b.onclick = () => openScheda(b.dataset.open));
    main.querySelectorAll('[data-pres]').forEach(el => {
      const go = e => { if (e.target.closest('button') && e.target.closest('button') !== el) return; const [ds, sl] = el.dataset.pres.split('|'); openPresenze(ds, sl); };
      el.onclick = go;
      el.onkeydown = e => { if (e.key === 'Enter') go(e); };
    });
    main.querySelectorAll('[data-toggle]').forEach(b => b.onclick = async () => {
      const [iid, slot] = b.dataset.toggle.split('|'), a = assenza(iid, S.day, slot);
      if (a) await run(() => DB.removeAssenza({ iscritto_id: iid, data: S.day, slot })).catch(() => {});
      else {
        const nota = await askText('Segna assente', nomeCompleto(S.d.iscritti.find(x => x.id === iid)) + ' · ' + fmtLong(S.day), 'Motivo (facoltativo)', 'Segna assente');
        if (nota === null) return;
        await run(() => DB.addAssenza({ iscritto_id: iid, data: S.day, slot, nota })).catch(() => {});
      }
      await ricarica();
    });
    main.querySelectorAll('[data-annulla]').forEach(b => b.onclick = async () => {
      const m = await askText('Annulla lezione', fmtLong(S.day) + ': la lezione comparirà annullata a tutti.', 'Motivo (es. festività)', 'Annulla lezione');
      if (m === null) return;
      await run(() => DB.setAnnullamento(S.day, b.dataset.annulla, m), 'Lezione annullata').catch(() => {}); await ricarica();
    });
    main.querySelectorAll('[data-ripr]').forEach(b => b.onclick = async () => {
      await run(() => DB.setAnnullamento(S.day, b.dataset.ripr, null), 'Lezione ripristinata').catch(() => {}); await ricarica();
    });
    main.querySelectorAll('[data-meass]').forEach(b => b.onclick = async () => {
      const [ds, slot] = b.dataset.meass.split('|');
      const nota = await askText('Segnala assenza', fmtLong(ds) + ' — l\'allenatore lo vedrà nel calendario.', 'Motivo (facoltativo)', 'Segnala assenza');
      if (nota === null) return;
      await run(() => DB.addAssenza({ iscritto_id: S.sess.iscritto.id, data: ds, slot, nota }), 'Assenza segnalata').catch(() => {}); await ricarica();
    });
    main.querySelectorAll('[data-mepres]').forEach(b => b.onclick = async () => {
      const [ds, slot] = b.dataset.mepres.split('|');
      await run(() => DB.removeAssenza({ iscritto_id: S.sess.iscritto.id, data: ds, slot }), 'Ok, risulti presente').catch(() => {}); await ricarica();
    });
    const q = $('#q');
    if (q) q.oninput = () => { S.q = q.value; const pos = q.selectionStart; render(); const n = $('#q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} };
    main.querySelectorAll('[data-filtro]').forEach(b => b.onclick = () => { S.filtro = S.filtro === b.dataset.filtro ? 'tutti' : b.dataset.filtro; render(); });
    const nb = $('#b-new'); if (nb) nb.onclick = () => openScheda(null);
    main.querySelectorAll('[data-inf]').forEach(b => b.onclick = () => informativa());
    main.querySelectorAll('[data-checkupd]').forEach(b => b.onclick = () => controllaAggiornamenti(b));
    main.querySelectorAll('[data-goquote]').forEach(b => b.onclick = () => { S.view = 'iscritti'; S.filtro = 'quota'; render(); window.scrollTo(0, 0); });
    main.querySelectorAll('[data-gocert]').forEach(b => b.onclick = () => { S.view = 'iscritti'; S.filtro = 'cert'; render(); window.scrollTo(0, 0); });
    const ne = $('#b-newev'); if (ne) ne.onclick = () => openEventoForm(null);
    main.querySelectorAll('[data-ev-edit]').forEach(b => b.onclick = () => openEventoForm(b.dataset.evEdit));
    main.querySelectorAll('[data-ev-chi]').forEach(b => b.onclick = () => openChiPartecipa(b.dataset.evChi));
    main.querySelectorAll('[data-ev-list]').forEach(b => b.onclick = () => openEventoPartecipanti(b.dataset.evList));
    main.querySelectorAll('[data-ev-part]').forEach(b => b.onclick = async () => {
      const [eid, si] = b.dataset.evPart.split('|');
      b.disabled = true;
      await run(() => DB.partecipa(eid, S.sess.iscritto.id, si === '1'), si === '1' ? 'Partecipazione segnata' : 'Partecipazione annullata').catch(() => {});
      await ricarica();
    });
    main.querySelectorAll('[data-reg]').forEach(b => b.onclick = () => {
      const r = (S.d.registrazioni || []).find(x => x.user_id === b.dataset.reg);
      if (r) openScheda(null, { nome: r.nome, cognome: r.cognome, soprannome: r.soprannome || '', email: r.email, data_nascita: r.data_nascita || '' });
    });

    // impostazioni
    const add = $('#b-addslot');
    if (add) add.onclick = () => {
      const cur = leggiSlots(); cur.push({ id: 's' + Date.now().toString(36), nome: 'Sabato', giorno: 6, inizio: '10:00', fine: '11:00' });
      S.d.settings.slots = cur; render();
    };
    main.querySelectorAll('[data-rmslot]').forEach(b => b.onclick = async () => {
      const cur = leggiSlots();
      if (cur.length <= 1) return toast('Serve almeno una lezione settimanale', 'err');
      if (!await confirmBox('Rimuovere la lezione?', 'Gli iscritti non la frequenteranno più. Ricordati di salvare.', 'Rimuovi')) return;
      cur.splice(Number(b.dataset.rmslot), 1); S.d.settings.slots = cur; render();
    });
    const si = $('#b-saveimp');
    if (si) si.onclick = async () => {
      const s = Object.assign({}, S.d.settings, {
        slots: leggiSlots(), luogo: $('#i-luogo').value.trim(), stagione_inizio: $('#i-sin').value, stagione_fine: $('#i-sfi').value,
        quota_mensile: Math.max(0, Number($('#i-quota').value) || 0), preavviso_giorni: Math.max(1, Number($('#i-pre').value) || 30),
        hift: { attivo: $('#i-hift').checked, url: $('#i-hifturl').value.trim(), esclusi: (S.d.settings.hift && S.d.settings.hift.esclusi) || [] }
      });
      if (s.hift.attivo && !/^https:\/\//.test(s.hift.url)) { toast("L'indirizzo di HIFT Lab deve iniziare con https://", 'err'); return; }
      s.mesi_off = (S.d.settings.mesi_off || []).slice();
      if (s.stagione_inizio && s.stagione_fine && s.stagione_fine < s.stagione_inizio) return toast('La fine stagione è prima dell\'inizio', 'err');
      if (s.slots.some(x => x.fine <= x.inizio)) return toast('Controlla gli orari: la fine deve essere dopo l\'inizio', 'err');
      await run(() => DB.saveSettings(s), 'Impostazioni salvate').catch(() => {}); await ricarica();
    };
    const c = $('#b-csv'); if (c) c.onclick = csv;
    const ex = $('#b-example'); if (ex) ex.onclick = async () => { DB.loadExample(); S.view = 'iscritti'; await carica(); refreshDemoList(); toast('Iscritti di esempio caricati'); };
    const rs = $('#b-reset'); if (rs) rs.onclick = async () => { if (await confirmBox('Azzerare la prova?', 'Tutti i dati di prova su questo dispositivo verranno cancellati.', 'Azzera')) { DB.reset(); location.reload(); } };
    const cp = $('#b-pw'); if (cp) cp.onclick = () => nuovaPassword();
    const ba = $('#b-ante'); if (ba) ba.onclick = entraAnteprima;
    main.querySelectorAll('[data-mtog]').forEach(b => b.onclick = () => {
      const m = b.dataset.mtog, off = (S.d.settings.mesi_off || []).slice();
      S.d.settings.mesi_off = off.includes(m) ? off.filter(x => x !== m) : off.concat(m);
      const on = meseAttivo(m); b.classList.toggle('paid', on); b.classList.toggle('off', !on); b.querySelector('b').textContent = on ? '✓' : '—';
    });
    const fm = $('#f-me');
    if (fm) fm.onsubmit = async e => {
      e.preventDefault();
      const nome = fm.nome.value.trim(), cognome = fm.cognome.value.trim(), dn = fm.data_nascita.value;
      if (!nome) return toast('Il nome è obbligatorio', 'err');
      if (dn && (dn > today() || dn < '1920-01-01')) return toast('Data di nascita non valida', 'err');
      const me = S.sess.iscritto;
      const ok = await run(() => S.sess.anteprima ? DB.saveIscritto(Object.assign({}, me, { nome, cognome, data_nascita: dn || null })) : DB.aggiornaMieiDati(nome, cognome, dn), 'Dati aggiornati').then(() => true).catch(() => false);
      if (ok) await ricarica();
    };
    const lo = $('#b-logout'); if (lo) lo.onclick = async () => { cancellaCopia(); await DB.signOut(); S.view = null; carica(); };
  }

  async function refreshDemoList() {
    if (DB.mode !== 'demo') return;
    const v = DB.getVista(); DB.setVista('admin');
    const all = await DB.loadAll(); DB._all = all.iscritti.filter(i => !i.prova).sort((a, b) => (a.cognome + a.nome).localeCompare(b.cognome + b.nome));
    DB.setVista(v); render();
  }
  if (DB.mode === 'demo') {
    const orig = DB.saveIscritto, origDel = DB.deleteIscritto;
    DB.saveIscritto = async o => { const r = await orig(o); setTimeout(refreshDemoList, 0); return r; };
    DB.deleteIscritto = async id => { await origDel(id); setTimeout(refreshDemoList, 0); };
  }

  document.addEventListener('app-update-available', () => { tastoAggiorna = null; piazzaAggiorna(); });

  /* ------- tasto Indietro (Android) e Esc: chiudono la finestra aperta invece di uscire dall'app */
  const strati = () => Array.from(document.querySelectorAll('.sheet, .modal-bg'));
  // Cronologia: una voce per ogni finestra aperta. Le operazioni sulla cronologia sono SERIALI: finché un go() non è
  // terminato non si fa altro (un go() e un pushState che si incrociano riportavano la pagina fuori dall'app).
  let hist = 0, attesa = null;
  function chiudiStrato(w) {
    if (!w) return;
    if (w.classList.contains('modal-bg')) { w.dispatchEvent(new MouseEvent('click', { bubbles: true })); return; }
    const x = w.querySelector('[data-x]');
    if (x) x.click(); else { w.remove(); document.body.classList.remove('noscroll'); }
  }
  function sincronizzaCronologia() {
    if (attesa) return;
    const n = strati().length;
    if (n > hist) { while (hist < n) history.pushState({ sct: ++hist }, ''); }
    else if (n < hist) {
      const diff = hist - n; hist = n;
      attesa = setTimeout(() => { attesa = null; sincronizzaCronologia(); }, 1500);   // sicurezza se il popstate non arriva
      history.go(-diff);
    }
  }
  new MutationObserver(() => { sincronizzaCronologia(); if (!strati().length) document.body.classList.remove('noscroll'); }).observe(document.body, { childList: true });
  window.addEventListener('popstate', () => {
    if (attesa) { clearTimeout(attesa); attesa = null; sincronizzaCronologia(); return; }   // è finito il nostro go()
    // popstate arrivato dopo il timeout: se la voce raggiunta corrisponde già al nostro conteggio è l'arrivo in ritardo del nostro go()
    if (((history.state && history.state.sct) || 0) === hist) { sincronizzaCronologia(); return; }
    if (hist > 0) hist--;                                                                    // Indietro premuto dall'utente: la voce è già stata consumata
    const l = strati(); if (l.length) chiudiStrato(l[l.length - 1]);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape' || document.querySelector('.modal-bg')) return;
    const l = document.querySelectorAll('.sheet'); if (l.length) chiudiStrato(l[l.length - 1]);
  });

  /* ------- dati sempre freschi: ricarica quando si torna nell'app dopo qualche minuto */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !S.sess || !S.d || S._loading || S.view === 'quote') return;
    if (strati().length || document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (Date.now() - (S.agg || 0) > 5 * 60 * 1000) { S.agg = Date.now(); if (S.offline) carica(); else ricarica(); }
  });
  window.addEventListener('online', () => { if (S.offline) carica(); });

  boot().then(() => refreshDemoList());

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    try { navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) { /* anteprima */ }
  }
})();
