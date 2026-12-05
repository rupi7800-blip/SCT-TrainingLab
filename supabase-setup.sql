-- =====================================================================
-- S.C.T. TrainingLab · configurazione del database su Supabase
-- Incolla tutto nel SQL Editor del progetto Supabase e premi "Run".
-- Si può rieseguire senza danni (non cancella i dati).
--
-- Ruoli:
--   amministratore = il PRIMO account registrato (poi se ne aggiungono altri
--                    con l'istruzione in fondo al file). Gestisce anagrafica,
--                    certificati, iscrizioni, quote, giorni e orari.
--   iscritto       = chi si registra con la STESSA email inserita
--                    dall'amministratore nella sua scheda. Vede solo i propri
--                    dati e segnala le proprie assenze.
-- =====================================================================

-- 1. Amministratori -------------------------------------------------------
create table if not exists public.amministratori (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email   text,
  creato  timestamptz not null default now()
);

create or replace function public.e_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from amministratori where user_id = auth.uid());
$$;

create or replace function public.mia_email() returns text
language sql stable set search_path = public as $$
  select lower(coalesce(auth.jwt() ->> 'email', ''));
$$;

-- il primo account registrato diventa amministratore
create or replace function public.nuovo_utente() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from amministratori) then
    insert into amministratori (user_id, email) values (new.id, new.email) on conflict do nothing;
  end if;
  return new;
end $$;

drop trigger if exists sct_nuovo_utente on auth.users;
create trigger sct_nuovo_utente after insert on auth.users
  for each row execute function public.nuovo_utente();

alter table public.amministratori enable row level security;
drop policy if exists "admin leggi" on public.amministratori;
create policy "admin leggi" on public.amministratori for select to authenticated
  using (user_id = auth.uid() or e_admin());

-- 2. Impostazioni (giorni, orari, stagione, quota) --------------------------
create table if not exists public.impostazioni (
  id         int primary key default 1 check (id = 1),
  dati       jsonb not null default '{}'::jsonb,
  aggiornato timestamptz not null default now()
);
insert into public.impostazioni (id, dati) values (1, '{}'::jsonb) on conflict (id) do nothing;

alter table public.impostazioni enable row level security;
drop policy if exists "imp leggi" on public.impostazioni;
drop policy if exists "imp modifica" on public.impostazioni;
create policy "imp leggi" on public.impostazioni for select to authenticated using (true);
create policy "imp modifica" on public.impostazioni for update to authenticated
  using (e_admin()) with check (e_admin());

-- 3. Anagrafica iscritti ----------------------------------------------------
create table if not exists public.iscritti (
  id                   uuid primary key default gen_random_uuid(),
  nome                 text not null check (char_length(nome) between 1 and 60),
  cognome              text not null default '' check (char_length(cognome) <= 60),
  telefono             text check (telefono is null or char_length(telefono) <= 30),
  email                text check (email is null or char_length(email) <= 120),
  data_iscrizione      date,
  scadenza_iscrizione  date,
  certificato_scadenza date,
  certificato_tipo     text check (certificato_tipo is null or certificato_tipo in ('non_agonistico','agonistico')),
  lezioni              text[] not null default '{}',   -- id delle lezioni settimanali frequentate
  attivo               boolean not null default true,
  note                 text check (note is null or char_length(note) <= 1000),
  creato               timestamptz not null default now()
);
create index if not exists iscritti_email_idx on public.iscritti (lower(email));

create or replace function public.mio_iscritto(iid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from iscritti
                 where id = iid and email is not null and email <> '' and lower(email) = mia_email());
$$;

alter table public.iscritti enable row level security;
drop policy if exists "isc leggi" on public.iscritti;
drop policy if exists "isc crea" on public.iscritti;
drop policy if exists "isc modifica" on public.iscritti;
drop policy if exists "isc elimina" on public.iscritti;
create policy "isc leggi" on public.iscritti for select to authenticated
  using (e_admin() or (email is not null and lower(email) = mia_email()));
create policy "isc crea" on public.iscritti for insert to authenticated with check (e_admin());
create policy "isc modifica" on public.iscritti for update to authenticated using (e_admin()) with check (e_admin());
create policy "isc elimina" on public.iscritti for delete to authenticated using (e_admin());

