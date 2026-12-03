-- Diario di Posa · PROMEMORIA AL RIVENDITORE per i documenti ancora da firmare.
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Serve avvisi_documenti_rivenditore.sql già lanciato. Non cancella dati.
-- Un preventivo o un consuntivo che aspetta la firma da 5 giorni lavorativi (sabato e domenica non contano)
-- fa partire un promemoria a chi lo deve firmare; se ancora niente, un altro dopo altri 5 giorni lavorativi, e così via.

alter table public.documenti_cliente add column if not exists promemoria_riv timestamptz;
