-- Diario di Posa · RUOLI DEGLI ACCESSI DEL RIVENDITORE: titolare, logistica / commerciale, amministrazione.
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Servono già lanciati: sedi_rivenditori.sql, consuntivi_accettazione.sql, firma_rivenditore.sql. Non cancella dati.
-- Gli accessi che ci sono già diventano «titolare»: vedono tutto come prima.
--
--  • Titolare: vede tutto di tutte le sedi; è l'unico che accetta e firma i PREVENTIVI; firma anche i consuntivi.
--  • Logistica / commerciale: calendario, cantieri, date, preventivi con i prezzi; NON vede i consuntivi; non firma i preventivi.
--  • Amministrazione: solo preventivi e consuntivi che mandi (e il listino); firma i consuntivi. Senza sede = di tutte le sedi.
-- Le sedi restano separate; chi non ha sede (o è titolare) vede tutte le sedi, e i suoi documenti li vede tutta l'azienda.

alter table public.membri add column if not exists profilo text not null default 'titolare';
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'membri_profilo_ok') then
    alter table public.membri add constraint membri_profilo_ok check (profilo in ('titolare', 'logistica', 'amministrazione'));
  end if;
end $$;

-- l'azienda del rivenditore (senza la sede)
create or replace function public._azienda_riv(m public.membri) returns text
language sql stable set search_path = '' as $$
  select case when coalesce(m.cliente_id, '') <> '' then 'c:' || m.cliente_id
              when public._nome_base(coalesce(nullif(m.cliente_nome, ''), nullif(m.azienda, ''), m.nome)) <> '' then 'n:' || public._nome_base(coalesce(nullif(m.cliente_nome, ''), nullif(m.azienda, ''), m.nome))
              else 'u:' || m.user_id::text end
$$;
create or replace function public._tutte_sedi(m public.membri) returns boolean
language sql stable set search_path = '' as $$ select coalesce(m.profilo, 'titolare') = 'titolare' or coalesce(btrim(m.sede), '') = '' $$;
-- io vedo le cose di «lui»: stessa azienda e (uno dei due vale per tutte le sedi, oppure stessa sede)
create or replace function public._vede_membro(io public.membri, lui public.membri) returns boolean
language sql stable set search_path = '' as $$
  select io.titolare = lui.titolare and io.ruolo = 'rivenditore' and lui.ruolo = 'rivenditore'
     and public._azienda_riv(io) = public._azienda_riv(lui)
     and (io.user_id = lui.user_id or public._tutte_sedi(io) or public._tutte_sedi(lui) or lower(btrim(io.sede)) = lower(btrim(lui.sede)))
$$;