-- 4. Quote mensili ------------------------------------------------------------
create table if not exists public.pagamenti (
  iscritto_id uuid not null references public.iscritti(id) on delete cascade,
  mese        text not null check (mese ~ '^[0-9]{4}-[0-9]{2}$'),   -- es. 2026-11
  importo     numeric(8,2),
  pagato_il   date not null default current_date,
  primary key (iscritto_id, mese)
);

alter table public.pagamenti enable row level security;
drop policy if exists "pag leggi" on public.pagamenti;
drop policy if exists "pag crea" on public.pagamenti;
drop policy if exists "pag modifica" on public.pagamenti;
drop policy if exists "pag elimina" on public.pagamenti;
create policy "pag leggi" on public.pagamenti for select to authenticated
  using (e_admin() or mio_iscritto(iscritto_id));
create policy "pag crea" on public.pagamenti for insert to authenticated with check (e_admin());
create policy "pag modifica" on public.pagamenti for update to authenticated using (e_admin()) with check (e_admin());
create policy "pag elimina" on public.pagamenti for delete to authenticated using (e_admin());

-- 5. Assenze (tutti risultano presenti salvo segnalazione) ----------------------
create table if not exists public.assenze (
  iscritto_id uuid not null references public.iscritti(id) on delete cascade,
  data        date not null,
  slot        text not null,          -- id della lezione settimanale
  nota        text check (nota is null or char_length(nota) <= 200),
  creato      timestamptz not null default now(),
  primary key (iscritto_id, data, slot)
);
create index if not exists assenze_data_idx on public.assenze (data);

alter table public.assenze enable row level security;
drop policy if exists "ass leggi" on public.assenze;
drop policy if exists "ass crea" on public.assenze;
drop policy if exists "ass modifica" on public.assenze;
drop policy if exists "ass elimina" on public.assenze;
create policy "ass leggi" on public.assenze for select to authenticated
  using (e_admin() or mio_iscritto(iscritto_id));
-- l'iscritto segnala/annulla solo le proprie assenze, da oggi in avanti
create policy "ass crea" on public.assenze for insert to authenticated
  with check (e_admin() or (mio_iscritto(iscritto_id) and data >= current_date));
create policy "ass modifica" on public.assenze for update to authenticated
  using (e_admin() or (mio_iscritto(iscritto_id) and data >= current_date))
  with check (e_admin() or (mio_iscritto(iscritto_id) and data >= current_date));
create policy "ass elimina" on public.assenze for delete to authenticated
  using (e_admin() or (mio_iscritto(iscritto_id) and data >= current_date));

-- 6. Lezioni annullate (festività, maltempo…) ----------------------------------
create table if not exists public.annullamenti (
  data   date not null,
  slot   text not null,
  motivo text check (motivo is null or char_length(motivo) <= 200),
  primary key (data, slot)
);

alter table public.annullamenti enable row level security;
drop policy if exists "ann leggi" on public.annullamenti;
drop policy if exists "ann crea" on public.annullamenti;
drop policy if exists "ann modifica" on public.annullamenti;
drop policy if exists "ann elimina" on public.annullamenti;
create policy "ann leggi" on public.annullamenti for select to authenticated using (true);
create policy "ann crea" on public.annullamenti for insert to authenticated with check (e_admin());
create policy "ann modifica" on public.annullamenti for update to authenticated using (e_admin()) with check (e_admin());
create policy "ann elimina" on public.annullamenti for delete to authenticated using (e_admin());

-- 7. Permessi di base -------------------------------------------------------------
grant usage on schema public to authenticated;
grant select on public.amministratori to authenticated;
grant select, update on public.impostazioni to authenticated;
grant select, insert, update, delete on public.iscritti, public.pagamenti,
  public.assenze, public.annullamenti to authenticated;
grant execute on function public.e_admin(), public.mia_email(), public.mio_iscritto(uuid) to authenticated;
revoke execute on function public.e_admin(), public.mio_iscritto(uuid), public.nuovo_utente(), public.mia_email() from public, anon;
revoke execute on function public.nuovo_utente() from authenticated;

