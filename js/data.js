/* S.C.T. TrainingLab — accesso ai dati
   Due motori con la stessa interfaccia:
   - "online": Supabase (dati condivisi tra amministratore e iscritti)
   - "demo":   memoria del dispositivo (per provare l'app) */
(function () {
  'use strict';

  function pad(n) { return String(n).padStart(2, '0'); }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }

  function defaultSettings() {
    const t = new Date();
    const y = t.getMonth() >= 7 ? t.getFullYear() : t.getFullYear() - 1;
    return {
      slots: [
        { id: 'mar', nome: 'Martedì', giorno: 2, inizio: '19:00', fine: '20:00' },
        { id: 'gio', nome: 'Giovedì', giorno: 4, inizio: '19:00', fine: '20:00' }
      ],
      stagione_inizio: y + '-09-01',
      stagione_fine: (y + 1) + '-06-30',
      quota_mensile: 0,
      // collegamento all'app HIFT Lab (pulsante per gli iscritti): l'amministratore lo attiva o disattiva in Impostazioni
      // esclusi: id degli iscritti per cui l'amministratore ha spento il pulsante dalla scheda anagrafica
      hift: { attivo: true, url: 'https://rupi7800-blip.github.io/HiftLab/', esclusi: [] },
      preavviso_giorni: 30,
      luogo: ''
    };
  }
  // Supabase restituisce al massimo 1000 righe per richiesta (senza errore): le tabelle che crescono nel tempo
  // si leggono a pagine, in ordine stabile, finché non finiscono. Si avanza di quante righe arrivano davvero
  // (il limite del server può essere più basso di quello richiesto).
  async function paginato(crea, pagina) {
    const P = pagina || 1000, out = [];
    for (let da = 0, giri = 0; giri < 500; giri++) {
      const r = await crea(da, da + P - 1);
      if (r.error) return r;
      const d = r.data || [];
      if (!d.length) break;
      out.push.apply(out, d); da += d.length;
    }
    return { data: out, error: null };
  }
  function withDefaults(s) {
    const d = defaultSettings();
    s = s && typeof s === 'object' ? s : {};
    return Object.assign(d, s, { slots: Array.isArray(s.slots) && s.slots.length ? s.slots : d.slots, hift: (h => Object.assign(h, { esclusi: Array.isArray(h.esclusi) ? h.esclusi : [] }))(Object.assign({}, d.hift, s.hift && typeof s.hift === 'object' ? s.hift : {})) });
  }

  /* ------------------------------------------------------------------ DEMO */
  function demoBackend() {
    const KEY = 'sct-traininglab-demo-v1';
    let mem = null;
    try { mem = JSON.parse(localStorage.getItem(KEY)); } catch (e) { mem = null; }
    if (!mem) mem = { settings: defaultSettings(), iscritti: [], pagamenti: [], assenze: [], annullamenti: [], vista: 'admin' };
    mem.eventi = mem.eventi || []; mem.pe = mem.pe || []; mem.allenamenti = mem.allenamenti || []; mem.ingressi = mem.ingressi || [];
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch (e) { /* solo in memoria */ } };
    const uid = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const ok = v => Promise.resolve(JSON.parse(JSON.stringify(v)));
    mem.letti = mem.letti || [];
    function demoAvvisi() {
      const t = ymd(new Date()), out = [];
      const diff = s => Math.round((new Date(s) - new Date(t)) / 86400000);
      mem.iscritti.filter(i => i.attivo !== false && !i.prova && !i.certificato_scadenza).forEach(i => {
        if (mem.vista === 'admin') out.push({ id: 'Acm' + i.id, per_admin: true, iscritto_id: i.id, tipo: 'cert_mancante', titolo: 'Certificato medico mancante', testo: i.nome + ' ' + i.cognome + ' non ha ancora consegnato il certificato medico.', creato: new Date().toISOString() });
        else if (mem.vista === i.id) out.push({ id: 'Ucm' + i.id, destinatario_iscritto: i.id, iscritto_id: i.id, tipo: 'cert_mancante', titolo: 'Certificato medico mancante', testo: 'Non risulta ancora il tuo certificato medico sportivo: consegnalo all\'allenatore per poterti allenare.', creato: new Date().toISOString() });
      });
      mem.iscritti.filter(i => i.attivo !== false && !i.prova && i.certificato_scadenza && diff(i.certificato_scadenza) <= 30).forEach(i => {
        const g = diff(i.certificato_scadenza), tipo = g <= 0 ? 'cert_scaduto' : g <= 15 ? 'cert_15' : 'cert_30';
        const tit = g <= 0 ? 'Certificato medico scaduto' : g <= 15 ? 'Certificato in scadenza tra ' + g + ' giorni' : 'Certificato in scadenza tra un mese';
        const sc = i.certificato_scadenza.split('-').reverse().join('/');
        if (mem.vista === 'admin') out.push({ id: 'A' + tipo + i.id, per_admin: true, iscritto_id: i.id, tipo, titolo: tit, testo: i.nome + ' ' + i.cognome + ': ' + (g <= 0 ? 'certificato scaduto il ' : 'il certificato scade il ') + sc + '.', creato: new Date().toISOString() });
        else if (mem.vista === i.id) out.push({ id: 'U' + tipo + i.id, destinatario_iscritto: i.id, iscritto_id: i.id, tipo, titolo: tit, testo: g <= 0 ? 'Il tuo certificato medico è scaduto il ' + sc + '.' : 'Il tuo certificato medico scade il ' + sc + '. Ricordati di rinnovarlo.', creato: new Date().toISOString() });
      });
      return out.map(a => Object.assign(a, { letto: mem.letti.includes(a.id) }));
    }

    return {
      mode: 'demo',
      async init() {},
      async session() {
        if (mem.vista === 'admin') return { role: 'admin', email: 'demo@traininglab' };
        const isc = mem.iscritti.find(i => i.id === mem.vista);
        if (!isc) { mem.vista = 'admin'; save(); return { role: 'admin', email: 'demo@traininglab' }; }
        return { role: 'iscritto', email: isc.email || '', iscritto: JSON.parse(JSON.stringify(isc)) };
      },
      setVista(v) { mem.vista = v; save(); },
      getVista() { return mem.vista; },
      async loadAll() {
        return ok({
          settings: withDefaults(mem.settings),
          iscritti: mem.vista === 'admin' ? mem.iscritti : mem.iscritti.filter(i => i.id === mem.vista),
          pagamenti: mem.vista === 'admin' ? mem.pagamenti : mem.pagamenti.filter(p => p.iscritto_id === mem.vista),
          assenze: mem.vista === 'admin' ? mem.assenze : mem.assenze.filter(a => a.iscritto_id === mem.vista),
          annullamenti: mem.annullamenti, registrazioni: [], consensi: [],
          eventi: mem.eventi.slice().sort((a, b) => (a.data + (a.ora || '')).localeCompare(b.data + (b.ora || ''))),
          pe: mem.vista === 'admin' ? mem.pe : mem.pe.filter(p => p.iscritto_id === mem.vista),
          conteggi: mem.pe.reduce((m, p) => { m[p.evento_id] = (m[p.evento_id] || 0) + 1; return m; }, {}),
          avvisi: demoAvvisi(),
          nomiEventi: mem.pe.reduce((m, p) => { const i = mem.iscritti.find(x => x.id === p.iscritto_id); if (i && !i.prova) (m[p.evento_id] = m[p.evento_id] || []).push({ nome: i.nome, iniziale: (i.cognome || '').slice(0, 1).toUpperCase(), soprannome: i.soprannome || null }); return m; }, {}),
          note: mem.iscritti.reduce((m, i) => { if (mem.vista === 'admin') m[i.id] = i.note || ''; return m; }, {}),
          allenamenti: mem.allenamenti.filter(a => mem.vista === 'admin' || a.visibile !== false),
          ingressi: mem.vista === 'admin' ? mem.ingressi : mem.ingressi.filter(m => m.iscritto_id === mem.vista)
        });
      },
      async saveSettings(s) { mem.settings = s; save(); return ok(s); },
      async saveIscritto(o) {
        if (!o.id) { o.id = uid(); o.creato = new Date().toISOString(); mem.iscritti.push(o); }
        else { const i = mem.iscritti.findIndex(x => x.id === o.id); if (i >= 0) mem.iscritti[i] = Object.assign(mem.iscritti[i], o); }
        save(); return ok(o);
      },
      async accettaPrivacy() { /* modalità prova: nessun consenso da registrare */ },
      async aggiornaMieiDati(nome, cognome, data_nascita) {
        const i = mem.iscritti.find(x => x.id === mem.vista); if (!i) throw new Error('Scheda non trovata');
        Object.assign(i, { nome, cognome, data_nascita }); save();
      },
      async segnaLetti(ids) { ids.forEach(x => { if (!mem.letti.includes(x)) mem.letti.push(x); }); save(); },
      async eliminaAvviso(id) { if (!mem.letti.includes(id)) mem.letti.push(id); save(); },
      async deleteIscritto(id) {
        mem.iscritti = mem.iscritti.filter(x => x.id !== id);
        mem.pagamenti = mem.pagamenti.filter(x => x.iscritto_id !== id);
        mem.assenze = mem.assenze.filter(x => x.iscritto_id !== id);
        mem.ingressi = mem.ingressi.filter(x => x.iscritto_id !== id);
        save();
      },
      // nonDovuta: quota segnata a mano come "non dovuta" = pagamento con importo 0 (nessuna modifica al database)
      async setPagamento(iscritto_id, mese, pagato, importo, pagato_il, nonDovuta) {
        mem.pagamenti = mem.pagamenti.filter(p => !(p.iscritto_id === iscritto_id && p.mese === mese));
        if (pagato) mem.pagamenti.push({ iscritto_id, mese, importo: nonDovuta ? 0 : (importo || null), pagato_il: pagato_il || ymd(new Date()) });
        save();
      },
      async addAssenza(a) {
        if (mem.vista !== 'admin' && a.data < ymd(new Date())) throw new Error('Non puoi modificare una lezione passata');
        mem.assenze = mem.assenze.filter(x => !(x.iscritto_id === a.iscritto_id && x.data === a.data && x.slot === a.slot));
        mem.assenze.push(Object.assign({ creato: new Date().toISOString() }, a)); save();
      },
      async removeAssenza(a) {
        if (mem.vista !== 'admin' && a.data < ymd(new Date())) throw new Error('Non puoi modificare una lezione passata');
        mem.assenze = mem.assenze.filter(x => !(x.iscritto_id === a.iscritto_id && x.data === a.data && x.slot === a.slot)); save();
      },
      async setAnnullamento(data, slot, motivo) {
        mem.annullamenti = mem.annullamenti.filter(x => !(x.data === data && x.slot === slot));
        if (motivo !== null) mem.annullamenti.push({ data, slot, motivo: motivo || '' });
        save();
      },
      async saveEvento(o) {
        if (!o.id) { o.id = uid(); mem.eventi.push(o); }
        else { const i = mem.eventi.findIndex(x => x.id === o.id); if (i >= 0) mem.eventi[i] = o; }
        save(); return ok(o);
      },
      async saveAllenamento(o) {
        o = Object.assign({}, o, { aggiornato: new Date().toISOString() });
        if (!o.id) { o.id = uid(); o.creato = o.aggiornato; mem.allenamenti.push(o); }
        else { const i = mem.allenamenti.findIndex(x => x.id === o.id); if (i >= 0) mem.allenamenti[i] = o; else mem.allenamenti.push(o); }
        const prima = JSON.stringify(mem);
        save();
        try { if (localStorage.getItem(KEY) !== prima) throw new Error('x'); }
        catch (e) { mem.allenamenti = mem.allenamenti.filter(x => x.id !== o.id); throw new Error('Memoria del dispositivo piena: in modalità prova usa file più piccoli'); }
        return ok(o);
      },
      async deleteAllenamento(a) { mem.allenamenti = mem.allenamenti.filter(x => x.id !== a.id); save(); },
      async saveIngresso(o) {
        const r = { id: o.id, iscritto_id: o.iscritto_id, tipo: o.tipo, data: o.data || ymd(new Date()),
          quantita: o.tipo === 'uso' ? 1 : Math.max(1, Number(o.quantita) || 1),
          prezzo: o.tipo === 'uso' || o.prezzo === '' || o.prezzo == null ? null : Number(o.prezzo), note: o.note || null };
        if (!r.id) { r.id = uid(); r.creato = new Date().toISOString(); mem.ingressi.push(r); }
        else { const k = mem.ingressi.findIndex(x => x.id === r.id); if (k >= 0) mem.ingressi[k] = Object.assign({}, mem.ingressi[k], r); else { r.creato = new Date().toISOString(); mem.ingressi.push(r); } }
        save(); return ok(r);
      },
      async deleteIngresso(id) { mem.ingressi = mem.ingressi.filter(x => x.id !== id); save(); },
      async deleteIngressiIscritto(iid) { mem.ingressi = mem.ingressi.filter(x => x.iscritto_id !== iid); save(); },
      async uploadFile(file) {
        if (file.size > 3 * 1024 * 1024) throw new Error('In modalità prova i file possono pesare al massimo 3 MB');
        const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('File non leggibile')); r.readAsDataURL(file); });
        return { path: 'demo/' + uid(), nome: file.name, tipo: file.type || '', size: file.size, dataUrl };
      },
      async removeFiles() {},
      async fileUrl(a) { return a.dataUrl || a.url || ''; },
      async deleteEvento(id) { mem.eventi = mem.eventi.filter(x => x.id !== id); mem.pe = mem.pe.filter(x => x.evento_id !== id); save(); },
      async partecipa(evento_id, iscritto_id, si) {
        mem.pe = mem.pe.filter(x => !(x.evento_id === evento_id && x.iscritto_id === iscritto_id));
        if (si) mem.pe.push({ evento_id, iscritto_id, creato: new Date().toISOString() });
        save();
      },
      async partecipantiEvento(id) {
        const ids = mem.pe.filter(p => p.evento_id === id).map(p => p.iscritto_id);
        return mem.iscritti.filter(i => ids.includes(i.id) && !i.prova).map(i => ({ nome: i.nome, iniziale: (i.cognome || '').slice(0, 1).toUpperCase(), soprannome: i.soprannome || null }));
      },
      async presenzeLezione(data, slot) {
        return mem.iscritti.filter(i => !i.prova && i.attivo !== false && (i.lezioni || []).includes(slot) && (!i.data_iscrizione || i.data_iscrizione <= data))
          .map(i => ({ nome: i.nome, iniziale: (i.cognome || '').slice(0, 1).toUpperCase(), soprannome: i.soprannome || null,
            assente: mem.assenze.some(x => x.iscritto_id === i.id && x.data === data && x.slot === slot) }))
          .sort((a, b) => (a.nome + a.iniziale).localeCompare(b.nome + b.iniziale));
      },
      reset() { try { localStorage.removeItem(KEY); } catch (e) {} },
      loadExample() {
        const s = withDefaults(mem.settings);
        const t = new Date(), plus = n => { const d = new Date(t); d.setDate(d.getDate() + n); return ymd(d); };
        const nomi = [
          ['Giulia', 'Bianchi', '3471234567', 400, 'both'], ['Marco', 'Rossi', '3389876543', 12, 'both'],
          ['Elena', 'Colombo', '3401122334', -5, 'first'], ['Luca', 'Ferrari', '3355566778', 200, 'second'],
          ['Sara', 'Galli', '3479988776', 25, 'both'], ['Paolo', 'Brambilla', '3381231231', 150, 'both']
        ];
        const ids = s.slots.map(x => x.id);
        mem.iscritti = nomi.map((n, k) => ({
          id: uid() + k, nome: n[0], cognome: n[1], telefono: n[2],
          email: n[0].toLowerCase() + '.' + n[1].toLowerCase() + '@esempio.it',
          data_iscrizione: s.stagione_inizio, scadenza_iscrizione: k === 4 ? plus(20) : s.stagione_fine,
          certificato_scadenza: plus(n[3]), certificato_tipo: 'non_agonistico',
          lezioni: n[4] === 'both' ? ids.slice() : n[4] === 'first' ? ids.slice(0, 1) : ids.slice(1, 2),
          attivo: true, note: '', soprannome: k === 1 ? 'Ciccio' : '',
          data_nascita: k === 0 ? (1990 + '-' + ymd(t).slice(5)) : (1980 + k) + '-0' + (k + 1) + '-1' + k
        }));
        const mese = ymd(t).slice(0, 7);
        mem.pagamenti = mem.iscritti.filter((x, k) => k % 3 !== 1).map(x => ({ iscritto_id: x.id, mese, importo: null, pagato_il: ymd(t) }));
        mem.assenze = []; mem.vista = 'admin'; save();
      }
    };
  }

  /* --------------------------------------------------------------- ONLINE */
  function onlineBackend(cfg) {
    let sb = null;
    const CDN = 'js/vendor/supabase.js'; // libreria inclusa nell'app (funziona anche senza CDN)
    function loadScript(src) {
      return new Promise((res, rej) => {
        if (window.supabase && window.supabase.createClient) return res();
        const s = document.createElement('script'); s.src = src; s.onload = res;
        s.onerror = () => rej(new Error('Impossibile caricare Supabase: controlla la connessione'));
        document.head.appendChild(s);
      });
    }
    function chk(r) {
      if (r.error) {
        const m = r.error.message || 'Errore';
        const it = [
          [/row-level security|permission/i, 'Operazione non consentita'],
          [/invalid login credentials/i, 'Email o password errate'],
          [/email not confirmed/i, 'Email non ancora confermata: apri il link che ti abbiamo mandato'],
          [/already registered/i, 'Questa email è già registrata: accedi'],
          [/failed to fetch|network/i, 'Connessione assente: riprova quando sei online'],
          [/rate limit|too many/i, 'Troppi tentativi: riprova tra qualche minuto'],
          [/password should be at least/i, 'La password deve avere almeno 6 caratteri'],
          [/should be different from the old/i, 'La nuova password deve essere diversa dalla precedente'],
          [/exceeded the maximum allowed size|payload too large|entity too large/i, 'File troppo grande (massimo 25 MB)'],
          [/ingressi_movimenti.*(does not exist|schema cache)|could not find the table .*ingressi/i, 'Funzione Ingressi non ancora attiva sul database (vedi README)'],
          [/bucket not found|relation .*allenamenti.* does not exist|could not find the table/i, 'Funzione allenamenti non ancora attiva sul database (vedi README)']
        ].find(x => x[0].test(m));
        throw new Error(it ? it[1] : m);
      }
      return r.data;
    }
    const clean = o => {
      const keys = ['nome', 'cognome', 'soprannome', 'data_nascita', 'telefono', 'email', 'data_iscrizione', 'scadenza_iscrizione',
        'certificato_scadenza', 'certificato_tipo', 'lezioni', 'attivo', 'prova', 'quota_attiva'];
      const r = {}; keys.forEach(k => { r[k] = o[k] === '' || o[k] === undefined ? null : o[k]; });
      r.cognome = r.cognome || ''; r.lezioni = r.lezioni || []; r.attivo = r.attivo !== false; r.prova = r.prova === true; r.quota_attiva = r.quota_attiva !== false;
      if (r.email) r.email = r.email.trim().toLowerCase();
      // periodi di frequenza disabilitata [{da:'YYYY-MM', a:'YYYY-MM'|null}]: inviati solo se presenti (il database potrebbe non averli ancora)
      if (o.sospensioni !== undefined) r.sospensioni = (Array.isArray(o.sospensioni) ? o.sospensioni : []).filter(x => x && /^\d{4}-\d{2}$/.test(x.da || ''))
        .map(x => ({ da: x.da, a: /^\d{4}-\d{2}$/.test(x.a || '') ? x.a : null }));
      return r;
    };

    // "Ricordami": sessione salvata per sempre (localStorage) oppure solo finché il browser resta aperto
    const RK = 'sct-ricordami';
    const ricorda = () => { try { return localStorage.getItem(RK) !== '0'; } catch (e) { return true; } };
    const authStorage = {
      getItem(k) { try { return localStorage.getItem(k) || sessionStorage.getItem(k); } catch (e) { return null; } },
      setItem(k, v) {
        try {
          if (ricorda()) { localStorage.setItem(k, v); sessionStorage.removeItem(k); }
          else { sessionStorage.setItem(k, v); localStorage.removeItem(k); }
        } catch (e) { /* niente memoria */ }
      },
      removeItem(k) { try { localStorage.removeItem(k); sessionStorage.removeItem(k); } catch (e) {} }
    };
    return {
      mode: 'online',
      async init() {
        await loadScript(CDN);
        sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storage: authStorage }
        });
      },
      onAuth(cb) { sb.auth.onAuthStateChange((ev, s) => cb(ev, s)); },
      // email della sessione salvata sul dispositivo (lettura locale, senza rete)
      async localEmail() { try { const { data } = await sb.auth.getSession(); return data && data.session ? (data.session.user.email || '').toLowerCase() : null; } catch (e) { return null; } },
      async signIn(email, password) { chk(await sb.auth.signInWithPassword({ email: email.trim(), password })); },
      async signUp(email, password, meta) {
        const d = chk(await sb.auth.signUp({ email: email.trim(), password, options: { data: meta || {}, emailRedirectTo: location.href.split('#')[0].split('?')[0] } }));
        return { needsConfirm: !d.session };
      },
      async resetPassword(email) {
        chk(await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: location.href.split('#')[0].split('?')[0] }));
      },
      async updatePassword(password) { chk(await sb.auth.updateUser({ password })); },
      setRicorda(v) { try { localStorage.setItem(RK, v ? '1' : '0'); } catch (e) {} },
      getRicorda: ricorda,
      async signOut() {
        await sb.auth.signOut();
        try { if (navigator.credentials && navigator.credentials.preventSilentAccess) await navigator.credentials.preventSilentAccess(); } catch (e) {}
      },
      async session() {
        const { data } = await sb.auth.getSession();
        const s = data && data.session;
        if (!s) return { role: 'anon' };
        const email = (s.user.email || '').toLowerCase();
        const P = window.PRIVACY || { VERSIONE: '1.0' };
        const cons = chk(await sb.from('consensi_privacy').select('versione').eq('user_id', s.user.id).eq('versione', P.VERSIONE).maybeSingle());
        if (!cons) return { role: 'privacy', email, uid: s.user.id };
        const adm = chk(await sb.from('amministratori').select('user_id').eq('user_id', s.user.id).maybeSingle());
        if (adm) return { role: 'admin', email };
        const isc = chk(await sb.from('iscritti').select('*').limit(1));
        if (isc && isc[0]) return { role: 'iscritto', email, iscritto: isc[0] };
        return { role: 'non_abilitato', email };
      },
      async loadAll() {
        const from = new Date(); from.setDate(from.getDate() - 400);
        if (!this._avvisiGenerati) { this._avvisiGenerati = true; try { await sb.rpc('genera_avvisi_certificati'); } catch (e) { /* riprova al prossimo avvio */ } }
        const [imp, isc, pag, ass, ann, reg, con, evs, pe, cnt, avv, nts, pet, alm, ing] = await Promise.all([
          sb.from('impostazioni').select('dati').eq('id', 1).maybeSingle(),
          sb.from('iscritti').select('*').order('cognome').order('nome'),
          paginato((a, b) => sb.from('pagamenti').select('*').order('iscritto_id').order('mese').range(a, b)),
          paginato((a, b) => sb.from('assenze').select('*').gte('data', ymd(from)).order('iscritto_id').order('data').order('slot').range(a, b)),
          sb.from('annullamenti').select('*'),
          sb.from('registrazioni').select('*').order('creato', { ascending: false }),
          sb.from('consensi_privacy').select('email,versione,accettato_il'),
          sb.from('eventi').select('*').gte('data', ymd(from)).order('data').order('ora'),
          sb.from('partecipazioni_eventi').select('*'),
          sb.rpc('conteggio_partecipanti_eventi'),
          sb.from('avvisi').select('*').order('creato', { ascending: false }).limit(150),
          sb.from('note_iscritti').select('*'),
          sb.rpc('partecipanti_eventi_tutti'),
          sb.from('allenamenti').select('*').gte('data', ymd(from)).order('data', { ascending: false }),
          paginato((a, b) => sb.from('ingressi_movimenti').select('*').order('data').order('creato').order('id').range(a, b))
        ]);
        return {
          settings: withDefaults(chk(imp) && chk(imp).dati),
          iscritti: chk(isc) || [], pagamenti: chk(pag) || [], assenze: chk(ass) || [], annullamenti: chk(ann) || [], registrazioni: chk(reg) || [], consensi: chk(con) || [],
          eventi: chk(evs) || [], pe: chk(pe) || [],
          conteggi: (chk(cnt) || []).reduce((m, r) => { m[r.evento_id] = Number(r.n); return m; }, {}),
          avvisi: chk(avv) || [],
          note: (chk(nts) || []).reduce((m, r) => { m[r.iscritto_id] = r.note || ''; return m; }, {}),
          nomiEventi: (pet && !pet.error ? pet.data || [] : []).reduce((m, r) => { (m[r.evento_id] = m[r.evento_id] || []).push(r); return m; }, {}),
          // se la tabella non esiste ancora (database non aggiornato) l'app continua a funzionare
          allenamenti: alm && !alm.error ? alm.data || [] : [],
          allenamentiOff: !!(alm && alm.error && /does not exist|schema cache|not find/i.test(alm.error.message || '')),
          // senza la tabella (database non ancora aggiornato) l'app funziona e la sezione Ingressi mostra un avviso
          // ogni altro errore (permessi, rete) viene mostrato: ignorarlo farebbe risultare "da pagare" la quota di chi è a ingressi
          sospensioniOff: !!(isc && isc.data && isc.data.length && !('sospensioni' in isc.data[0])),
          ingressi: ing && ing.error && !/does not exist|schema cache|not find/i.test(ing.error.message || '') ? chk(ing) : (ing && !ing.error ? ing.data || [] : []),
          ingressiOff: !!(ing && ing.error && /does not exist|schema cache|not find/i.test(ing.error.message || ''))
        };
      },
      async saveSettings(s) {
        chk(await sb.from('impostazioni').update({ dati: s, aggiornato: new Date().toISOString() }).eq('id', 1));
        return s;
      },
      async saveIscritto(o) {
        const row = clean(o);
        const invia = r => o.id ? sb.from('iscritti').update(r).eq('id', o.id).select().single() : sb.from('iscritti').insert(r).select().single();
        let res = await invia(row);
        // database non ancora aggiornato (colonna "sospensioni" mancante): si salva tutto il resto, così la frequenza si disabilita comunque
        if (res.error && 'sospensioni' in row && /sospensioni/i.test(res.error.message || '')) { delete row.sospensioni; res = await invia(row); }
        const saved = chk(res);
        if (o.note !== undefined) {   // note riservate: tabella leggibile solo dall'amministratore
          const n = (o.note || '').trim();
          if (n) chk(await sb.from('note_iscritti').upsert({ iscritto_id: saved.id, note: n, aggiornato: new Date().toISOString() }));
          else chk(await sb.from('note_iscritti').delete().eq('iscritto_id', saved.id));
        }
        return saved;
      },
      async aggiornaMieiDati(nome, cognome, data_nascita) {
        chk(await sb.rpc('aggiorna_miei_dati', { p_nome: nome, p_cognome: cognome, p_data_nascita: data_nascita || null }));
      },
      async segnaLetti(ids) { if (ids.length) chk(await sb.from('avvisi').update({ letto: true }).in('id', ids)); },
      async eliminaAvviso(id) { chk(await sb.from('avvisi').delete().eq('id', id)); },
      async accettaPrivacy(uid, email) {
        const P = window.PRIVACY || { VERSIONE: '1.0' };
        chk(await sb.from('consensi_privacy').insert({ user_id: uid, email, versione: P.VERSIONE }));
      },
      async deleteIscritto(id) { chk(await sb.from('iscritti').delete().eq('id', id)); },
      async saveEvento(o) {
        const row = {};
        ['titolo', 'data', 'ora', 'ora_fine', 'luogo', 'maps_url', 'costo', 'note'].forEach(k => { row[k] = o[k] === '' || o[k] === undefined ? null : o[k]; });
        if (o.id) return chk(await sb.from('eventi').update(row).eq('id', o.id).select().single());
        return chk(await sb.from('eventi').insert(row).select().single());
      },
      async deleteEvento(id) { chk(await sb.from('eventi').delete().eq('id', id)); },
      async saveAllenamento(o) {
        const row = { data: o.data, slot: o.slot || null, titolo: o.titolo, testo: o.testo || null, contenuto: o.contenuto || null,
          allegati: (o.allegati || []).map(a => { const r = Object.assign({}, a); delete r.dataUrl; return r; }), visibile: o.visibile !== false, aggiornato: new Date().toISOString() };
        if (o.id) return chk(await sb.from('allenamenti').update(row).eq('id', o.id).select().single());
        return chk(await sb.from('allenamenti').insert(row).select().single());
      },
      async saveIngresso(o) {
        const row = { iscritto_id: o.iscritto_id, tipo: o.tipo, data: o.data || ymd(new Date()),
          quantita: o.tipo === 'uso' ? 1 : Math.max(1, Math.round(Number(o.quantita) || 1)),
          prezzo: o.tipo === 'uso' || o.prezzo === '' || o.prezzo == null ? null : Number(o.prezzo), note: o.note || null };
        if (o.id) return chk(await sb.from('ingressi_movimenti').update(row).eq('id', o.id).select().single());
        return chk(await sb.from('ingressi_movimenti').insert(row).select().single());
      },
      async deleteIngresso(id) { chk(await sb.from('ingressi_movimenti').delete().eq('id', id)); },
      async deleteIngressiIscritto(iid) { chk(await sb.from('ingressi_movimenti').delete().eq('iscritto_id', iid)); },
      async deleteAllenamento(a) {
        chk(await sb.from('allenamenti').delete().eq('id', a.id));
        const paths = (a.allegati || []).map(x => x.path).filter(Boolean);
        if (paths.length) { try { await sb.storage.from('allenamenti').remove(paths); } catch (e) { /* file orfani: nessun danno */ } }
      },
      async uploadFile(file, data) {
        const safe = (file.name || 'file').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_').slice(-80);
        const path = (data || ymd(new Date())) + '/' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + '-' + safe;
        chk(await sb.storage.from('allenamenti').upload(path, file, { contentType: file.type || 'application/octet-stream', upsert: false }));
        return { path, nome: file.name, tipo: file.type || '', size: file.size };
      },
      async removeFiles(paths) { if (paths && paths.length) { try { await sb.storage.from('allenamenti').remove(paths); } catch (e) {} } },
      async fileUrl(a, download) {
        if (a.url) return a.url;
        const r = await sb.storage.from('allenamenti').createSignedUrl(a.path, 3600, download ? { download: a.nome || true } : undefined);
        return chk(r).signedUrl;
      },
      async partecipa(evento_id, iscritto_id, si) {
        if (si) chk(await sb.from('partecipazioni_eventi').upsert({ evento_id, iscritto_id }, { onConflict: 'evento_id,iscritto_id', ignoreDuplicates: true }));
        else chk(await sb.from('partecipazioni_eventi').delete().eq('evento_id', evento_id).eq('iscritto_id', iscritto_id));
      },
      async partecipantiEvento(id) { return chk(await sb.rpc('partecipanti_evento', { p_evento: id })) || []; },
      async presenzeLezione(data, slot) {
        return chk(await sb.rpc('presenze_lezione_v2', { p_data: data, p_slot: slot })) || [];
      },
      async setPagamento(iscritto_id, mese, pagato, importo, pagato_il, nonDovuta) {
        if (pagato) chk(await sb.from('pagamenti').upsert({ iscritto_id, mese, importo: nonDovuta ? 0 : (importo || null), pagato_il: pagato_il || ymd(new Date()) }));
        else chk(await sb.from('pagamenti').delete().eq('iscritto_id', iscritto_id).eq('mese', mese));
      },
      async addAssenza(a) {
        chk(await sb.from('assenze').upsert({ iscritto_id: a.iscritto_id, data: a.data, slot: a.slot, nota: a.nota || null }));
      },
      async removeAssenza(a) {
        chk(await sb.from('assenze').delete().eq('iscritto_id', a.iscritto_id).eq('data', a.data).eq('slot', a.slot));
      },
      async setAnnullamento(data, slot, motivo) {
        if (motivo === null) chk(await sb.from('annullamenti').delete().eq('data', data).eq('slot', slot));
        else chk(await sb.from('annullamenti').upsert({ data, slot, motivo: motivo || null }));
      }
    };
  }

  const cfg = window.SCT_CONFIG || {};
  window.DB = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY ? onlineBackend(cfg) : demoBackend();
  window.DB_UTIL = { ymd, pad, defaultSettings, withDefaults, paginato };
})();
