-- Diario di Posa · IL RIVENDITORE GESTISCE LE GIORNATE: cambia le date, stacca un giorno per un altro cantiere, toglie un giorno.
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Serve sedi_rivenditori.sql già lanciato. Non cancella dati: ogni cambiamento ti arriva come avviso.
--
-- 1. cambia_date_rivenditore: sposta una richiesta di data (non ancora confermata) o una posa/intervento su giorni liberi.
-- 2. dividi_giorno_rivenditore: in una posa di più giorni, un giorno diventa un altro cantiere (nuova posa per quel giorno).
-- 3. togli_giorno_rivenditore: in una posa di più giorni, un giorno non serve più e torna libero.
-- Valgono le stesse regole delle prenotazioni: preavviso minimo, giorni lavorativi, giorni non occupati da altri.

-- giorni occupati, senza contare un lavoro e la sua prenotazione (quelli che si stanno spostando)
create or replace function public._occupati_tranne(tit uuid, da date, a date, lav text, pren uuid) returns table (giorno date)
language sql stable security definer set search_path = '' as $$
  with r as (
    select kind, id, data from public.records
     where user_id = tit and not deleted and kind in ('lavori', 'interventi', 'eventi') and id is distinct from lav
  ), iv as (
    select public._data(data->>'data') as i, greatest(public._data(data->>'data'), public._data(data->>'dataFine')) as f from r where kind in ('lavori', 'eventi')
    union all
    select public._data(data->>'dataProg'), public._data(data->>'dataProg') from r where kind = 'interventi' and coalesce(data->>'stato', '') <> 'annullato'
    union all
    select p.data, p.data_fine from public.prenotazioni p
     where p.titolare = tit and p.id is distinct from pren and p.lavoro_id is distinct from lav
       and (p.stato = 'richiesta' or (p.stato = 'confermata' and (p.lavoro_id is null or exists (
             select 1 from public.records x where x.user_id = tit and x.id = p.lavoro_id and x.kind in ('lavori', 'interventi') and not x.deleted))))
  )
  select distinct g::date from iv, generate_series(greatest(iv.i, da), least(iv.f, a, iv.i + 366), interval '1 day') g
   where iv.i is not null and iv.f is not null and iv.f >= da and iv.i <= a
$$;
revoke all on function public._occupati_tranne(uuid, date, date, text, uuid) from public, anon, authenticated;

-- controlli comuni sulle nuove date (preavviso, durata, giorni lavorativi, liberi)
create or replace function public._date_ok(m public.membri, da date, a date, lav text, pren uuid) returns void
language plpgsql stable security definer set search_path = '' as $$
declare imp jsonb := public._impostazioni(m.titolare); g jsonb; pre int; mesi int; oggi date := (now() at time zone 'Europe/Rome')::date; n int;
begin
  g := coalesce(imp->'giornata'->'giorni', '[1,2,3,4,5]'::jsonb);
  pre := coalesce((imp->'accessi'->>'preavviso')::int, 2); mesi := coalesce((imp->'accessi'->>'mesi')::int, 4);
  if da is null or a is null or a < da then raise exception 'Date non valide'; end if;
  if a - da > 14 then raise exception 'Al massimo 15 giorni'; end if;
  if da < oggi + pre then raise exception 'Serve un preavviso di almeno % giorni', pre; end if;
  if a > (oggi + make_interval(months => mesi))::date then raise exception 'Si può prenotare al massimo % mesi avanti', mesi; end if;
  if exists (select 1 from public._occupati_tranne(m.titolare, da, a, lav, pren) o where g @> to_jsonb(extract(dow from o.giorno)::int)) then
    raise exception 'Una o più giornate scelte sono già occupate';
  end if;
  select count(*) into n from generate_series(da, a, interval '1 day') x where g @> to_jsonb(extract(dow from x)::int);
  if n = 0 then raise exception 'Nelle date scelte non ci sono giornate lavorative'; end if;
end $$;
revoke all on function public._date_ok(public.membri, date, date, text, uuid) from public, anon, authenticated;