-- =====================================================================
-- Aggiungere un altro amministratore (dopo che si è registrato nell'app):
--   insert into public.amministratori (user_id, email)
--   select id, email from auth.users where lower(email) = lower('mail@esempio.it');
-- =====================================================================

-- =====================================================================
-- v1.1 · Registrazione con nome, cognome, data di nascita e consenso privacy
-- =====================================================================
alter table public.iscritti add column if not exists data_nascita date;

create table if not exists public.registrazioni (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  email        text not null,
  nome         text not null default '' check (char_length(nome) <= 60),
  cognome      text not null default '' check (char_length(cognome) <= 60),
  data_nascita date,
  creato       timestamptz not null default now()
);
alter table public.registrazioni enable row level security;
drop policy if exists "reg leggi" on public.registrazioni;
drop policy if exists "reg crea" on public.registrazioni;
drop policy if exists "reg modifica" on public.registrazioni;
create policy "reg leggi" on public.registrazioni for select to authenticated
  using (user_id = (select auth.uid()) or e_admin());
create policy "reg crea" on public.registrazioni for insert to authenticated
  with check (user_id = (select auth.uid()) and lower(email) = mia_email());
create policy "reg modifica" on public.registrazioni for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and lower(email) = mia_email());
grant select, insert, update on public.registrazioni to authenticated;

create table if not exists public.consensi_privacy (
  user_id      uuid not null references auth.users(id) on delete cascade,
  email        text not null,
  versione     text not null check (char_length(versione) <= 20),
  accettato_il timestamptz not null default now(),
  primary key (user_id, versione)
);
alter table public.consensi_privacy enable row level security;
drop policy if exists "cons leggi" on public.consensi_privacy;
drop policy if exists "cons crea" on public.consensi_privacy;
create policy "cons leggi" on public.consensi_privacy for select to authenticated
  using (user_id = (select auth.uid()) or e_admin());
create policy "cons crea" on public.consensi_privacy for insert to authenticated
  with check (user_id = (select auth.uid()) and lower(email) = mia_email());
grant select, insert on public.consensi_privacy to authenticated;

-- alla registrazione: primo account = amministratore, salva dati e consenso
create or replace function public.nuovo_utente() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  dn date;
begin
  if not exists (select 1 from amministratori) then
    insert into amministratori (user_id, email) values (new.id, new.email) on conflict do nothing;
  end if;
  begin dn := nullif(m->>'data_nascita', '')::date; exception when others then dn := null; end;
  insert into registrazioni (user_id, email, nome, cognome, data_nascita)
  values (new.id, lower(new.email), left(coalesce(m->>'nome', ''), 60), left(coalesce(m->>'cognome', ''), 60), dn)
  on conflict (user_id) do nothing;
  if coalesce(m->>'privacy_versione', '') <> '' then
    insert into consensi_privacy (user_id, email, versione, accettato_il)
    values (new.id, lower(new.email), left(m->>'privacy_versione', 20), now())
    on conflict do nothing;
  end if;
  if dn is not null then
    update iscritti set data_nascita = dn
    where lower(email) = lower(new.email) and data_nascita is null;
  end if;
  return new;
end $$;
revoke execute on function public.nuovo_utente() from public, anon, authenticated;

-- =====================================================================
-- v1.2 · Scheda presenze: nome + iniziale del cognome, visibile agli iscritti
-- =====================================================================
create or replace function public.presenze_lezione(p_data date, p_slot text)
returns table (nome text, iniziale text, assente boolean)
language sql stable security definer set search_path = public as $$
  select i.nome,
         upper(left(coalesce(i.cognome, ''), 1)) as iniziale,
         exists (select 1 from assenze a where a.iscritto_id = i.id and a.data = p_data and a.slot = p_slot) as assente
  from iscritti i
  where (e_admin() or exists (select 1 from iscritti me
                              where me.email is not null and me.email <> '' and lower(me.email) = mia_email() and me.attivo))
    and i.attivo
    and p_slot = any (i.lezioni)
    and (i.data_iscrizione is null or i.data_iscrizione <= p_data)
  order by i.nome, i.cognome;
$$;
revoke execute on function public.presenze_lezione(date, text) from public, anon;
grant execute on function public.presenze_lezione(date, text) to authenticated;

