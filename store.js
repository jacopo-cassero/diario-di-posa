// Archivio dati: copia locale sul dispositivo + sincronizzazione con Supabase.
// Le modifiche vengono salvate subito sul dispositivo e inviate appena c'è rete,
// così l'app funziona anche in cantiere senza segnale.

const KINDS = ['lavori', 'interventi', 'movimenti', 'magazzino', 'cartelle', 'preventivi', 'clienti', 'eventi', 'modelli', 'moduli'];
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  del(k) { try { localStorage.removeItem(k); } catch {} },
};
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2));

export function createStore(cfg, onChange) {
  const cloud = !!(cfg && cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase);
  let sb = null, uid = null, owner = null, channel = null;
  const recs = new Map();          // "kind/id" -> {kind, id, data}
  let outbox = [];                 // modifiche non ancora inviate
  const S = { lavori: [], interventi: [], movimenti: [], magazzino: [], cartelle: [], preventivi: [], clienti: [], eventi: [], modelli: [], moduli: [], furgone: {}, listino: null, azienda: null, impostazioni: null, prezziMat: null, documentiRiv: null, listinoPrec: null };
  const st = { ruolo: cloud ? '' : 'proprietario', accesso: {}, mode: cloud ? 'cloud' : 'demo', auth: cloud ? 'checking' : 'demo', email: '', online: navigator.onLine, syncing: false, lastSync: null, error: '' };
  const urlCache = new Map();

  const key = n => `ddp:${n}:${uid || 'demo'}`;
  function rebuild() {
    for (const k of KINDS) S[k] = [];
    S.furgone = {}; S.listino = null; S.azienda = null; S.impostazioni = null; S.prezziMat = null; S.documentiRiv = null; S.listinoPrec = null;
    for (const r of recs.values()) {
      if (r.kind === 'cfg') { if (['furgone', 'listino', 'azienda', 'impostazioni', 'prezziMat', 'documentiRiv', 'listinoPrec'].includes(r.id)) S[r.id] = { ...r.data }; continue; }
      if (S[r.kind]) S[r.kind].push({ id: r.id, ...r.data });
    }
  }
  // la coda da mandare si salva subito; la copia di tutti i dati poco dopo (scriverla a ogni tocco rallentava)
  let persistTimer = 0;
  function salvaCache() { clearTimeout(persistTimer); persistTimer = 0; ls.set(key('cache'), [...recs.values()]); }
  function persist() {
    ls.set(key('outbox'), outbox);
    clearTimeout(persistTimer); persistTimer = setTimeout(salvaCache, 800);
  }
  if (typeof window !== 'undefined') { window.addEventListener('pagehide', () => persistTimer && salvaCache()); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && persistTimer) salvaCache(); }); }
  function changed() { rebuild(); persist(); onChange && onChange(); }
  function loadLocal() {
    recs.clear();
    for (const r of ls.get(key('cache'), [])) recs.set(r.kind + '/' + r.id, r);
    outbox = ls.get(key('outbox'), []);
    rebuild();
  }

  const gestore = () => st.ruolo === 'proprietario' || st.ruolo === 'titolare';
  async function refresh() {
    if (!sb || !uid || !navigator.onLine) return;
    await leggiAccesso();
    if (!gestore()) { onChange && onChange(); return; }
    st.syncing = true; onChange && onChange();
    try {
      await flush();
      const rows = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from('records').select('kind,id,data,deleted').eq('user_id', owner).order('kind').order('id').range(from, from + 999);   // in ordine: oltre le 1000 schede le pagine non devono saltarne
        if (error) throw error;
        rows.push(...data);
        if (data.length < 1000) break;
      }
      const pending = new Set(outbox.map(o => o.kind + '/' + o.id));
      for (const k of [...recs.keys()]) if (!pending.has(k)) recs.delete(k);
      for (const r of rows) {
        const k = r.kind + '/' + r.id;
        if (pending.has(k)) continue;
        if (!r.deleted) recs.set(k, { kind: r.kind, id: r.id, data: r.data });
      }
      st.lastSync = new Date(); st.error = '';
    } catch (e) {
      st.error = 'Sincronizzazione non riuscita. Riprovo da solo.';
      console.warn(e);
    } finally {
      st.syncing = false; changed();
    }
  }

  let flushing = null;
  function flush() {
    if (flushing) return flushing;
    flushing = (async () => {
      while (sb && uid && owner && gestore() && navigator.onLine && outbox.length) {
        const op = outbox[0];
        const { error } = await sb.from('records').upsert({
          user_id: owner, kind: op.kind, id: op.id, data: op.data || {}, deleted: !!op.deleted, updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,kind,id' });
        if (error) { st.error = 'Alcune modifiche non sono ancora state inviate.'; console.warn(error); break; }
        outbox.shift(); persist();
      }
      if (!outbox.length && st.error.startsWith('Alcune')) st.error = '';
    })().finally(() => { flushing = null; onChange && onChange(); });
    return flushing;
  }

  function applyRemote(row) {
    if (!row || row.user_id !== owner) return;
    const k = row.kind + '/' + row.id;
    if (outbox.some(o => o.kind + '/' + o.id === k)) return;
    if (row.deleted) recs.delete(k); else recs.set(k, { kind: row.kind, id: row.id, data: row.data });
    changed();
  }

  /** Chi è collegato: proprietario, titolare, rivenditore, dipendente (o nessun accesso). */
  async function leggiAccesso() {
    if (!sb || !uid) return;
    if (navigator.onLine) {
      const { data, error } = await sb.rpc('mio_accesso');
      if (!error && data) { st.accesso = data; ls.set(`ddp:accesso:${uid}`, data); }
      else if (error && /function|schema cache|does not exist/i.test(error.message || '')) { st.accesso = { ruolo: 'proprietario', titolare: uid, vecchio: true }; }
    }
    const prima = owner;
    // senza rete al primo avvio: chi ha già dati su questo dispositivo è il proprietario
    if (!st.accesso.ruolo && ls.get(`ddp:cache:${uid}`, []).length) st.accesso = { ruolo: 'proprietario', titolare: uid };
    st.ruolo = st.accesso.ruolo || 'nessuno';
    owner = st.accesso.titolare || uid;
    if (gestore() && owner !== prima) ascolta();
  }
  function ascolta() {
    try {
      channel && sb.removeChannel(channel);
      channel = sb.channel('records-' + owner)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'records', filter: `user_id=eq.${owner}` }, p => applyRemote(p.new && p.new.kind ? p.new : null))
        .on('postgres_changes', { event: '*', schema: 'public', table: 'prenotazioni' }, () => api.onAccessi && api.onAccessi())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'richieste_accesso' }, () => api.onAccessi && api.onAccessi())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'richieste_preventivo' }, () => api.onAccessi && api.onAccessi())
        .subscribe();
    } catch (e) { console.warn(e); }
  }
  async function startSession(session) {
    uid = session.user.id; st.email = session.user.email || ''; owner = null;
    st.accesso = ls.get(`ddp:accesso:${uid}`, {}); st.ruolo = st.accesso.ruolo || '';
    owner = st.accesso.titolare || null;
    if (!st.ruolo) { st.auth = 'checking'; onChange && onChange(); await leggiAccesso(); }
    st.auth = 'in';
    loadLocal(); onChange && onChange();
    if (owner && gestore()) ascolta();
    refresh();
  }

  const api = {
    S, st,
    async init() {
      window.addEventListener('online', () => { st.online = true; refresh(); });
      window.addEventListener('offline', () => { st.online = false; onChange && onChange(); });
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
      if (!cloud) { loadLocal(); onChange && onChange(); return; }
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });
      sb.auth.onAuthStateChange((ev, session) => {
        if (ev === 'SIGNED_OUT') { uid = null; owner = null; st.ruolo = ''; st.accesso = {}; st.auth = 'out'; recs.clear(); rebuild(); onChange && onChange(); }
        else if (ev === 'PASSWORD_RECOVERY') { st.auth = 'recovery'; onChange && onChange(); }
        else if (session && session.user.id !== uid) startSession(session);
      });
      // con poco campo la verifica dell'accesso può bloccarsi: dopo 4 secondi parto con i dati salvati sul dispositivo
      const salvata = () => { try { const k = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k)); const v = k && JSON.parse(localStorage.getItem(k)); return v?.user?.id ? v : null; } catch { return null; } };
      let data = {}, err = null;
      try { ({ data, error: err } = await Promise.race([sb.auth.getSession(), new Promise((_, no) => setTimeout(() => no(new Error('lento')), 4000))])); }
      catch { data = { session: null, lenta: true }; }
      data = data || {};
      if (data.session) await startSession(data.session);
      else if ((data.lenta || err || !navigator.onLine) && salvata()) await startSession(salvata()); // senza rete: lavoro sulla copia locale
      else if (st.auth === 'checking') { st.auth = 'out'; onChange && onChange(); }
    },
    async login(email, password) {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw new Error(/invalid/i.test(error.message) ? 'Email o password sbagliate.' : /confirm/i.test(error.message) ? 'Devi prima confermare l\'email: apri il messaggio che ti è arrivato.' : error.message);
    },
    async signup(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error) throw new Error(/registered|exists/i.test(error.message) ? 'Questa email ha già un account: accedi.' : /signups? not allowed|disabled/i.test(error.message) ? 'Le iscrizioni sono chiuse.' : error.message);
      return !data.session; // true = serve conferma via email
    },
    async resetPassword(email) {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
      if (error) throw new Error(error.message);
    },
    async setPassword(password) {
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw new Error(error.message);
      st.auth = 'in'; onChange && onChange();
    },
    async logout() { if (sb) await sb.auth.signOut(); },
    leggiAccesso,
    /** Chiamata a una funzione del database (accessi, prenotazioni, lavori dei dipendenti). */
    async rpc(nome, args = {}) {
      if (!sb) throw Object.assign(new Error('demo'), { userMsg: 'Serve il collegamento al database.' });
      const { data, error } = await sb.rpc(nome, args);
      if (error) throw Object.assign(new Error(error.message), { userMsg: /fetch|network/i.test(error.message || '') ? 'Serve la connessione: riprova.' : (error.message || 'Operazione non riuscita') });
      return data;
    },
    tabella: nome => sb.from(nome),
    /** Crea l'account di una nuova persona con una password provvisoria, senza scollegare chi lo crea. */
    async creaAccount(email, password) {
      const tmp = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'ddp-nuovo-account' } });
      const { data, error } = await tmp.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } });
      if (error && /signups? not allowed|signup.*disabled/i.test(error.message)) throw Object.assign(error, { userMsg: 'Su Supabase le iscrizioni sono spente: attiva "Allow new users to sign up" in Authentication › Sign In / Providers, poi riprova.' });
      if (error && /rate limit|too many/i.test(error.message)) throw Object.assign(error, { userMsg: 'Supabase ha mandato troppe email di conferma in poco tempo: riprova tra un\'ora, oppure spegni "Confirm email" in Authentication › Sign In / Providers.' });
      if (error && !/registered|exists/i.test(error.message)) throw Object.assign(error, { userMsg: /password/i.test(error.message) ? 'Password provvisoria troppo debole: almeno 8 caratteri.' : error.message });
      const esistente = !!error || !data.user || (Array.isArray(data.user.identities) && data.user.identities.length === 0);
      return { esistente, conferma: !esistente && !data.session };
    },
    /** Controlla la password di chi è collegato senza toccare il collegamento (per firmare un documento). */
    async verificaPassword(password) {
      if (!sb) throw Object.assign(new Error('demo'), { userMsg: 'Serve il collegamento al database.' });
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { userMsg: 'Serve la connessione per firmare.' });
      const { data: u } = await sb.auth.getUser(); const email = u?.user?.email;
      if (!email) throw Object.assign(new Error('nouser'), { userMsg: 'Esci e rientra, poi riprova.' });
      const tmp = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'ddp-verifica-firma' } });
      const { data, error } = await tmp.auth.signInWithPassword({ email, password });
      if (error || data?.user?.id !== uid) return false;
      return email;   // nessun «esci»: scollegherebbe anche gli altri dispositivi
    },
    uid: () => uid, owner: () => owner,
    refresh,

    put(kind, id, data) {
      id = id || uuid();
      recs.set(kind + '/' + id, { kind, id, data });
      outbox = outbox.filter(o => !(o.kind === kind && o.id === id));
      if (cloud) outbox.push({ kind, id, data });
      changed(); flush();
      return id;
    },
    drop(kind, id) {
      recs.delete(kind + '/' + id);
      outbox = outbox.filter(o => !(o.kind === kind && o.id === id));
      if (cloud) outbox.push({ kind, id, deleted: true });
      changed(); flush();
    },
    pending: () => outbox.length,

    /** Copia separata di tutte le schede che ci sono adesso. */
    fotografia: () => JSON.parse(JSON.stringify([...recs.values()])),
    /** Vero solo se i dati qui sono appena stati riletti dal database e non resta niente da mandare. */
    async allineato() {
      if (!cloud) return true;
      if (!navigator.onLine) return false;
      const prima = st.lastSync;
      await refresh();
      return st.lastSync !== prima && !st.error && !outbox.length;
    },
    /** Ripristino: salva tutte le schede con una sola richiesta, quindi o entrano tutte o nessuna. */
    async ripristina(modifiche) {
      if (!modifiche.length) return;
      if (cloud) {
        if (!sb || !owner || !gestore() || !navigator.onLine || outbox.length) throw Object.assign(new Error('offline'), { userMsg: 'Serve la connessione: non ho cambiato niente.' });
        const updated_at = new Date().toISOString();
        const { error } = await sb.from('records').upsert(modifiche.map(m => ({ user_id: owner, kind: m.kind, id: m.id, data: m.data, deleted: m.deleted, updated_at })), { onConflict: 'user_id,kind,id' });
        // con un codice ha risposto il database (tutto annullato); senza, la risposta si è persa e non si sa
        if (error) { refresh(); throw Object.assign(new Error(error.message), { userMsg: error.code ? 'Il database ha rifiutato il ripristino: non è cambiato niente.' : 'La rete è caduta durante il ripristino: rifai l\'anteprima per vedere se è riuscito.' }); }
      }
      for (const m of modifiche) { const k = m.kind + '/' + m.id; if (m.deleted) recs.delete(k); else recs.set(k, { kind: m.kind, id: m.id, data: m.data }); }
      changed(); salvaCache();
    },

    async uploadFile(blob, nome) {
      const ext = ((nome || '').split('.').pop() || (blob.type.split('/')[1] || 'bin')).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
      if (!cloud) {
        const dataUrl = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(blob); });
        const files = ls.get('ddp:files:demo', {}); const id = 'demo:' + uuid();
        files[id] = dataUrl;
        if (!ls.set('ddp:files:demo', files)) throw Object.assign(new Error('full'), { userMsg: 'Spazio del dispositivo pieno: in modalità prova si possono tenere pochi file.' });
        return id;
      }
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { userMsg: 'Serve la connessione per caricare i file.' });
      const path = `${gestore() && owner ? owner : uid}/${uuid()}.${ext}`;
      const { error } = await sb.storage.from('file').upload(path, blob, { contentType: blob.type || 'application/octet-stream', upsert: false });
      if (error) throw Object.assign(error, { userMsg: /size|large/i.test(error.message) ? 'File troppo grande (massimo 50 MB).' : 'Caricamento non riuscito, riprova.' });
      return path;
    },
    /** Carica un file in un posto fisso della cartella del titolare (es. il listino PDF), sostituendo il precedente. */
    async caricaFisso(nome, blob) {
      if (!sb || !owner) throw Object.assign(new Error('demo'), { userMsg: 'Serve il collegamento al database.' });
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { userMsg: 'Serve la connessione per caricare il file.' });
      const path = `${owner}/${nome}`;
      const { error } = await sb.storage.from('file').upload(path, blob, { contentType: blob.type || 'application/pdf', upsert: true, cacheControl: '60' });
      if (error) throw Object.assign(error, { userMsg: /size|large/i.test(error.message) ? 'File troppo grande (massimo 50 MB).' : 'Caricamento non riuscito, riprova.' });
      urlCache.delete(path);
      return path;
    },
    /** Carica un file in una sottocartella della propria cartella (es. le foto di una richiesta di preventivo). */
    async caricaInCartella(cartella, nome, blob) {
      if (!sb || !uid) throw Object.assign(new Error('demo'), { userMsg: 'Serve il collegamento al database.' });
      if (!navigator.onLine) throw Object.assign(new Error('offline'), { userMsg: 'Serve la connessione per caricare le foto.' });
      const path = `${uid}/${cartella}/${nome}`;
      const { error } = await sb.storage.from('file').upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: false });
      if (error) throw Object.assign(error, { userMsg: /size|large/i.test(error.message) ? 'Foto troppo grande.' : 'Caricamento non riuscito, riprova.' });
      urlCache.delete(path);
      return path;
    },
    /** I file di una cartella dell'archivio: la propria, o quella di un proprio rivenditore o dipendente. */
    async elencoFile(cartella) {
      if (!sb || !cartella) return [];
      const { data, error } = await sb.storage.from('file').list(cartella, { limit: 200, sortBy: { column: 'name', order: 'asc' } });
      if (error) throw error;
      return (data || []).filter(o => o.id).map(o => ({ path: `${cartella}/${o.name}`, nome: o.name }));
    },
    async fileUrl(path) {
      if (!path) return '';
      if (path.startsWith('demo:')) return ls.get('ddp:files:demo', {})[path] || '';
      const c = urlCache.get(path);
      if (c && c.exp > Date.now()) return c.url;
      if (!sb) return '';
      const { data, error } = await sb.storage.from('file').createSignedUrl(path, 3600);
      if (error) return '';
      urlCache.set(path, { url: data.signedUrl, exp: Date.now() + 50 * 60e3 });
      return data.signedUrl;
    },
    /** Link firmato che dura più a lungo (es. 15 giorni per il link di firma del cliente). */
    async urlLungo(path, secondi) {
      if (!sb || !path) return '';
      const { data, error } = await sb.storage.from('file').createSignedUrl(path, secondi);
      if (error) throw error;
      return data.signedUrl;
    },
    /** Sposta un file nella cartella privata; false se non riesce. */
    async moveFile(da, a) {
      if (!sb || !da || !a) return false;
      const { error } = await sb.storage.from('file').move(da, a);
      if (error) { console.warn(error); return false; }
      urlCache.delete(da); return true;
    },
    async removeFile(path) {
      if (!path) return;
      if (path.startsWith('demo:')) { const f = ls.get('ddp:files:demo', {}); delete f[path]; ls.set('ddp:files:demo', f); return; }
      if (sb) await sb.storage.from('file').remove([path]);
    },

    /** Calendario in abbonamento: file .ics nella cartella privata, letto dall'iPhone tramite un link firmato. */
    calPath: token => owner ? `${owner}/calendario-${token}.ics` : '',
    async caricaCalendario(path, testo) {
      if (!sb || !uid || !navigator.onLine) return false;
      const { error } = await sb.storage.from('file').upload(path, new Blob([testo], { type: 'text/calendar' }), { contentType: 'text/calendar; charset=utf-8', upsert: true, cacheControl: '60' });
      if (error) { console.warn(error); return false; }
      return true;
    },
    async linkCalendario(path) {
      const { data, error } = await sb.storage.from('file').createSignedUrl(path, 60 * 60 * 24 * 365 * 10);
      if (error) throw error;
      return data.signedUrl;
    },
    cloud: () => !!(sb && uid && owner),

    async savePush(sub) {
      if (!sb || !uid) throw new Error('Accedi prima di attivare le notifiche.');
      const j = sub.toJSON();
      const { error } = await sb.from('push_subscriptions').upsert({ user_id: uid, endpoint: j.endpoint, subscription: j, device: navigator.userAgent.slice(0, 200) }, { onConflict: 'endpoint' });
      if (error) throw error;
    },
    async listPush() {
      if (!sb || !uid) return [];
      const { data, error } = await sb.from('push_subscriptions').select('endpoint,device,created_at').order('created_at');
      return error ? [] : data;
    },
    async removePush(endpoint) {
      if (sb && uid) await sb.from('push_subscriptions').delete().eq('endpoint', endpoint);
    },
  };
  return api;
}
