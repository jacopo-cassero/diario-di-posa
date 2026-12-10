-- Diario di Posa · IL RIVENDITORE VEDE I LAVORI DA PROGRAMMARE
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Serve calendario_amministrazione.sql già lanciato. Non cancella e non cambia dati: aggiunge solo una lettura.
-- Il rivenditore vede gli interventi ancora senza data (per esempio le cose da completare di una posa),
-- con descrizione e note, così sa che bisogna tornare e può chiedere lui il giorno.

create or replace function public.da_programmare_rivenditore() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.membri; out jsonb;
begin
  select * into m from public.membri where user_id = auth.uid() and stato = 'attivo' and ruolo = 'rivenditore';
  if m.user_id is null then raise exception 'Accesso non consentito'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind,
      'riferimento', coalesce(nullif(r.data->>'riferimento', ''), r.data->>'clienteFinale'),
      'indirizzo', coalesce(r.data->>'indirizzo', ''),
      'cosa', coalesce(r.data->>'descrizione', ''),
      'note', coalesce(r.data->>'note', ''),
      'creato', r.data->>'data'
    ) order by r.data->>'data'), '[]'::jsonb) into out
  from public.records r
  where r.user_id = m.titolare and not r.deleted and r.kind = 'interventi'
    and coalesce(r.data->>'stato', '') not in ('completato', 'annullato')
    and public._data(r.data->>'dataProg') is null
    and public._lavoro_visibile(m, r.data, r.id);
  return out;
end $$;
revoke all on function public.da_programmare_rivenditore() from public, anon;
grant execute on function public.da_programmare_rivenditore() to authenticated;