-- =====================================================================
-- v1.4 · Eventi con partecipazione ("Partecipo")
-- =====================================================================
create table if not exists public.eventi (
  id        uuid primary key default gen_random_uuid(),
  titolo    text not null check (char_length(titolo) between 1 and 120),
  data      date not null,
  ora       time,
  ora_fine  time,
  luogo     text check (luogo is null or char_length(luogo) <= 200),
  maps_url  text check (maps_url is null or char_length(maps_url) <= 500),
  costo     numeric(8,2) check (costo is null or costo >= 0),
  note      text check (note is null or char_length(note) <= 2000),
  creato    timestamptz not null default now()
);
create index if not exists eventi_data_idx on public.eventi (data);

create or replace function public.e_iscritto_attivo() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from iscritti where email is not null and email <> '' and lower(email) = mia_email() and attivo);
$$;
revoke execute on function public.e_iscritto_attivo() from public, anon;
grant execute on function public.e_iscritto_attivo() to authenticated;

alter table public.eventi enable row level security;
drop policy if exists "ev leggi" on public.eventi;
drop policy if exists "ev crea" on public.eventi;
drop policy if exists "ev modifica" on public.eventi;
drop policy if exists "ev elimina" on public.eventi;
create policy "ev leggi" on public.eventi for select to authenticated using (e_admin() or e_iscritto_attivo());
create policy "ev crea" on public.eventi for insert to authenticated with check (e_admin());
create policy "ev modifica" on public.eventi for update to authenticated using (e_admin()) with check (e_admin());
create policy "ev elimina" on public.eventi for delete to authenticated using (e_admin());

create table if not exists public.partecipazioni_eventi (
  evento_id   uuid not null references public.eventi(id) on delete cascade,
  iscritto_id uuid not null references public.iscritti(id) on delete cascade,
  creato      timestamptz not null default now(),
  primary key (evento_id, iscritto_id)
);
alter table public.partecipazioni_eventi enable row level security;
drop policy if exists "pe leggi" on public.partecipazioni_eventi;
drop policy if exists "pe crea" on public.partecipazioni_eventi;
drop policy if exists "pe elimina" on public.partecipazioni_eventi;
create policy "pe leggi" on public.partecipazioni_eventi for select to authenticated
  using (e_admin() or mio_iscritto(iscritto_id));
create policy "pe crea" on public.partecipazioni_eventi for insert to authenticated
  with check (e_admin() or (mio_iscritto(iscritto_id)
    and exists (select 1 from eventi e where e.id = evento_id and e.data >= current_date)));
create policy "pe elimina" on public.partecipazioni_eventi for delete to authenticated
  using (e_admin() or (mio_iscritto(iscritto_id)
    and exists (select 1 from eventi e where e.id = evento_id and e.data >= current_date)));
grant select, insert, update, delete on public.eventi to authenticated;
grant select, insert, delete on public.partecipazioni_eventi to authenticated;

create or replace function public.conteggio_partecipanti_eventi()
returns table (evento_id uuid, n bigint)
language sql stable security definer set search_path = public as $$
  select p.evento_id, count(*) from partecipazioni_eventi p
  where e_admin() or e_iscritto_attivo()
  group by p.evento_id;
$$;
revoke execute on function public.conteggio_partecipanti_eventi() from public, anon;
grant execute on function public.conteggio_partecipanti_eventi() to authenticated;

-- =====================================================================
-- v1.5 · Soprannome, compleanni, presenze con soprannome
-- =====================================================================
alter table public.iscritti add column if not exists soprannome text check (soprannome is null or char_length(soprannome) <= 30);
alter table public.registrazioni add column if not exists soprannome text check (soprannome is null or char_length(soprannome) <= 30);

create or replace function public.nuovo_utente() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  dn date;
  sp text := nullif(left(trim(coalesce(m->>'soprannome', '')), 30), '');
begin
  if not exists (select 1 from amministratori) then
    insert into amministratori (user_id, email) values (new.id, new.email) on conflict do nothing;
  end if;
  begin dn := nullif(m->>'data_nascita', '')::date; exception when others then dn := null; end;
  insert into registrazioni (user_id, email, nome, cognome, data_nascita, soprannome)
  values (new.id, lower(new.email), left(coalesce(m->>'nome', ''), 60), left(coalesce(m->>'cognome', ''), 60), dn, sp)
  on conflict (user_id) do nothing;
  if coalesce(m->>'privacy_versione', '') <> '' then
    insert into consensi_privacy (user_id, email, versione, accettato_il)
    values (new.id, lower(new.email), left(m->>'privacy_versione', 20), now())
    on conflict do nothing;
  end if;
  update iscritti set data_nascita = coalesce(data_nascita, dn), soprannome = coalesce(soprannome, sp)
  where lower(email) = lower(new.email) and (dn is not null or sp is not null);
  return new;