-- tiene solo gli orari dei giorni che restano nel lavoro
create or replace function public._orari_tra(o jsonb, da date, a date) returns jsonb
language sql immutable set search_path = '' as $$
  select coalesce(jsonb_object_agg(k, v), '{}'::jsonb) from jsonb_each(case when jsonb_typeof(o) = 'object' then o else '{}'::jsonb end) e(k, v)
   where k ~ '^\d{4}-\d{2}-\d{2}$' and k::date between da and a
$$;

create or replace function public._riv_lavoro(m public.membri, tipo text, lavoro text) returns public.records
language plpgsql security definer set search_path = '' as $$
declare r public.records;
begin
  select * into r from public.records where user_id = m.titolare and kind = tipo and id = lavoro and not deleted for update;
  if r.id is null or not public._lavoro_del_rivenditore(m, r.data, r.id) then raise exception 'Lavoro non trovato'; end if;
  if coalesce(r.data->>'stato', '') in ('annullato', 'completato') or (r.data->>'fatto')::boolean then raise exception 'Questo lavoro non si può più cambiare'; end if;
  return r;
end $$;
revoke all on function public._riv_lavoro(public.membri, text, text) from public, anon, authenticated;

create or replace function public._riv_me() returns public.membri
language plpgsql stable security definer set search_path = '' as $$
declare m public.membri;
begin
  select * into m from public.membri where user_id = auth.uid() and stato = 'attivo' and ruolo = 'rivenditore';
  if m.user_id is null then raise exception 'Accesso non consentito'; end if;
  return m;
end $$;
revoke all on function public._riv_me() from public, anon, authenticated;

-- 1. cambia le date: tipo = 'prenotazione' (id della richiesta), 'lavori' o 'interventi'
create or replace function public.cambia_date_rivenditore(tipo text, id text, da date, a date) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membri := public._riv_me(); p public.prenotazioni; r public.records; chi text := public._nome_riv(m); prima text; oggi date := (now() at time zone 'Europe/Rome')::date;
begin
  perform pg_advisory_xact_lock(hashtext('prenota:' || m.titolare::text));
  if tipo = 'prenotazione' then
    select * into p from public.prenotazioni where prenotazioni.id::text = cambia_date_rivenditore.id and titolare = m.titolare and stato = 'richiesta' for update;
    if p.id is null or not (p.rivenditore = m.user_id or public._stessa_azienda(p.rivenditore)) then raise exception 'Richiesta non trovata (o già confermata)'; end if;
    perform public._date_ok(m, da, a, null, p.id);
    prima := to_char(p.data, 'DD/MM') || case when p.data_fine > p.data then '–' || to_char(p.data_fine, 'DD/MM') else '' end;
    update public.prenotazioni set data = da, data_fine = a, aggiornato = now() where prenotazioni.id = p.id;
    insert into public.avvisi_titolare (titolare, titolo, testo) values (m.titolare, 'Richiesta di data spostata',
      chi || ' · dal ' || prima || ' al ' || to_char(da, 'DD/MM') || case when a > da then '–' || to_char(a, 'DD/MM') else '' end);
    return 'ok';
  end if;
  if tipo not in ('lavori', 'interventi') then raise exception 'Richiesta non valida'; end if;
  r := public._riv_lavoro(m, tipo, id);
  if tipo = 'interventi' and a <> da then raise exception 'Un intervento è di un giorno solo'; end if;
  if public._data(case when tipo = 'interventi' then r.data->>'dataProg' else r.data->>'data' end) < oggi then raise exception 'Questo lavoro è già iniziato: chiama l''installatore'; end if;
  perform public._date_ok(m, da, a, r.id, null);
  prima := coalesce(to_char(public._data(case when tipo = 'interventi' then r.data->>'dataProg' else r.data->>'data' end), 'DD/MM'), '?')
        || coalesce('–' || to_char(public._data(nullif(r.data->>'dataFine', '')), 'DD/MM'), '');
  if tipo = 'lavori' then
    update public.records set data = data || jsonb_build_object('data', to_char(da, 'YYYY-MM-DD'), 'dataFine', case when a > da then to_char(a, 'YYYY-MM-DD') else '' end,
        'orariGiorni', public._orari_tra(data->'orariGiorni', da, a), 'modRiv', jsonb_build_object('chi', chi, 'quando', now(), 'cosa', 'date')), updated_at = now()
     where user_id = r.user_id and kind = r.kind and records.id = r.id;
  else
    update public.records set data = data || jsonb_build_object('dataProg', to_char(da, 'YYYY-MM-DD'), 'modRiv', jsonb_build_object('chi', chi, 'quando', now(), 'cosa', 'date')), updated_at = now()
     where user_id = r.user_id and kind = r.kind and records.id = r.id;
  end if;
  update public.prenotazioni set data = da, data_fine = a, aggiornato = now() where titolare = m.titolare and lavoro_id = r.id;
  insert into public.avvisi_titolare (titolare, titolo, testo) values (m.titolare, 'Date cambiate dal rivenditore',
    chi || coalesce(' · ' || nullif(btrim(coalesce(r.data->>'riferimento', '')), ''), '') || ' · dal ' || prima || ' al ' || to_char(da, 'DD/MM') || case when a > da then '–' || to_char(a, 'DD/MM') else '' end);
  return 'ok';
