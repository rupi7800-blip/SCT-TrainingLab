# S.C.T. TrainingLab

Web app del **Training Lab dello Sci Club Taino** — installabile su Android e iPhone (PWA).

## Funzioni
- **Calendario** delle lezioni: tocchi un giorno e vedi i partecipanti. Tutti risultano presenti; le assenze segnalate compaiono in rosso (con il motivo) e il numero di assenti appare sul giorno.
- **Iscritti** (solo amministratore): elenco con semafori **C** certificato · **I** iscrizione · **Q** quota del mese (verde ok, giallo in scadenza, rosso scaduto/da pagare), ricerca e filtri.
- **Scheda personale**: chiamata e WhatsApp diretti, mail, dati anagrafici, lezioni frequentate (entrambe o una sola), iscrizione con data e scadenza, certificato medico, quote mensili mese per mese, storico assenze.
- **Allenamenti**: l'allenamento del giorno, collegato a una data (e volendo a una sola lezione). Si carica come:
  - risposta di **Claude** incollata (testo/Markdown o JSON): il JSON diventa una scheda con blocchi ed esercizi che gli iscritti spuntano mentre si allenano. Il tasto "Copia istruzioni per Claude" prepara la richiesta nel formato giusto;
  - **file**: PDF, foto (ridotte automaticamente), video, audio, JSON, Markdown/TXT, pagine HTML (mostrate in un riquadro isolato), CSV (tabella), documenti Office;
  - **link** (video YouTube, pagine, chat condivise).
  Si può tenere nascosto agli iscritti per prepararlo in anticipo e duplicare su un'altra data. Compare nella home dell'iscritto, nel calendario e sulle lezioni.
- **Ingressi** (Iscritti → Ingressi, amministratore): per chi non paga la quota mensile ma un numero di **ingressi prepagati**. Per ogni persona segni quanti ingressi ha acquistato e a che prezzo (anche più acquisti nel tempo), e spunti gli ingressi effettuati con "✓ Segna ingresso" (con Annulla). La scheda mostra rimasti, acquistati, effettuati, spesa totale, un pallino per ogni ingresso e l'elenco di acquisti e ingressi. Chi paga a ingressi non compare tra le quote mensili da pagare. L'iscritto vede i suoi ingressi in home e nel profilo e riceve un avviso (anche come notifica all'apertura) quando **ne mancano due**, **ne manca uno** e quando sono **terminati**, sempre con la frase "Ricorda di rinnovare i tuoi ingressi!".
- **Modifica quote dalla griglia** (✏️ Modifica, amministratore): scegli "Segna come" **Pagata**, **Non pagata** o **Non dovuta** e tocca le celle (toccare una cella già in quello stato la riporta a non pagata; compare Annulla). "Non dovuta" (⊘) esonera quel mese per quella persona: non conta né tra le quote pagate né tra quelle da pagare. Si registra come pagamento di importo 0: nessuna modifica al database.
- **Impostazioni** (amministratore): giorni e orari delle lezioni, luogo, periodo della stagione, quota mensile, giorni di preavviso per il giallo. Le singole lezioni si annullano dal calendario.
- **Pulsante HIFT Lab** nella home e nel profilo degli iscritti: apre l'app di allenamenti funzionali HIFT Lab. L'amministratore lo attiva o disattiva per tutti (e ne cambia l'indirizzo) in Impostazioni → Collegamento HIFT Lab, oppure per un singolo iscritto con l'interruttore "Pulsante HIFT Lab" nella sua scheda anagrafica. Tutto è salvato nelle impostazioni (elenco degli iscritti esclusi), senza modifiche al database.
- **Iscritti**: vedono le proprie prossime lezioni, segnalano o ritirano un'assenza, controllano certificato, iscrizione e quota.
- **Sistema di aggiornamento** come AgendApp: tasto "Aggiorna" + notifica quando `version.json` ha una versione nuova.

## Prova subito
Senza configurare nulla l'app parte in **modalità prova** (dati solo sul dispositivo). In Impostazioni → "Carica iscritti di esempio"; dalla barra in alto si passa dalla vista amministratore a quella di un iscritto.

## Messa online (dati condivisi)
1. Crea un progetto gratuito su supabase.com.
2. SQL Editor → incolla `supabase-setup.sql` → Run.
3. Authentication → Sign In / Providers → Email: attivo. (Facoltativo: disattiva "Confirm email" per evitare la mail di conferma.)
4. Authentication → URL Configuration → Site URL = indirizzo GitHub Pages dell'app.
5. Project Settings → API: copia Project URL e chiave `anon public` in `js/config.js`.
6. **Registrati per primo dall'app: il primo account diventa amministratore.**
7. Per ogni iscritto inserisci la sua email nella scheda: l'iscritto si registra con quella email e vede solo i propri dati.

Per la funzione "Frequenza disabilitata" con i mesi precedenti ancora visibili in griglia serve la parte **v1.13** di `supabase-setup.sql` (colonna `sospensioni` su `iscritti`). Senza, la frequenza si disabilita comunque e la scheda mostra un avviso, ma i mesi precedenti non vengono ricordati: **esegui il blocco SQL v1.13 prima di pubblicare la 1.13.0**.

Per la sezione Ingressi serve la parte **v1.12** di `supabase-setup.sql` (tabella `ingressi_movimenti`). Senza, l'app funziona lo stesso e la sezione mostra un avviso.

Per la sezione Allenamenti serve la parte **v1.9** di `supabase-setup.sql` (tabella `allenamenti` e spazio file privato). Senza, l'app funziona lo stesso e mostra un avviso.

## Pubblicare un aggiornamento
Ad ogni modifica aumenta il numero di versione in **tre punti**: `version.json`, `window.APP_VERSION` e `data-version` in `index.html`.