end $$;
revoke execute on function public.nuovo_utente() from public, anon, authenticated;

create or replace function public.presenze_lezione_v2(p_data date, p_slot text)
returns table (nome text, iniziale text, soprannome text, assente boolean)
language sql stable security definer set search_path = public as $$
  select i.nome,
         upper(left(coalesce(i.cognome, ''), 1)),
         nullif(trim(coalesce(i.soprannome, '')), ''),
         exists (select 1 from assenze a where a.iscritto_id = i.id and a.data = p_data and a.slot = p_slot)
  from iscritti i
  where (e_admin() or e_iscritto_attivo())
    and i.attivo
    and p_slot = any (i.lezioni)
    and (i.data_iscrizione is null or i.data_iscrizione <= p_data)
  order by coalesce(nullif(trim(i.soprannome), ''), i.nome), i.cognome;
$$;
revoke execute on function public.presenze_lezione_v2(date, text) from public, anon;
grant execute on function public.presenze_lezione_v2(date, text) to authenticated;

-- =====================================================================
-- v1.6 · Avvisi, collegamento automatico alla registrazione, dati riservati
-- (vedi migrazione "avvisi_collegamento_privacy" applicata al progetto)
-- =====================================================================
create table if not exists public.avvisi (
  id                    uuid primary key default gen_random_uuid(),
  per_admin             boolean not null default false,
  destinatario_iscritto uuid references public.iscritti(id) on delete cascade,
  iscritto_id           uuid references public.iscritti(id) on delete cascade,
  tipo                  text not null,
  titolo                text not null,
  testo                 text,
  chiave                text unique,
  letto                 boolean not null default false,
  creato                timestamptz not null default now(),
  check (per_admin or destinatario_iscritto is not null)
);
create index if not exists avvisi_dest_idx on public.avvisi (destinatario_iscritto);
alter table public.avvisi enable row level security;
drop policy if exists "avv leggi" on public.avvisi;
drop policy if exists "avv letto" on public.avvisi;
drop policy if exists "avv elimina" on public.avvisi;
create policy "avv leggi" on public.avvisi for select to authenticated
  using ((per_admin and e_admin()) or (destinatario_iscritto is not null and mio_iscritto(destinatario_iscritto)));
create policy "avv letto" on public.avvisi for update to authenticated
  using ((per_admin and e_admin()) or (destinatario_iscritto is not null and mio_iscritto(destinatario_iscritto)))
  with check ((per_admin and e_admin()) or (destinatario_iscritto is not null and mio_iscritto(destinatario_iscritto)));
create policy "avv elimina" on public.avvisi for delete to authenticated using (per_admin and e_admin());
grant select, delete on public.avvisi to authenticated;
grant update (letto) on public.avvisi to authenticated;

create table if not exists public.note_iscritti (
  iscritto_id uuid primary key references public.iscritti(id) on delete cascade,
  note        text check (note is null or char_length(note) <= 1000),
  aggiornato  timestamptz not null default now()
);
alter table public.note_iscritti enable row level security;
drop policy if exists "note leggi" on public.note_iscritti;
drop policy if exists "note crea" on public.note_iscritti;
drop policy if exists "note modifica" on public.note_iscritti;
drop policy if exists "note elimina" on public.note_iscritti;
create policy "note leggi" on public.note_iscritti for select to authenticated using (e_admin());
create policy "note crea" on public.note_iscritti for insert to authenticated with check (e_admin());
create policy "note modifica" on public.note_iscritti for update to authenticated using (e_admin()) with check (e_admin());
create policy "note elimina" on public.note_iscritti for delete to authenticated using (e_admin());
grant select, insert, update, delete on public.note_iscritti to authenticated;

alter policy "pag leggi" on public.pagamenti using (e_admin());
-- Le funzioni genera_avvisi_certificati() e nuovo_utente() aggiornate, e il job pg_cron
-- 'sct-avvisi-certificati' (ogni giorno alle 06:00 UTC), sono nella migrazione del progetto.