end $$;
revoke all on function public.cambia_date_rivenditore(text, text, date, date) from public, anon;
grant execute on function public.cambia_date_rivenditore(text, text, date, date) to authenticated;

-- toglie un giorno da una posa di più giorni; se è in mezzo, i giorni dopo diventano la continuazione della stessa posa
create or replace function public._togli_giorno(r public.records, giorno date, chi text) returns void
language plpgsql security definer set search_path = '' as $$
declare i date := public._data(r.data->>'data'); f date := greatest(i, public._data(nullif(r.data->>'dataFine', ''))); ni date; nf date;
begin
  if giorno = i then ni := i + 1; nf := f;
  elsif giorno = f then ni := i; nf := f - 1;
  else
    ni := i; nf := giorno - 1;
    insert into public.records (user_id, kind, id, data, deleted, updated_at) values (r.user_id, 'lavori', gen_random_uuid()::text,
      jsonb_strip_nulls(jsonb_build_object('data', to_char(giorno + 1, 'YYYY-MM-DD'), 'dataFine', case when f > giorno + 1 then to_char(f, 'YYYY-MM-DD') else '' end,
        'cliente', r.data->'cliente', 'clienteId', r.data->'clienteId', 'sede', r.data->'sede', 'riferimento', r.data->'riferimento', 'indirizzo', r.data->'indirizzo',
        'telefono', r.data->'telefono', 'oraInizio', r.data->'oraInizio', 'oraFine', r.data->'oraFine', 'tuttoGiorno', r.data->'tuttoGiorno', 'forse', r.data->'forse',
        'soloFeriali', coalesce(r.data->'soloFeriali', 'true'::jsonb), 'calcolo', coalesce(r.data->'calcolo', '"pezzo"'::jsonb), 'righe', '[]'::jsonb,
        'orariGiorni', public._orari_tra(r.data->'orariGiorni', giorno + 1, f), 'parteDi', to_jsonb(r.id),
        'note', to_jsonb('Continua la posa iniziata il ' || to_char(i, 'DD/MM') || ' (giorno ' || to_char(giorno, 'DD/MM') || ' tolto da ' || chi || ')'))), false, now());
  end if;
  update public.records set data = data || jsonb_build_object('data', to_char(ni, 'YYYY-MM-DD'), 'dataFine', case when nf > ni then to_char(nf, 'YYYY-MM-DD') else '' end,
      'orariGiorni', public._orari_tra(data->'orariGiorni', ni, nf), 'modRiv', jsonb_build_object('chi', chi, 'quando', now(), 'cosa', 'giorni')), updated_at = now()
   where user_id = r.user_id and kind = r.kind and id = r.id;
  update public.prenotazioni set data = ni, data_fine = nf, aggiornato = now() where titolare = r.user_id and lavoro_id = r.id;
end $$;
revoke all on function public._togli_giorno(public.records, date, text) from public, anon, authenticated;