create or replace function public._stessa_azienda(altro uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select altro = auth.uid() or exists (
    select 1 from public.membri io join public.membri lui on lui.titolare = io.titolare
     where io.user_id = auth.uid() and io.stato = 'attivo' and lui.user_id = altro and public._vede_membro(io, lui))
$$;
revoke all on function public._stessa_azienda(uuid) from public, anon;
grant execute on function public._stessa_azienda(uuid) to authenticated;

-- quali documenti vede ogni ruolo
create or replace function public._doc_per_profilo(prof text, kind text, path text, consuntivo text) returns boolean
language sql immutable set search_path = '' as $$
  select case coalesce(prof, 'titolare')
    when 'logistica' then coalesce(consuntivo, '') = '' and position('/consuntivi/' in coalesce(path, '')) = 0
    when 'amministrazione' then kind = 'preventivi' or coalesce(consuntivo, '') <> '' or position('/consuntivi/' in coalesce(path, '')) > 0 or position('/preventivi/' in coalesce(path, '')) > 0
    else true end
$$;
create or replace function public._mio_profilo() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce((select profilo from public.membri where user_id = auth.uid() and ruolo = 'rivenditore'), 'titolare')
$$;
revoke all on function public._mio_profilo() from public, anon;
grant execute on function public._mio_profilo() to authenticated;

drop policy if exists "documenti cliente: vede" on public.documenti_cliente;
create policy "documenti cliente: vede" on public.documenti_cliente for select to authenticated
  using (public._gestore(titolare) or (public._stessa_azienda(rivenditore) and public._doc_per_profilo(public._mio_profilo(), kind, path, consuntivo)));

-- i file delle cartelle: stesse regole
create or replace function public._doc_cliente_ok(file_nome text) returns boolean
language sql stable security definer set search_path = '' as $$
  select position('..' in file_nome) = 0 and exists (
    select 1 from public.membri io join public.membri lui on lui.titolare = io.titolare
     where io.user_id = auth.uid() and io.stato = 'attivo' and public._vede_membro(io, lui)
       and starts_with(file_nome, io.titolare::text || '/rivenditori/' || lui.user_id::text || '/')
       and public._doc_per_profilo(io.profilo, case when position('/preventivi/' in file_nome) > 0 then 'preventivi' end, file_nome, null))
$$;
revoke all on function public._doc_cliente_ok(text) from public, anon;
grant execute on function public._doc_cliente_ok(text) to authenticated;

-- i PDF firmati (nella cartella di chi ha firmato): li vede chi vede quel documento
create or replace function public._firma_riv_ok(file_nome text) returns boolean
language sql stable security definer set search_path = '' as $$
  select position('..' in file_nome) = 0 and exists (
    select 1 from public.documenti_cliente d
     where d.firma_path = file_nome and public._stessa_azienda(d.rivenditore)
       and public._doc_per_profilo(public._mio_profilo(), d.kind, d.path, d.consuntivo))
$$;
revoke all on function public._firma_riv_ok(text) from public, anon;
grant execute on function public._firma_riv_ok(text) to authenticated;
drop policy if exists "file: documenti firmati per l'azienda" on storage.objects;
create policy "file: documenti firmati per l'azienda" on storage.objects for select to authenticated
  using (bucket_id = 'file' and public._firma_riv_ok(name));

-- i lavori: l'amministrazione non li vede; il titolare li vede di tutte le sedi
create or replace function public._lavoro_del_rivenditore(m public.membri, d jsonb, rid text) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(m.profilo, 'titolare') <> 'amministrazione' and (
    ((m.cliente_id is not null and m.cliente_id <> '' and d->>'clienteId' = m.cliente_id)
      or (length(public._nome_base(coalesce(nullif(m.cliente_nome, ''), nullif(m.azienda, ''), m.nome))) >= 3
          and public._nome_base(d->>'cliente') = public._nome_base(coalesce(nullif(m.cliente_nome, ''), nullif(m.azienda, ''), m.nome))))
    and (public._tutte_sedi(m) or lower(btrim(coalesce(d->>'sede', ''))) = lower(btrim(m.sede)))
    or exists (select 1 from public.prenotazioni p where p.rivenditore = m.user_id and p.lavoro_id = rid))
$$;
revoke all on function public._lavoro_del_rivenditore(public.membri, jsonb, text) from public, anon, authenticated;

-- a chi mandare l'avviso di un documento da firmare (lo usa lo script dei promemoria)
create or replace function public.destinatari_documento(documento text) returns setof uuid
language sql stable security definer set search_path = '' as $$
  with d as (select * from public.documenti_cliente where id = documento),
       cart as (select m.* from public.membri m, d where m.user_id = d.rivenditore)
  select lui.user_id from public.membri lui, cart, d
   where lui.stato = 'attivo' and public._vede_membro(lui, cart)
     and case when d.kind = 'preventivi' then coalesce(lui.profilo, 'titolare') = 'titolare' else coalesce(lui.profilo, 'titolare') <> 'logistica' end
$$;
revoke all on function public.destinatari_documento(text) from public, anon, authenticated;
grant execute on function public.destinatari_documento(text) to service_role;

-- chi può rispondere: preventivi solo il titolare, consuntivi titolare e amministrazione, date non l'amministrazione
create or replace function public.rispondi_preventivo(documento text, scelta text, messaggio text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membri; d public.documenti_cliente; p public.records; chi text; msg text := left(btrim(coalesce(messaggio, '')), 1000); gia text;
begin
  select * into m from public.membri where user_id = auth.uid() and stato = 'attivo' and ruolo = 'rivenditore';
  if m.user_id is null then raise exception 'Accesso non consentito'; end if;
  if coalesce(m.profilo, 'titolare') <> 'titolare' then raise exception 'Il preventivo lo accetta e lo firma il titolare dell''azienda'; end if;
  if scelta is null or scelta not in ('accettato', 'rifiutato') then raise exception 'Risposta non valida'; end if;
  select * into d from public.documenti_cliente where id = documento and kind = 'preventivi' and titolare = m.titolare;
  if d.id is null or not (d.rivenditore = m.user_id or public._stessa_azienda(d.rivenditore)) then raise exception 'Preventivo non trovato'; end if;
  select * into p from public.records where user_id = d.titolare and kind = 'preventivi' and id = d.lavoro_id and not deleted for update;
  if p.id is null then raise exception 'Questo preventivo non c''è più: chiedi all''installatore'; end if;

  -- già deciso (da lui o da te): non cambio niente, aggiorno solo quello che vede il rivenditore
  gia := p.data->>'stato';
  if gia in ('accettato', 'rifiutato') then
    update public.documenti_cliente set esito = gia, esito_quando = coalesce(esito_quando, now())
     where titolare = d.titolare and kind = 'preventivi' and lavoro_id = p.id and esito is distinct from gia;
    return 'gia:' || gia;
  end if;

  chi := public._nome_riv(m);
  update public.records set
    data = data || jsonb_build_object('stato', scelta, 'esitoRiv', jsonb_build_object('esito', scelta, 'chi', chi, 'nota', msg,
      'quando', to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI'))),
    updated_at = now()
  where user_id = p.user_id and kind = p.kind and id = p.id;
  update public.documenti_cliente set esito = scelta, esito_quando = now(), esito_nota = nullif(msg, '')
   where titolare = d.titolare and kind = 'preventivi' and lavoro_id = p.id;

  insert into public.avvisi_titolare (titolare, titolo, testo)
  values (d.titolare, case when scelta = 'accettato' then 'Preventivo accettato' else 'Preventivo non accettato' end,
    chi || ' · Preventivo ' || coalesce(p.data->>'numero', '') ||
    coalesce(' · ' || nullif(btrim(coalesce(p.data->>'riferimento', '')), ''), ' · ' || nullif(p.data->'cliente'->>'nome', ''), '') ||
    case when msg <> '' then E'\n' || msg else '' end);
  return scelta;
end $$;
grant execute on function public.rispondi_preventivo(text, text, text) to authenticated;

create or replace function public.rispondi_consuntivo(documento text, scelta text, messaggio text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membri; d public.documenti_cliente; chi text; msg text := left(btrim(coalesce(messaggio, '')), 1000);
        t text; k text; rid text; trovati int := 0; fatturati int := 0; primo public.records; r public.records; quando text;
begin
  select * into m from public.membri where user_id = auth.uid() and stato = 'attivo' and ruolo = 'rivenditore';
  if m.user_id is null then raise exception 'Accesso non consentito'; end if;
  if coalesce(m.profilo, 'titolare') = 'logistica' then raise exception 'Il consuntivo lo accettano il titolare o l''amministrazione'; end if;
  if scelta is null or scelta not in ('accettato', 'variazione') then raise exception 'Risposta non valida'; end if;
  if scelta = 'variazione' and msg = '' then raise exception 'Scrivi la variazione di prezzo che chiedi'; end if;
  select * into d from public.documenti_cliente where id = documento and titolare = m.titolare and coalesce(consuntivo, '') <> '';
  if d.id is null or not (d.rivenditore = m.user_id or public._stessa_azienda(d.rivenditore)) then raise exception 'Consuntivo non trovato'; end if;

  -- i lavori del consuntivo
  foreach t in array string_to_array(d.consuntivo, '|') loop
    k := case left(t, 2) when 'l:' then 'lavori' when 'i:' then 'interventi' end; rid := substr(t, 3);
    if k is null or rid = '' then continue; end if;
    select * into r from public.records where user_id = d.titolare and kind = k and id = rid and not deleted for update;
    if r.id is null then continue; end if;
    trovati := trovati + 1; if primo.id is null then primo := r; end if;
    if r.data->>'amm' in ('fatt', 'pag') then fatturati := fatturati + 1; end if;
  end loop;
  if trovati = 0 then raise exception 'Questo consuntivo non c''è più: chiedi all''installatore'; end if;

  -- già fatturato: non cambio niente
  if fatturati > 0 then
    update public.documenti_cliente set esito = 'accettato', esito_quando = coalesce(esito_quando, now())
     where titolare = d.titolare and consuntivo = d.consuntivo and esito is distinct from 'accettato';
    return 'gia:fatturato';
  end if;

  chi := public._nome_riv(m);
  quando := to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI');
  foreach t in array string_to_array(d.consuntivo, '|') loop
    k := case left(t, 2) when 'l:' then 'lavori' when 'i:' then 'interventi' end; rid := substr(t, 3);
    if k is null or rid = '' then continue; end if;
    update public.records set
      data = data || jsonb_build_object(
        'amm', case when scelta = 'accettato' then
                      case when coalesce(data->>'amm', 'da_cons') in ('da_cons', 'inv', 'acc') then 'cons' else data->>'amm' end
                    else case when coalesce(data->>'amm', 'da_cons') in ('da_cons', 'inv', 'cons') then 'acc' else data->>'amm' end end,
        'esitoCons', jsonb_build_object('esito', scelta, 'chi', chi, 'nota', msg, 'quando', quando)),
      updated_at = now()
    where user_id = d.titolare and kind = k and id = rid and not deleted;
  end loop;
  update public.documenti_cliente set esito = scelta, esito_quando = now(), esito_nota = nullif(msg, '')
   where titolare = d.titolare and consuntivo = d.consuntivo;

  insert into public.avvisi_titolare (titolare, titolo, testo)
  values (d.titolare, case when scelta = 'accettato' then 'Consuntivo accettato' else 'Variazione di prezzo sul consuntivo' end,
    chi || ' · ' || coalesce(nullif(btrim(coalesce(primo.data->>'riferimento', '')), ''), nullif(btrim(coalesce(primo.data->>'cliente', '')), ''), 'consuntivo') ||
    case when trovati > 1 then ' (' || trovati || ' lavori)' else '' end ||
    case when msg <> '' then E'\n' || msg else '' end);
  return scelta;
end $$;
grant execute on function public.rispondi_consuntivo(text, text, text) to authenticated;

create or replace function public.prenota(da date, a date, tipo text, cliente text, indirizzo text, telefono text, scheda jsonb)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  m public.membri; imp jsonb; lav jsonb; pre int; mesi int; libero int; nuovo uuid;
  oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  select * into m from public.membri where user_id = auth.uid() and stato = 'attivo' and ruolo = 'rivenditore';
  if m.user_id is null then raise exception 'Accesso non consentito'; end if;
  if coalesce(m.profilo, 'titolare') = 'amministrazione' then raise exception 'Le date le chiede chi gestisce i cantieri'; end if;
  imp := public._impostazioni(m.titolare);
  lav := coalesce(imp->'giornata'->'giorni', '[1,2,3,4,5]'::jsonb);
  pre := coalesce((imp->'accessi'->>'preavviso')::int, 2);
  mesi := coalesce((imp->'accessi'->>'mesi')::int, 4);
  if da is null or a is null or a < da then raise exception 'Date non valide'; end if;
  if a - da > 14 then raise exception 'Al massimo 15 giorni per prenotazione'; end if;
  if da < oggi + pre then raise exception 'Serve un preavviso di almeno % giorni', pre; end if;
  if a > (oggi + make_interval(months => mesi))::date then raise exception 'Si può prenotare al massimo % mesi avanti', mesi; end if;
  perform pg_advisory_xact_lock(hashtext('prenota:' || m.titolare::text));
  if exists (select 1 from public._occupati(m.titolare, da, a) o where lav @> to_jsonb(extract(dow from o.giorno)::int)) then
    raise exception 'Una o più giornate sono appena state occupate: aggiorna il calendario';
  end if;
  select count(*) into libero from generate_series(da, a, interval '1 day') g where lav @> to_jsonb(extract(dow from g)::int);
  if libero = 0 then raise exception 'Nelle date scelte non ci sono giornate lavorative'; end if;
  insert into public.prenotazioni (titolare, rivenditore, data, data_fine, tipo, cliente, indirizzo, telefono, scheda)
  values (m.titolare, m.user_id, da, a, case when tipo in ('intervento', 'sopralluogo') then tipo else 'posa' end,
          left(trim(cliente), 120), left(trim(indirizzo), 200), left(trim(telefono), 40),
          case when jsonb_typeof(scheda) = 'object' and length(scheda::text) < 20000 then scheda else '{}'::jsonb end)
  returning id into nuovo;
  return nuovo;
end $$;

create or replace function public.mio_accesso() returns jsonb
language plpgsql stable security definer set search_path = '' as $function$
declare
  me uuid := auth.uid();
  m public.membri;
  tit uuid; imp jsonb; az jsonb;
begin
  if me is null then return jsonb_build_object('ruolo', 'nessuno'); end if;
  select * into m from public.membri where user_id = me;
  if m.user_id is null then
    if exists (select 1 from public.records where user_id = me and kind = 'cfg') then
      return jsonb_build_object('ruolo', 'proprietario', 'titolare', me);
    end if;
    return jsonb_build_object('ruolo', 'nessuno');
  end if;
  if m.stato <> 'attivo' then return jsonb_build_object('ruolo', 'sospeso'); end if;
  tit := m.titolare;
  imp := public._impostazioni(tit);
  select data into az from public.records where user_id = tit and kind = 'cfg' and id = 'azienda' and not deleted;
  return jsonb_build_object(
    'ruolo', m.ruolo, 'titolare', tit, 'nome', m.nome, 'azienda', m.azienda, 'sede', nullif(btrim(coalesce(m.sede, '')), ''), 'profilo', coalesce(m.profilo, 'titolare'),
    'cambio_password', m.cambio_password,
    'installatore', coalesce(az->>'ragioneSociale', 'CASSERO INSTALLAZIONI'),
    'telefonoInstallatore', coalesce(az->>'telefono', ''),
    'giorni', coalesce(imp->'giornata'->'giorni', '[1,2,3,4,5]'::jsonb),
    'giornata', coalesce(imp->'giornata', '{}'::jsonb),
    'preavviso', coalesce((imp->'accessi'->>'preavviso')::int, 2),
    'mesi', coalesce((imp->'accessi'->>'mesi')::int, 4)
  );
end $function$;
