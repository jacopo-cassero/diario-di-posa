-- Diario di Posa · NOTIFICA AL RIVENDITORE quando gli metti un preventivo o un consuntivo da firmare (anche quello corretto dopo una variazione).
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Non cancella dati. I documenti che ci sono già non vengono notificati di nuovo.

alter table public.documenti_cliente add column if not exists avviso_riv text;
-- quelli già nelle cartelle: come se fossero già stati avvisati
update public.documenti_cliente set avviso_riv = floor(extract(epoch from creato) * 1000)::bigint::text where avviso_riv is null and creato is not null;