create or replace function public._giorno_ok(r public.records, giorno date) returns void
language plpgsql stable set search_path = '' as $$
declare i date := public._data(r.data->>'data'); f date := greatest(i, public._data(nullif(r.data->>'dataFine', '')));
begin
  if f is null or f <= i then raise exception 'Questa posa è di un giorno solo: per spostarla usa «Cambia le date»'; end if;
  if giorno is null or giorno < i or giorno > f then raise exception 'Il giorno non è di questa posa'; end if;
  if giorno <= (now() at time zone 'Europe/Rome')::date then raise exception 'Questo giorno è già passato o è oggi: chiama l''installatore'; end if;
end $$;

-- 2. un giorno diventa un altro cantiere
create or replace function public.dividi_giorno_rivenditore(lavoro text, giorno date, riferimento text, indirizzo text, telefono text, nota text) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membri := public._riv_me(); r public.records; chi text := public._nome_riv(m); nuovo text := gen_random_uuid()::text; o jsonb;
begin
  if btrim(coalesce(riferimento, '')) = '' then raise exception 'Scrivi il cliente (riferimento) del nuovo cantiere'; end if;
  r := public._riv_lavoro(m, 'lavori', lavoro);
  perform public._giorno_ok(r, giorno);
  o := r.data->'orariGiorni'->to_char(giorno, 'YYYY-MM-DD');
  insert into public.records (user_id, kind, id, data, deleted, updated_at) values (r.user_id, 'lavori', nuovo,
    jsonb_strip_nulls(jsonb_build_object('data', to_char(giorno, 'YYYY-MM-DD'), 'dataFine', '',
      'cliente', r.data->'cliente', 'clienteId', r.data->'clienteId', 'sede', r.data->'sede',
      'riferimento', to_jsonb(left(btrim(riferimento), 120)), 'indirizzo', to_jsonb(left(coalesce(nullif(btrim(indirizzo), ''), r.data->>'indirizzo', ''), 200)),
      'telefono', to_jsonb(left(btrim(coalesce(telefono, '')), 40)), 'noteRiv', to_jsonb(left(btrim(coalesce(nota, '')), 2000)),
      'oraInizio', coalesce(o->'inizio', r.data->'oraInizio'), 'oraFine', coalesce(o->'fine', r.data->'oraFine'), 'tuttoGiorno', r.data->'tuttoGiorno', 'forse', r.data->'forse',
      'soloFeriali', true, 'calcolo', 'pezzo', 'righe', '[]'::jsonb, 'divisoDa', to_jsonb(r.id),
      'modRiv', jsonb_build_object('chi', chi, 'quando', now(), 'cosa', 'nuovo cantiere'))), false, now());
  perform public._togli_giorno(r, giorno, chi);
  insert into public.avvisi_titolare (titolare, titolo, testo) values (m.titolare, 'Un giorno diventa un altro cantiere',
    chi || ' · ' || to_char(giorno, 'DD/MM') || ': ' || btrim(riferimento) || coalesce(' (tolto da ' || nullif(btrim(coalesce(r.data->>'riferimento', '')), '') || ')', ''));
  return nuovo;
end $$;
revoke all on function public.dividi_giorno_rivenditore(text, date, text, text, text, text) from public, anon;
grant execute on function public.dividi_giorno_rivenditore(text, date, text, text, text, text) to authenticated;

-- 3. un giorno non serve più
create or replace function public.togli_giorno_rivenditore(lavoro text, giorno date) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membri := public._riv_me(); r public.records; chi text := public._nome_riv(m);
begin
  r := public._riv_lavoro(m, 'lavori', lavoro);
  perform public._giorno_ok(r, giorno);
  perform public._togli_giorno(r, giorno, chi);
  insert into public.avvisi_titolare (titolare, titolo, testo) values (m.titolare, 'Giorno tolto dal rivenditore',
    chi || ' · ' || to_char(giorno, 'DD/MM') || coalesce(' · ' || nullif(btrim(coalesce(r.data->>'riferimento', '')), ''), '') || E'\nIl giorno torna libero.');
  return 'ok';
end $$;
revoke all on function public.togli_giorno_rivenditore(text, date) from public, anon;
grant execute on function public.togli_giorno_rivenditore(text, date) to authenticated;
