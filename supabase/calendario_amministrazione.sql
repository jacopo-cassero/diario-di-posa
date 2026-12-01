-- Diario di Posa · L'AMMINISTRAZIONE DEL RIVENDITORE VEDE IL CALENDARIO (solo da guardare).
-- Da eseguire una volta: Supabase › SQL Editor › New query › incolla tutto › Run. Si può rilanciare senza danni.
-- Serve ruoli_rivenditore.sql già lanciato. Non cancella dati.
-- L'amministrazione vede le giornate e i lavori della sua azienda (con note, foto e documenti di cantiere),
-- ma non può prenotare, spostare, correggere, confermare o caricare niente: quelle funzioni continuano a bloccarla.

-- chi può VEDERE un lavoro: come chi lo gestisce, più l'amministrazione
create or replace function public._lavoro_visibile(m public.membri, d jsonb, rid text) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare m2 public.membri := m;
begin
  if public._lavoro_del_rivenditore(m, d, rid) then return true; end if;
  if coalesce(m.profilo, 'titolare') <> 'amministrazione' then return false; end if;
  m2.profilo := 'titolare';   -- stessa azienda e sedi, ma solo per guardare
  if coalesce(btrim(m.sede), '') <> '' then m2.profilo := 'logistica'; end if;
  return public._lavoro_del_rivenditore(m2, d, rid);
end $$;
revoke all on function public._lavoro_visibile(public.membri, jsonb, text) from public, anon, authenticated;

create or replace function public.lavori_rivenditore(da date, a date) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare m public.membri; out jsonb;
begin
  select * into m from public.membri where user_id = auth.uid() and stato = 'attivo' and ruolo = 'rivenditore';
  if m.user_id is null then raise exception 'Accesso non consentito'; end if;
  if a - da > 800 then a := da + 800; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', r.id, 'kind', r.kind,
      'data', case when r.kind = 'interventi' then r.data->>'dataProg' else r.data->>'data' end,
      'dataFine', case when r.kind = 'lavori' then r.data->>'dataFine' else null end,
      'oraInizio', r.data->>'oraInizio', 'oraFine', r.data->>'oraFine', 'tuttoGiorno', r.data->'tuttoGiorno',
      'indirizzo', r.data->>'indirizzo', 'riferimento', coalesce(r.data->>'riferimento', r.data->>'clienteFinale'),
      'telefono', coalesce(r.data->>'telefono', ''),
      'cosa', case when r.kind = 'lavori' then r.data->>'installato' else r.data->>'descrizione' end,
      'voci', (select coalesce(jsonb_agg(jsonb_build_object('descr', coalesce(v->>'descr', v->>'voce'), 'qta', v->'qta', 'unita', v->>'unita')), '[]'::jsonb)
                 from jsonb_array_elements(case when jsonb_typeof(r.data->'righe') = 'array' then r.data->'righe' else '[]'::jsonb end) v
                where coalesce(v->>'voce', '') not in ('km', 'sconto', 'arrot') and coalesce(v->>'descr', v->>'voce', '') <> ''),
      'stato', case when r.kind = 'interventi' then r.data->>'stato' else null end,
      'fatto', case when r.kind = 'lavori' then jsonb_array_length(coalesce(r.data->'giorniFatti', '[]'::jsonb)) > 0 else (r.data->>'stato') = 'completato' end,
      'modificato', r.data->'modRiv'->>'quando',
      'noteRiv', coalesce(r.data->>'noteRiv', ''),
      -- data in forse: segnata dall'installatore, il rivenditore la può confermare (o annullare se è solo un segnaposto)
      'forse', coalesce((r.data->>'forse')::boolean, false),
      'dataForse', coalesce((r.data->>'dataForse')::boolean, false),
      -- quello che scrivi e alleghi tu (il tuo diario no: resta solo tuo)
      'note', coalesce(r.data->>'note', ''),
      'allegati', (select coalesce(jsonb_agg(jsonb_build_object('path', f->>'path', 'nome', f->>'nome', 'tipo', f->>'tipo', 'mini', f->>'mini')), '[]'::jsonb)
                     from jsonb_array_elements(case when jsonb_typeof(r.data->'allegati') = 'array' then r.data->'allegati' else '[]'::jsonb end) f
                    where coalesce(f->>'path', '') <> ''
                      and not exists (select 1 from public.records p where p.user_id = r.user_id and p.kind = 'preventivi' and p.data->'firmato'->>'path' = f->>'path')),
      'materiali', (select coalesce(jsonb_agg(jsonb_build_object('nome', x->>'nome', 'qta', x->'qta')), '[]'::jsonb)
                     from jsonb_array_elements(case when jsonb_typeof(r.data->'materiali') = 'array' then r.data->'materiali' else '[]'::jsonb end) x
                    where coalesce(x->>'nome', '') <> ''),
      'prenotazioneId', r.data->>'prenotazioneId',
      'sospesi', (select coalesce(jsonb_agg(s->>'t'), '[]'::jsonb) from jsonb_array_elements(coalesce(r.data->'sospesi', '[]'::jsonb)) s where coalesce((s->>'fatto')::boolean, false) = false)
    )), '[]'::jsonb) into out
  from public.records r
  where r.user_id = m.titolare and not r.deleted and r.kind in ('lavori', 'interventi')
    and coalesce(r.data->>'stato', '') <> 'annullato'
    and public._lavoro_visibile(m, r.data, r.id)
    and public._data(case when r.kind = 'interventi' then r.data->>'dataProg' else r.data->>'data' end) is not null
    and public._data(case when r.kind = 'interventi' then r.data->>'dataProg' else r.data->>'data' end) <= a
    and greatest(public._data(case when r.kind = 'interventi' then r.data->>'dataProg' else r.data->>'data' end), public._data(r.data->>'dataFine')) >= da;
  return out;
end $$;
revoke all on function public.lavori_rivenditore(date, date) from public, anon;
grant execute on function public.lavori_rivenditore(date, date) to authenticated;

create or replace function public._allegato_riv_ok(file_nome text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.membri m
      join public.records r on r.user_id = m.titolare
     where m.user_id = auth.uid() and m.stato = 'attivo' and m.ruolo = 'rivenditore'
       and r.kind in ('lavori', 'interventi') and not r.deleted
       and split_part(file_nome, '/', 1) = m.titolare::text
       and position('..' in file_nome) = 0
       and jsonb_typeof(r.data->'allegati') = 'array'
       and (r.data->'allegati' @> jsonb_build_array(jsonb_build_object('path', file_nome))
            or r.data->'allegati' @> jsonb_build_array(jsonb_build_object('mini', file_nome)))
       and not exists (select 1 from public.records p where p.user_id = r.user_id and p.kind = 'preventivi' and p.data->'firmato'->>'path' = file_nome)
       and public._lavoro_visibile(m, r.data, r.id)
  )
$$;
