-- Diario di Posa · LINK DI FIRMA: DATI PER LA FATTURA
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Serve link_firma.sql già lanciato. Non cambia né cancella i dati che ci sono.
-- Quando crei il link puoi chiedere al cliente anche i dati per la fattura: li scrive prima di firmare
-- e la tua app li mette nella rubrica. Chi apre il link non vede mai i dati già salvati.

alter table public.link_firma add column if not exists chiedi_fattura boolean not null default false;
alter table public.link_firma add column if not exists dati_fattura jsonb;

drop function if exists public.crea_link_firma(text, text, text, text, text, text, text, text);
create or replace function public.crea_link_firma(tipo text, rif_kind text, rif_id text, titolo text, cliente text, pdf_path text, pdf_url text, pdf_hash text, chiedi_fattura boolean default false)
returns text language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'Accesso non consentito'; end if;
  if exists (select 1 from public.membri where user_id = auth.uid() and stato = 'attivo') then raise exception 'Solo il titolare può creare i link di firma'; end if;
  if tipo not in ('preventivo', 'rapporto', 'consuntivo', 'modulo') or coalesce(rif_id, '') = '' or coalesce(pdf_url, '') = '' or length(coalesce(pdf_hash, '')) <> 64
     or split_part(pdf_path, '/', 1) <> auth.uid()::text then raise exception 'Dati non validi'; end if;
  update public.link_firma l set annullato = true
   where l.titolare = auth.uid() and l.rif_kind = crea_link_firma.rif_kind and l.rif_id = crea_link_firma.rif_id and l.tipo = crea_link_firma.tipo
     and l.firmato is null and not l.annullato;
  t := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
  insert into public.link_firma (titolare, token_hash, tipo, rif_kind, rif_id, titolo, cliente, pdf_path, pdf_url, pdf_hash, chiedi_fattura)
  values (auth.uid(), encode(extensions.digest(t, 'sha256'), 'hex'), tipo, rif_kind, rif_id, left(coalesce(titolo, ''), 200), left(coalesce(cliente, ''), 200), pdf_path, pdf_url, pdf_hash, coalesce(chiedi_fattura, false));
  return t;
end $$;
revoke all on function public.crea_link_firma(text, text, text, text, text, text, text, text, boolean) from public, anon;
grant execute on function public.crea_link_firma(text, text, text, text, text, text, text, text, boolean) to authenticated;

create or replace function public.apri_link_firma(codice text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare l public.link_firma; az text;
begin
  if length(coalesce(codice, '')) < 20 then raise exception 'Link non valido'; end if;
  select * into l from public.link_firma where token_hash = encode(extensions.digest(codice, 'sha256'), 'hex');
  if l.id is null then raise exception 'Link non valido'; end if;
  if l.annullato then raise exception 'Questo link è stato annullato: chiedi un link nuovo'; end if;
  if l.firmato is null and l.scade < now() then raise exception 'Questo link è scaduto: chiedi un link nuovo'; end if;
  select coalesce(nullif(data->>'ragioneSociale', ''), 'Cassero Installazioni') into az from public.records where user_id = l.titolare and kind = 'cfg' and id = 'azienda' and not deleted;
  return jsonb_build_object('tipo', l.tipo, 'titolo', l.titolo, 'cliente', l.cliente, 'azienda', coalesce(az, 'Cassero Installazioni'),
    'pdf_url', case when l.firmato is null or l.firmato > now() - interval '15 days' then l.pdf_url end, 'pdf_hash', l.pdf_hash, 'scade', l.scade,
    'chiedi_fattura', l.chiedi_fattura,
    'firmato', l.firmato, 'firma_nome', l.firma_nome, 'firma_jpeg', case when l.firmato is not null then l.firma_jpeg end,
    -- dopo la firma, chi ha firmato rivede i dati che ha scritto lui (per la sua copia)
    'dati_fattura', case when l.firmato is not null then l.dati_fattura end);
end $$;
revoke all on function public.apri_link_firma(text) from public;
grant execute on function public.apri_link_firma(text) to anon, authenticated;

drop function if exists public.firma_link(text, text, text, text);
create or replace function public.firma_link(codice text, nome text, firma_jpeg text, dispositivo text, dati_fattura jsonb default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.link_firma; n text := left(btrim(coalesce(nome, '')), 120); ip text; df jsonb := null;
begin
  if length(coalesce(codice, '')) < 20 then raise exception 'Link non valido'; end if;
  select * into l from public.link_firma where token_hash = encode(extensions.digest(codice, 'sha256'), 'hex') for update;
  if l.id is null then raise exception 'Link non valido'; end if;
  if l.annullato then raise exception 'Questo link è stato annullato: chiedi un link nuovo'; end if;
  if l.firmato is not null then raise exception 'Questo documento è già stato firmato'; end if;
  if l.scade < now() then raise exception 'Questo link è scaduto: chiedi un link nuovo'; end if;
  if length(n) < 3 then raise exception 'Scrivi nome e cognome'; end if;
  if coalesce(firma_jpeg, '') !~ '^data:image/jpeg;base64,' or length(firma_jpeg) > 400000 then raise exception 'Fai la firma nel riquadro'; end if;
  if l.chiedi_fattura then
    if dati_fattura is null or jsonb_typeof(dati_fattura) <> 'object' then raise exception 'Compila i dati per la fattura'; end if;
    df := jsonb_build_object(
      'intestatario', left(btrim(coalesce(dati_fattura->>'intestatario', '')), 150),
      'codice', upper(left(regexp_replace(coalesce(dati_fattura->>'codice', ''), '\s', '', 'g'), 20)),
      'indirizzo', left(btrim(coalesce(dati_fattura->>'indirizzo', '')), 200),
      'cap', left(btrim(coalesce(dati_fattura->>'cap', '')), 10),
      'citta', left(btrim(coalesce(dati_fattura->>'citta', '')), 80),
      'provincia', upper(left(btrim(coalesce(dati_fattura->>'provincia', '')), 4)),
      'email', left(btrim(coalesce(dati_fattura->>'email', '')), 150),
      'sdi', left(btrim(coalesce(dati_fattura->>'sdi', '')), 150));
    if length(df->>'intestatario') < 3 or length(df->>'codice') < 11 or length(df->>'indirizzo') < 3 or length(df->>'citta') < 2 then
      raise exception 'Compila i dati per la fattura: intestatario, codice fiscale o partita IVA, indirizzo e città';
    end if;
  end if;
  begin ip := split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1); exception when others then ip := ''; end;
  update public.link_firma set firmato = now(), firma_nome = n, firma_jpeg = firma_link.firma_jpeg, firma_disp = left(coalesce(dispositivo, ''), 300), firma_ip = left(btrim(ip), 60), dati_fattura = df
   where id = l.id returning * into l;
  insert into public.avvisi_titolare (titolare, titolo, testo)
  values (l.titolare, case l.tipo when 'preventivo' then 'Preventivo firmato dal cliente' when 'rapporto' then 'Rapporto firmato dal cliente'
                               when 'consuntivo' then 'Consuntivo firmato dal cliente' else 'Modulo firmato dal cliente' end,
          n || ' · ' || l.titolo || case when df is not null then E'\nCon i dati per la fattura' else '' end);
  return jsonb_build_object('firmato', l.firmato, 'firma_nome', l.firma_nome);
end $$;
revoke all on function public.firma_link(text, text, text, text, jsonb) from public;
grant execute on function public.firma_link(text, text, text, text, jsonb) to anon, authenticated;
