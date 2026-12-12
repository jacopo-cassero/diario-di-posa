-- Diario di Posa · LINK DI FIRMA PER IL CLIENTE FINALE
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Non cambia né cancella i dati che ci sono: aggiunge una tabella per i link e tre funzioni.
-- · Tu crei il link per un preventivo, rapporto, consuntivo o modulo; il cliente lo apre senza accesso e firma.
-- · Ogni link vale per un solo documento, si firma una volta sola e scade dopo 15 giorni.
-- · Il codice del link non viene salvato: nel database resta solo la sua impronta (chi legge la tabella non può ricostruirlo).

create table if not exists public.link_firma (
  id uuid primary key default gen_random_uuid(),
  titolare uuid not null default auth.uid(),
  token_hash text not null unique,
  tipo text not null check (tipo in ('preventivo', 'rapporto', 'consuntivo', 'modulo')),
  rif_kind text not null,
  rif_id text not null,
  titolo text not null default '',
  cliente text not null default '',
  pdf_path text not null,
  pdf_url text not null,
  pdf_hash text not null,
  creato timestamptz not null default now(),
  scade timestamptz not null default now() + interval '15 days',
  annullato boolean not null default false,
  firmato timestamptz,
  firma_nome text,
  firma_jpeg text,
  firma_disp text,
  firma_ip text,
  ritirato boolean not null default false,
  firmato_path text
);
create index if not exists link_firma_rif on public.link_firma (titolare, rif_kind, rif_id);
alter table public.link_firma enable row level security;
drop policy if exists link_firma_tit on public.link_firma;
create policy link_firma_tit on public.link_firma for all to authenticated using (titolare = auth.uid()) with check (titolare = auth.uid());
revoke all on public.link_firma from anon;
grant select, update, delete on public.link_firma to authenticated;

-- Crea il link (solo il titolare). Restituisce il codice da mettere nel link: si vede solo adesso.
create or replace function public.crea_link_firma(tipo text, rif_kind text, rif_id text, titolo text, cliente text, pdf_path text, pdf_url text, pdf_hash text)
returns text language plpgsql security definer set search_path = '' as $$
declare t text;
begin
  if auth.uid() is null then raise exception 'Accesso non consentito'; end if;
  if exists (select 1 from public.membri where user_id = auth.uid() and stato = 'attivo') then raise exception 'Solo il titolare può creare i link di firma'; end if;
  if tipo not in ('preventivo', 'rapporto', 'consuntivo', 'modulo') or coalesce(rif_id, '') = '' or coalesce(pdf_url, '') = '' or length(coalesce(pdf_hash, '')) <> 64
     or split_part(pdf_path, '/', 1) <> auth.uid()::text then raise exception 'Dati non validi'; end if;
  -- un solo link attivo per documento: quelli vecchi non firmati si annullano
  update public.link_firma l set annullato = true
   where l.titolare = auth.uid() and l.rif_kind = crea_link_firma.rif_kind and l.rif_id = crea_link_firma.rif_id and l.tipo = crea_link_firma.tipo
     and l.firmato is null and not l.annullato;
  t := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
  insert into public.link_firma (titolare, token_hash, tipo, rif_kind, rif_id, titolo, cliente, pdf_path, pdf_url, pdf_hash)
  values (auth.uid(), encode(extensions.digest(t, 'sha256'), 'hex'), tipo, rif_kind, rif_id, left(coalesce(titolo, ''), 200), left(coalesce(cliente, ''), 200), pdf_path, pdf_url, pdf_hash);
  return t;
end $$;
revoke all on function public.crea_link_firma(text, text, text, text, text, text, text, text) from public, anon;
grant execute on function public.crea_link_firma(text, text, text, text, text, text, text, text) to authenticated;

-- Il cliente apre il link (senza accesso): vede solo quel documento.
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
    'firmato', l.firmato, 'firma_nome', l.firma_nome, 'firma_jpeg', case when l.firmato is not null then l.firma_jpeg end);
end $$;
revoke all on function public.apri_link_firma(text) from public;
grant execute on function public.apri_link_firma(text) to anon, authenticated;

-- Il cliente firma (una volta sola). A te arriva l'avviso; il PDF firmato lo salva la tua app.
create or replace function public.firma_link(codice text, nome text, firma_jpeg text, dispositivo text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare l public.link_firma; n text := left(btrim(coalesce(nome, '')), 120); ip text;
begin
  if length(coalesce(codice, '')) < 20 then raise exception 'Link non valido'; end if;
  select * into l from public.link_firma where token_hash = encode(extensions.digest(codice, 'sha256'), 'hex') for update;
  if l.id is null then raise exception 'Link non valido'; end if;
  if l.annullato then raise exception 'Questo link è stato annullato: chiedi un link nuovo'; end if;
  if l.firmato is not null then raise exception 'Questo documento è già stato firmato'; end if;
  if l.scade < now() then raise exception 'Questo link è scaduto: chiedi un link nuovo'; end if;
  if length(n) < 3 then raise exception 'Scrivi nome e cognome'; end if;
  if coalesce(firma_jpeg, '') !~ '^data:image/jpeg;base64,' or length(firma_jpeg) > 400000 then raise exception 'Fai la firma nel riquadro'; end if;
  begin ip := split_part(coalesce(current_setting('request.headers', true)::json->>'x-forwarded-for', ''), ',', 1); exception when others then ip := ''; end;
  update public.link_firma set firmato = now(), firma_nome = n, firma_jpeg = firma_link.firma_jpeg, firma_disp = left(coalesce(dispositivo, ''), 300), firma_ip = left(btrim(ip), 60)
   where id = l.id returning * into l;
  insert into public.avvisi_titolare (titolare, titolo, testo)
  values (l.titolare, case l.tipo when 'preventivo' then 'Preventivo firmato dal cliente' when 'rapporto' then 'Rapporto firmato dal cliente'
                               when 'consuntivo' then 'Consuntivo firmato dal cliente' else 'Modulo firmato dal cliente' end,
          n || ' · ' || l.titolo);
  return jsonb_build_object('firmato', l.firmato, 'firma_nome', l.firma_nome);
end $$;
revoke all on function public.firma_link(text, text, text, text) from public;
grant execute on function public.firma_link(text, text, text, text) to anon, authenticated;
