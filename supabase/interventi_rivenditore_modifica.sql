-- Diario di Posa · IL RIVENDITORE APRE E MODIFICA GLI INTERVENTI (anche già fatti e da programmare)
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Serve da_programmare_rivenditore.sql già lanciato. Non cancella e non cambia dati.
-- · Gli interventi si possono correggere sempre (tranne gli annullati): cliente, indirizzo, telefono, note del rivenditore.
--   Le pose restano come prima: si correggono solo finché sono da fare.
-- · Prezzi, voci, rapporto, stato, firme e la tua descrizione restano solo tuoi.
-- · Gli interventi da programmare arrivano al rivenditore con tutti i dati per aprire la scheda.

create or replace function public.modifica_lavoro_rivenditore(tipo text, lavoro text, dati jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare m public.membri; r public.records; inizio date; fine date; oggi date := (now() at time zone 'Europe/Rome')::date;
  v_rif text; v_ind text; v_tel text; v_note text; o_rif text; o_ind text; o_tel text; o_note text; prima jsonb; chi text;
begin
  select * into m from public.membri where user_id = auth.uid() and stato = 'attivo' and ruolo = 'rivenditore';
  if m.user_id is null then raise exception 'Accesso non consentito'; end if;
  if tipo not in ('lavori', 'interventi') or dati is null or jsonb_typeof(dati) <> 'object' or length(dati::text) > 4000 then raise exception 'Dati non validi'; end if;
  select * into r from public.records where user_id = m.titolare and kind = tipo and id = lavoro and not deleted for update;
  if r.id is null or not public._lavoro_del_rivenditore(m, r.data, r.id) then raise exception 'Lavoro non trovato'; end if;
  inizio := public._data(case when tipo = 'interventi' then r.data->>'dataProg' else r.data->>'data' end);
  fine := greatest(inizio, public._data(r.data->>'dataFine'));
  if coalesce(r.data->>'stato', '') = 'annullato' then raise exception 'Questo lavoro è annullato'; end if;
  if tipo = 'lavori' and (jsonb_array_length(coalesce(r.data->'giorniFatti', '[]'::jsonb)) > 0 or fine is null or fine < oggi) then
    raise exception 'Questo lavoro è già stato fatto o è passato: per cambiarlo chiama l''installatore';
  end if;

  v_rif := left(btrim(coalesce(dati->>'riferimento', '')), 120);
  v_ind := left(btrim(coalesce(dati->>'indirizzo', '')), 200);
  v_tel := left(btrim(coalesce(dati->>'telefono', '')), 40);
  o_note := btrim(coalesce(r.data->>'noteRiv', ''));
  v_note := case when dati ? 'noteRiv' then left(btrim(coalesce(dati->>'noteRiv', '')), 2000) else o_note end;
  o_rif := btrim(coalesce(r.data->>'riferimento', r.data->>'clienteFinale', ''));
  o_ind := btrim(coalesce(r.data->>'indirizzo', ''));
  o_tel := btrim(coalesce(r.data->>'telefono', ''));
  if v_rif = o_rif and v_ind = o_ind and v_tel = o_tel and v_note = o_note then return 'uguale'; end if;

  chi := public._nome_riv(m);
  prima := coalesce(r.data->'modRiv'->'prima', jsonb_build_object('riferimento', o_rif, 'indirizzo', o_ind, 'telefono', o_tel));
  if not (prima ? 'noteRiv') then prima := prima || jsonb_build_object('noteRiv', o_note); end if;
  update public.records set
    data = (data - 'clienteFinale') || jsonb_build_object('riferimento', v_rif, 'indirizzo', v_ind, 'telefono', v_tel, 'noteRiv', v_note,
      'modRiv', jsonb_build_object('quando', to_char(now() at time zone 'Europe/Rome', 'YYYY-MM-DD"T"HH24:MI'), 'chi', chi, 'prima', prima)),
    updated_at = now()
  where user_id = r.user_id and kind = r.kind and id = r.id;

  delete from public.avvisi_titolare where creato < now() - interval '30 days';
  insert into public.avvisi_titolare (titolare, titolo, testo)
  values (m.titolare, case when tipo = 'lavori' then 'Posa modificata dal rivenditore' else 'Intervento modificato dal rivenditore' end,
    chi || ' · ' || coalesce(to_char(inizio, 'DD/MM'), case when coalesce(r.data->>'stato', '') = 'completato' then 'già fatto' else 'da programmare' end) || E'\n'
    || concat_ws(' · ', nullif(v_rif, ''), nullif(v_ind, ''), nullif(v_tel, ''), case when v_note <> o_note then 'note: ' || left(v_note, 80) end));
  return 'ok';
end $$;
revoke all on function public.modifica_lavoro_rivenditore(text, text, jsonb) from public, anon;
grant execute on function public.modifica_lavoro_rivenditore(text, text, jsonb) to authenticated;

create or replace function public.da_programmare_rivenditore() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.membri; out jsonb;
begin
  select * into m from public.membri where user_id = auth.uid() and stato = 'attivo' and ruolo = 'rivenditore';
  if m.user_id is null then raise exception 'Accesso non consentito'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind, 'data', null, 'daProgrammare', true,
      'riferimento', coalesce(nullif(r.data->>'riferimento', ''), r.data->>'clienteFinale'),
      'indirizzo', coalesce(r.data->>'indirizzo', ''),
      'telefono', coalesce(r.data->>'telefono', ''),
      'cosa', coalesce(r.data->>'descrizione', ''),
      'note', coalesce(r.data->>'note', ''),
      'noteRiv', coalesce(r.data->>'noteRiv', ''),
      'modificato', r.data->'modRiv'->>'quando',
      'stato', r.data->>'stato', 'fatto', false,
      'prenotazioneId', r.data->>'prenotazioneId',
      'allegati', (select coalesce(jsonb_agg(jsonb_build_object('path', f->>'path', 'nome', f->>'nome', 'tipo', f->>'tipo', 'mini', f->>'mini')), '[]'::jsonb)
                     from jsonb_array_elements(case when jsonb_typeof(r.data->'allegati') = 'array' then r.data->'allegati' else '[]'::jsonb end) f
                    where coalesce(f->>'path', '') <> ''
                      and not exists (select 1 from public.records p where p.user_id = r.user_id and p.kind = 'preventivi' and p.data->'firmato'->>'path' = f->>'path')),
      'materiali', (select coalesce(jsonb_agg(jsonb_build_object('nome', x->>'nome', 'qta', x->'qta')), '[]'::jsonb)
                     from jsonb_array_elements(case when jsonb_typeof(r.data->'materiali') = 'array' then r.data->'materiali' else '[]'::jsonb end) x
                    where coalesce(x->>'nome', '') <> ''),
      'sospesi', (select coalesce(jsonb_agg(s->>'t'), '[]'::jsonb) from jsonb_array_elements(coalesce(r.data->'sospesi', '[]'::jsonb)) s where coalesce((s->>'fatto')::boolean, false) = false),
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