-- =====================================================================
-- v1.7 · Quote visibili all'iscritto, modifica dati personali, account di prova
-- =====================================================================
alter policy "pag leggi" on public.pagamenti using (e_admin() or mio_iscritto(iscritto_id));
alter table public.iscritti add column if not exists prova boolean not null default false;
-- Funzione aggiorna_miei_dati(nome, cognome, data_nascita): l'iscritto modifica solo questi campi
-- (avvisa l'amministratore). genera_avvisi_certificati(), presenze_lezione_v2() e nuovo_utente()
-- escludono l'account di prova. Testo completo nella migrazione "dati_iscritto_prova_mesi".

-- v1.7.1 · quota attivabile/disattivabile per iscritto
alter table public.iscritti add column if not exists quota_attiva boolean not null default true;

-- v1.7.2 · genera_avvisi_certificati() crea anche l'avviso "Certificato medico mancante"
-- (una volta per iscritto, chiave A:/U:cert_mancante:<id>) — vedi migrazione "avviso_certificato_mancante".

-- v1.8 · gli iscritti vedono chi partecipa agli eventi (soprannome o nome + iniziale)
create or replace function public.partecipanti_evento(p_evento uuid)
returns table (nome text, iniziale text, soprannome text)
language sql stable security definer set search_path = public as $$
  select i.nome, upper(left(coalesce(i.cognome, ''), 1)), nullif(trim(coalesce(i.soprannome, '')), '')
  from partecipazioni_eventi p join iscritti i on i.id = p.iscritto_id
  where (e_admin() or e_iscritto_attivo()) and p.evento_id = p_evento and not i.prova
  order by coalesce(nullif(trim(i.soprannome), ''), i.nome), i.cognome;
$$;
revoke execute on function public.partecipanti_evento(uuid) from public, anon;
grant execute on function public.partecipanti_evento(uuid) to authenticated;

-- v1.8.1 · nomi dei partecipanti di tutti gli eventi (per mostrarli nel riquadro dell'evento)
create or replace function public.partecipanti_eventi_tutti()
returns table (evento_id uuid, nome text, iniziale text, soprannome text)
language sql stable security definer set search_path = public as $$
  select p.evento_id, i.nome, upper(left(coalesce(i.cognome, ''), 1)), nullif(trim(coalesce(i.soprannome, '')), '')
  from partecipazioni_eventi p join iscritti i on i.id = p.iscritto_id join eventi e on e.id = p.evento_id
  where (e_admin() or e_iscritto_attivo()) and not i.prova and e.data >= current_date - 400
  order by p.evento_id, coalesce(nullif(trim(i.soprannome), ''), i.nome), i.cognome;
$$;
revoke execute on function public.partecipanti_eventi_tutti() from public, anon;
grant execute on function public.partecipanti_eventi_tutti() to authenticated;

-- =====================================================================
-- v1.9 · Allenamento del giorno (testo, JSON di Claude, file e link)
-- File in uno spazio privato "allenamenti" (max 25 MB a file): l'iscritto
-- attivo vede solo i file degli allenamenti visibili.
-- =====================================================================
create table if not exists public.allenamenti (
  id         uuid primary key default gen_random_uuid(),
  data       date not null,
  slot       text check (slot is null or char_length(slot) <= 40),
  titolo     text not null check (char_length(titolo) between 1 and 120),
  testo      text check (testo is null or char_length(testo) <= 40000),
  contenuto  jsonb,
  allegati   jsonb not null default '[]'::jsonb,
  visibile   boolean not null default true,
  creato     timestamptz not null default now(),
  aggiornato timestamptz not null default now(),
  check (contenuto is null or pg_column_size(contenuto) <= 200000),
  check (pg_column_size(allegati) <= 1500000)
);
create index if not exists allenamenti_data_idx on public.allenamenti (data);

alter table public.allenamenti enable row level security;
drop policy if exists "all leggi" on public.allenamenti;
drop policy if exists "all crea" on public.allenamenti;
drop policy if exists "all modifica" on public.allenamenti;
drop policy if exists "all elimina" on public.allenamenti;
create policy "all leggi" on public.allenamenti for select to authenticated
  using (e_admin() or (visibile and e_iscritto_attivo()));
create policy "all crea" on public.allenamenti for insert to authenticated with check (e_admin());
create policy "all modifica" on public.allenamenti for update to authenticated using (e_admin()) with check (e_admin());
create policy "all elimina" on public.allenamenti for delete to authenticated using (e_admin());
grant select, insert, update, delete on public.allenamenti to authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('allenamenti', 'allenamenti', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;

drop policy if exists "sct allenamenti leggi" on storage.objects;
drop policy if exists "sct allenamenti carica" on storage.objects;
drop policy if exists "sct allenamenti modifica" on storage.objects;
drop policy if exists "sct allenamenti elimina" on storage.objects;
create policy "sct allenamenti leggi" on storage.objects for select to authenticated
  using (bucket_id = 'allenamenti' and (public.e_admin() or (public.e_iscritto_attivo() and exists (
    select 1 from public.allenamenti a
    where a.visibile and a.allegati @> jsonb_build_array(jsonb_build_object('path', storage.objects.name))))));
create policy "sct allenamenti carica" on storage.objects for insert to authenticated
  with check (bucket_id = 'allenamenti' and public.e_admin());
create policy "sct allenamenti modifica" on storage.objects for update to authenticated
  using (bucket_id = 'allenamenti' and public.e_admin()) with check (bucket_id = 'allenamenti' and public.e_admin());
create policy "sct allenamenti elimina" on storage.objects for delete to authenticated
  using (bucket_id = 'allenamenti' and public.e_admin());

-- =====================================================================
-- v1.12 · Ingressi prepagati (per chi non paga la quota mensile)
-- Un movimento = un acquisto di ingressi (quantita, prezzo totale, data)
-- oppure un ingresso effettuato (tipo 'uso', quantita 1).
-- Ingressi rimasti = somma acquisti − numero di ingressi effettuati.
-- Solo l'amministratore scrive; l'iscritto legge solo i propri movimenti.
-- =====================================================================
create table if not exists public.ingressi_movimenti (
  id          uuid primary key default gen_random_uuid(),
  iscritto_id uuid not null references public.iscritti(id) on delete cascade,
  tipo        text not null check (tipo in ('acquisto', 'uso')),
  data        date not null default current_date,
  quantita    int  not null default 1 check (quantita between 1 and 1000),
  prezzo      numeric(8,2) check (prezzo is null or prezzo >= 0),
  note        text check (note is null or char_length(note) <= 200),
  creato      timestamptz not null default now(),
  check (tipo = 'acquisto' or quantita = 1)
);
create index if not exists ingressi_mov_iscritto_idx on public.ingressi_movimenti (iscritto_id, data);

alter table public.ingressi_movimenti enable row level security;
drop policy if exists "ing leggi" on public.ingressi_movimenti;
drop policy if exists "ing crea" on public.ingressi_movimenti;
drop policy if exists "ing modifica" on public.ingressi_movimenti;
drop policy if exists "ing elimina" on public.ingressi_movimenti;
create policy "ing leggi" on public.ingressi_movimenti for select to authenticated
  using (e_admin() or mio_iscritto(iscritto_id));
create policy "ing crea" on public.ingressi_movimenti for insert to authenticated with check (e_admin());
create policy "ing modifica" on public.ingressi_movimenti for update to authenticated using (e_admin()) with check (e_admin());
create policy "ing elimina" on public.ingressi_movimenti for delete to authenticated using (e_admin());
grant select, insert, update, delete on public.ingressi_movimenti to authenticated;

-- =====================================================================
-- v1.13 · Frequenza disabilitata: i mesi precedenti restano com'erano
-- Periodi di sospensione per iscritto: [{"da":"2026-10","a":null}]
-- (quote dovute fino al mese "da" incluso; non dovute dopo, fino al mese "a" escluso).
-- =====================================================================
alter table public.iscritti
  add column if not exists sospensioni jsonb not null default '[]'::jsonb
  check (jsonb_typeof(sospensioni) = 'array');

-- =====================================================================
-- v1.14 · Quota "non dovuta" segnata a mano dalla griglia
-- Nessuna modifica al database: un pagamento con importo = 0 significa
-- "quota non dovuta" per quell'iscritto e quel mese (non conta come pagata).
-- =====================================================================
