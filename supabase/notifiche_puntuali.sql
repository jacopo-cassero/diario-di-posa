-- Notifiche puntuali (da lanciare una volta nell'SQL Editor di Supabase, dopo avvisi_istantanei.sql).
--
-- Cosa aggiunge, senza toccare i dati:
-- 1. «Preventivo / consuntivo da firmare»: il rivenditore lo sa subito, non al giro successivo del controllo.
-- 2. Il controllo delle notifiche parte dal database ogni 15 minuti (dalle 6 alle 23 circa, ora italiana):
--    così il promemoria del mattino, quello della sera e i solleciti di firma arrivano all'ora giusta
--    anche quando GitHub fa partire il suo controllo programmato in ritardo (che resta come riserva).
--
-- Usa lo stesso token GitHub già salvato da avvisi_istantanei.sql: non serve incollare niente.
-- Si può rilanciare senza problemi.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

-- avvia l'invio delle notifiche (la stessa chiamata che fanno già gli avvisi istantanei)
create or replace function public._avvia_notifiche() returns void
language plpgsql security definer set search_path = '' as $$
declare tok text;
begin
  select decrypted_secret into tok from vault.decrypted_secrets where name = 'github_avvisi' limit 1;
  if tok is null then return; end if;
  perform net.http_post(
    url := 'https://api.github.com/repos/jacopo-cassero/diario-di-posa/actions/workflows/promemoria.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || tok,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'diario-di-posa',
      'Content-Type', 'application/json'),
    body := jsonb_build_object('ref', 'main', 'inputs', jsonb_build_object('prova', 'false'))
  );
exception when others then
  return; -- un problema con l'avviso non deve mai bloccare niente
end $$;
revoke all on function public._avvia_notifiche() from public, anon, authenticated;

-- gli avvisi istantanei che ci sono già usano la stessa funzione (stesso comportamento di prima)
create or replace function public._avvisa_subito() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform public._avvia_notifiche();
  return null;
exception when others then
  return null; -- un problema con l'avviso non deve mai bloccare la prenotazione
end $$;
revoke all on function public._avvisa_subito() from public, anon, authenticated;

-- 1. documenti da firmare: appena li metti nella cartella del rivenditore (o li rimandi corretti)
drop trigger if exists avvisa_firma on public.documenti_cliente;
create trigger avvisa_firma after insert or update of creato on public.documenti_cliente
  for each row when (new.esito is null and (new.kind = 'preventivi' or new.consuntivo is not null))
  execute function public._avvisa_subito();

-- 2. il controllo ogni 15 minuti, dalle 5 alle 21 UTC (dalle 6 alle 22:45 in inverno, dalle 7 alle 23:45 in estate)
select cron.schedule('diario-notifiche', '*/15 5-21 * * *', $$select public._avvia_notifiche()$$);

-- Per toglierlo, se mai servisse:  select cron.unschedule('diario-notifiche');
