/* ============ ASSISTANTS IA DE L'APPAREIL (0.169.0-alpha.1) ============
   Demande de l'exploitation du 23/12/2026 (choix validés « Plusieurs assistants », « À côté de chaque bouton ») : une liste d'assistants nommés,
   propre à cet appareil (nom, service, modèle, clé, adresse d'un service compatible) — plusieurs clés d'un même service possibles —, plus
   l'assistant commun de l'équipe (unique, réglé par l'administrateur) ; pour chaque usage, l'assistant choisi à côté du bouton est retenu.
   Rangement (oenotrack-ia, jamais une clé) :
   - assistants = [{ id, nom, fournisseur?, modele?, url? }] ; defaut = id de l'assistant par défaut ; choixUsages = { usage: id | 'equipe' } ;
   - « s-<service> » : l'assistant rangé à la place d'avant la 0.169 (cles[service], modeles[service], url) — une version antérieure du même
     appareil retrouve donc une clé par service, et un réglage fait par elle est relu ici ; « a-… » : les autres assistants du même service ;
   - clés : secret du coffre « iaCles » (comme avant) et « iaClesAssistants » = { id: { cle, service } } (service = service et hôte pour
     lesquels la clé a été saisie : une clé ne suit jamais un autre service ni une autre adresse) ; option « pour cette session » : en mémoire ;
   - « Sans IA » = l'interrupteur de l'usage sur cet appareil (usages[usage] = false, mécanisme de la 0.166), proposé seulement là où une
     lecture sans IA existe (IA_USAGES_SANS) ;
   - accord du niveau 2 : consentServices = { usage: { <service>: date } } — un accord ne vaut que pour le service (et l'hôte) montré dans
     l'aperçu ; consentements[usage] = dernière date (seule lue par les versions antérieures). */
const IA_ASSISTANTS_MAX = 20; const IA_ASSISTANT_NOM_MAX = 40; const IA_EQUIPE = 'equipe'; const IA_SANS = 'sans';
// usages qui ont aussi une lecture sans IA (« Sans IA » proposé) ; usages réglés par le menu d'un autre (même zone de l'écran)
const IA_USAGES_SANS = ['fdsHygiene', 'completer', 'bulletins', 'baremes', 'catalogue', 'cahier', 'docFournisseur']; const IA_USAGES_MEME = { identifier: 'completer' };
const iaChoixCle = (usage) => IA_USAGES_MEME[usage] || usage;
const iaUrlNette = (u) => String(u || '').trim().replace(/\/+$/, '').replace(/\/chat\/completions$/, '');
// service d'un envoi : le fournisseur, et l'hôte pour un service compatible (clé et accord ne valent que pour lui)
const iaServiceCle = (c) => { const f = iaFournisseur(c && c.fournisseur).id; return f === 'perso' ? `perso:${iaEspaceHote('perso', c && c.url)}` : f; };
const iaServiceNom = (cle) => (String(cle).startsWith('perso:') ? String(cle).slice(6) || iaFournisseur('perso').court : iaFournisseur(cle).court);
const iaAssistantPlace = (fid) => `s-${fid}`;
const iaAssistantConnu = (fid) => IA_FOURNISSEURS.some((f) => f.id === fid);

// assistants de l'appareil → [{ id, nom, fournisseur, modele, modeleSaisi, url, cle, cleRetiree, pret }] ; les services réglés par une version antérieure compris
function iaAssistants(c0) {
  const c = c0 || iaConfigLire(); const M = (Array.isArray(c.assistants) ? c.assistants : []).filter((x) => x && typeof x === 'object' && typeof x.id === 'string');
  const cles = c.cles || {}; const K = c.clesAssistants || {}; const vus = new Set(); const out = [];
  const un = (id, fid, nom, modele0, url0, cle0, note) => {
    if (vus.has(id)) return; vus.add(id); const f = iaFournisseur(fid); const url = f.id === 'perso' ? iaUrlNette(url0) : ''; const saisi = String(modele0 || '').trim(); const modele = saisi || f.modele || '';
    let cle = String(cle0 || '').trim(); let cleRetiree = false; if (cle && note && note !== iaServiceCle({ fournisseur: f.id, url })) { cle = ''; cleRetiree = true; }
    const l = f.id === 'perso' && typeof iaLocalDeConfig === 'function' ? iaLocalDeConfig(c) : null; const T = l && l.url === url ? iaLocalDef(l.outil) : null;
    out.push({ id, nom: String(nom || '').trim() || (T && T.nom) || f.court, fournisseur: f.id, modele, modeleSaisi: saisi, url, cle, cleRetiree, pret: !!modele && (f.id === 'perso' ? /^https?:\/\/\S+$/.test(url) : !!cle) });
  };
  const service = (fid, nom) => { const n = K[iaAssistantPlace(fid)]; const cle = String(cles[fid] || '').trim();
    // adresse changée par une version antérieure sans nouvelle clé : la clé notée pour l'ancienne adresse n'est pas employée
    un(iaAssistantPlace(fid), fid, nom, (c.modeles || {})[fid], c.url, cle, n && n.cle === cle ? n.service : ''); };
  M.forEach((x) => { const m = /^s-(.+)$/.exec(x.id); if (m) { if (iaAssistantConnu(m[1])) service(m[1], x.nom); return; }
    if (!iaAssistantConnu(x.fournisseur)) return; const n = K[x.id] || {}; un(x.id, x.fournisseur, x.nom, x.modele, x.url, n.cle, n.service || '?'); });
  IA_FOURNISSEURS.forEach((f) => { if (String(cles[f.id] || '').trim() || (f.id === 'perso' && /^https?:\/\/\S+$/.test(iaUrlNette(c.url)))) service(f.id, ''); });
  return out;
}
// assistant par défaut : celui choisi, tant que le service n'a pas été changé par une version antérieure ; sinon celui du service réglé
function iaAssistantDefaut(c, L0) {
  const L = L0 || iaAssistants(c); const fid = iaFournisseur(c && c.fournisseur).id; const d = L.find((a) => a.id === (c && c.defaut));
  if (d && d.fournisseur === fid) return d; return L.find((a) => a.id === iaAssistantPlace(fid)) || null;
}
const iaAssistantNomLibre = (c, base) => { const pris = new Set(iaAssistants(c).map((a) => norm(a.nom))); let n = String(base || 'IA').slice(0, IA_ASSISTANT_NOM_MAX - 3); for (let i = 2; pris.has(norm(n)) && i < 60; i += 1) n = `${String(base || 'IA').slice(0, IA_ASSISTANT_NOM_MAX - 3)} ${i}`; return n; };

/* ---------- enregistrement ---------- */
// range la liste : un assistant par service à la place d'avant la 0.169 (de préférence celui qui y est déjà, avec une clé), les autres à part
// → { config, ids: { ancien: nouveau } } ; o.defaut : assistant par défaut (ancien identifiant)
function iaAssistantsPoser(c0, L, o) {
  const c = { ...(c0 || {}) }; const ids = {}; const cles = {}; const modeles = { ...(c.modeles || {}) }; const K = {}; let url = ''; const inconnus = (Array.isArray(c.assistants) ? c.assistants : []).filter((x) => x && typeof x.id === 'string' && !/^s-/.test(x.id) && x.fournisseur && !iaAssistantConnu(x.fournisseur));
  IA_FOURNISSEURS.forEach((f) => { const X = L.filter((a) => a.fournisseur === f.id); if (!X.length) return; const s = iaAssistantPlace(f.id); const la = X.find((a) => a.id === s);
    const t = f.id === 'perso' ? la || X[0] : (la && la.cle ? la : X.find((a) => a.cle)) || la || X[0]; if (la && la !== t) ids[s] = iaAssistantIdLibre(L, ids); ids[t.id] = s; });
  const id = (x) => ids[x] || x;
  const assistants = L.map((a) => { const n = id(a.id); const f = iaFournisseur(a.fournisseur); const modele = String(a.modeleSaisi != null ? a.modeleSaisi : a.modele || '').trim();
    if (n === iaAssistantPlace(f.id)) { if (a.cle) cles[f.id] = a.cle; if (modele) modeles[f.id] = modele; else delete modeles[f.id]; if (f.id === 'perso') { url = iaUrlNette(a.url); if (a.cle) K[n] = { cle: a.cle, service: iaServiceCle(a) }; } return { id: n, nom: a.nom }; }
    if (a.cle) K[n] = { cle: a.cle, service: iaServiceCle(a) }; return { id: n, nom: a.nom, fournisseur: f.id, modele, ...(f.id === 'perso' ? { url: iaUrlNette(a.url) } : {}) }; });
  const restes = new Set(L.map((a) => a.id)); const choix = {}; Object.keys(c.choixUsages || {}).forEach((u) => { const v = c.choixUsages[u]; if (v === IA_EQUIPE) choix[u] = v; else if (restes.has(v)) choix[u] = id(v); });
  const voulu = o && o.defaut; const av = iaAssistantDefaut(c, L); const d = L.find((a) => a.id === voulu) || (av && L.includes(av) ? av : null) || L.find((a) => a.pret) || L[0] || null;
  return { ids, config: { ...c, assistants: [...assistants, ...inconnus], cles, modeles, url, clesAssistants: K, choixUsages: choix, ...(d ? { defaut: id(d.id), fournisseur: d.fournisseur } : { defaut: '' }) } };
}
function iaAssistantIdLibre(L, ids) { const pris = new Set([...L.map((a) => a.id), ...Object.values(ids || {})]); for (;;) { const x = `a-${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`; if (!pris.has(x)) return x; } }
// ajout ou modification : s = { nom, fournisseur, modele, url, cle? } — clé absente = gardée, seulement si le service (et l'hôte) ne change pas
function iaAssistantEnregistrer(c, s0, id) {
  const s = s0 || {}; const L = iaAssistants(c); const vieux = id ? L.find((a) => a.id === id) : null; if (id && !vieux) return fail('Assistant introuvable.');
  if (!iaAssistantConnu(s.fournisseur)) return fail('Service d’IA inconnu.', { champ: 'fournisseur' }); const f = iaFournisseur(s.fournisseur);
  const nom = String(s.nom || '').replace(/\s+/g, ' ').trim() || iaAssistantNomLibre(c, f.court); if (nom.length > IA_ASSISTANT_NOM_MAX) return fail(`Nom trop long : ${IA_ASSISTANT_NOM_MAX} caractères au plus.`, { champ: 'nom' });
  if (L.some((a) => a.id !== id && norm(a.nom) === norm(nom))) return fail('Un autre assistant porte déjà ce nom.', { champ: 'nom' });
  const url = f.id === 'perso' ? iaUrlNette(s.url) : ''; if (f.id === 'perso' && !/^https?:\/\/[^\s/]+\S*$/.test(url)) return fail('Adresse du service : https://… attendue.', { champ: 'url' });
  const saisi = String(s.modele || '').trim().slice(0, 120); const modeleSaisi = saisi === f.modele ? '' : saisi; if (!modeleSaisi && !f.modele) return fail('Indiquez le modèle.', { champ: 'modele' });
  if (!vieux && L.length >= IA_ASSISTANTS_MAX) return fail(`Au plus ${IA_ASSISTANTS_MAX} assistants sur cet appareil.`);
  const a = { nom, fournisseur: f.id, modele: modeleSaisi || f.modele, modeleSaisi, url }; const meme = !!vieux && iaServiceCle(vieux) === iaServiceCle(a);
  const saisie = s.cle == null ? null : String(s.cle).trim(); a.cle = saisie !== null ? saisie : meme ? vieux.cle : ''; const cleRetiree = !!vieux && !meme && !!vieux.cle && !a.cle;
  a.pret = !!a.modele && (f.id === 'perso' ? true : !!a.cle);
  // service changé : l'assistant quitte la place de son ancien service (reprise par un autre du même service)
  a.id = vieux && (vieux.fournisseur === f.id || !/^s-/.test(vieux.id)) ? vieux.id : iaAssistantIdLibre(L);
  const N = vieux ? L.map((x) => (x.id === id ? a : x)) : [...L, a]; const choix = {}; Object.keys((c && c.choixUsages) || {}).forEach((u) => { choix[u] = c.choixUsages[u] === id && vieux ? a.id : c.choixUsages[u]; });
  const av = iaAssistantDefaut(c, L); const R = iaAssistantsPoser({ ...c, choixUsages: choix }, N, { defaut: av ? (vieux && av.id === id ? a.id : av.id) : a.id });
  return okr({ config: R.config, id: R.ids[a.id] || a.id, cleRetiree });
}
function iaAssistantRetirer(c, id) {
  const L = iaAssistants(c); if (!L.some((a) => a.id === id)) return fail('Assistant introuvable.');
  const av = iaAssistantDefaut(c, L); return okr({ config: iaAssistantsPoser(c, L.filter((a) => a.id !== id), { defaut: av && av.id !== id ? av.id : '' }).config });
}
// assistant par défaut : un des miens (l'assistant commun sert encore si le mien n'a pas de clé), ou l'assistant commun
function iaAssistantDefautSet(c, id) {
  if (id === IA_EQUIPE) return okr({ config: { ...c, source: 'espace' } });
  const L = iaAssistants(c); if (!L.some((a) => a.id === id)) return fail('Assistant introuvable.'); return okr({ config: { ...iaAssistantsPoser(c, L, { defaut: id }).config, source: 'auto' } });
}
// 0.184.0-alpha.1 : ordre de la liste (et des choix à côté des boutons) : sens -1 = monter, 1 = descendre ; l'assistant par défaut ne change pas
function iaAssistantDeplacer(c, id, sens) {
  const L = iaAssistants(c); const i = L.findIndex((a) => a.id === id); if (i < 0) return fail('Assistant introuvable.'); const j = i + (sens < 0 ? -1 : 1);
  if (j < 0 || j >= L.length) return okr({ config: c }); const N = [...L]; [N[i], N[j]] = [N[j], N[i]];
  return okr({ config: { ...iaAssistantsPoser(c, N, { defaut: (iaAssistantDefaut(c, L) || {}).id }).config, source: (c && c.source) || 'auto' } });
}
const iaAssistantsEffacerCles = (c) => iaAssistantsPoser(c, iaAssistants(c).map((a) => ({ ...a, cle: '' })), { defaut: (iaAssistantDefaut(c) || {}).id }).config;

/* ---------- choix d'un assistant pour un usage ---------- */
// réglage effectif d'un usage (assistant retenu à côté du bouton, sinon celui par défaut)
const iaPour = (usage, c) => iaActive(c || iaConfigLire(), usage);
// choix proposés : [{ id, nom, detail, pret }] — « sans » d'abord s'il existe une lecture sans IA ; seuls les assistants utilisables pour
// cet usage (niveau 2 réservé au modèle local : ceux de l'ordinateur ou du réseau) ; celui qui est retenu, même sans clé
function iaChoixOptions(usage, db, c0) {
  const c = c0 || iaConfigLire(); const u = iaUsageDef(usage); if (!u) return []; const E = _iaEspace; const local = u.niveau === 2 && (db ? iaNiveau2Reglage(db) : 'tous') === 'local';
  const L = (!E || !E.reglage || E.persoAutorise ? iaAssistants(c) : []).map((a) => ({ id: a.id, nom: a.nom, detail: [iaFournisseur(a.fournisseur).court, a.modele].filter((x) => x && norm(x) !== norm(a.nom)).join(' · '), pret: a.pret, a }));
  const S = iaActiveEquipe(c); if (S && S.pret) L.push({ id: IA_EQUIPE, nom: S.nom, detail: S.modele, pret: true, a: S });
  const A = iaPour(usage, c); const O = L.filter((x) => x.pret && (!local || iaServiceLocal(x.a))); const garde = L.find((x) => x.id === A.assistantId); if (O.length && garde && !O.includes(garde)) O.push(garde);
  const R = O.map(({ a, ...x }) => x); return R.length && IA_USAGES_SANS.includes(iaChoixCle(usage)) ? [{ id: IA_SANS, nom: '', detail: '', pret: true }, ...R] : R;
}
const iaChoixActuel = (usage, c0) => { const c = c0 || iaConfigLire(); const k = iaChoixCle(usage); return IA_USAGES_SANS.includes(k) && !iaUsageActif(c, k) ? IA_SANS : iaPour(usage, c).assistantId || ''; };
// 0.184.0-alpha.1 : redemander un document à un autre assistant, pour cette fois (le choix retenu à côté du bouton ne change pas)
const iaAssistantActif = (id, c0) => { const c = c0 || iaConfigLire(); return id === IA_EQUIPE ? iaActiveEquipe(c) : iaActivePerso(c, id); };
// assistants utilisables pour cet usage, sauf celui qui vient de répondre (son nom) ; rien quand l'usage est « Sans IA »
const iaAutresAssistants = (usage, db, fait, c) => (iaChoixActuel(usage, c) === IA_SANS ? [] : iaChoixOptions(usage, db, c).filter((x) => x.id !== IA_SANS && x.pret && norm(x.nom) !== norm(fait || '')));
// dernier choix retenu pour cet usage, sur cet appareil ; '' = l'assistant par défaut
function iaChoixRetenir(c, usage, v) {
  const k = iaChoixCle(usage); const sans = IA_USAGES_SANS.includes(k); const usages = { ...((c && c.usages) || {}) }; const choix = { ...((c && c.choixUsages) || {}) };
  if (v === IA_SANS) { if (!sans) return { ...c }; usages[k] = false; } else { if (sans) usages[k] = true; if (v) choix[k] = v; else delete choix[k]; }
  const n = { ...c, usages, choixUsages: choix }; if (k === 'completer' || k === 'bulletins') n[k] = usages[k] !== false; return n;
}

/* ---------- accord du niveau 2, par service ---------- */
// un accord d'avant la 0.169 (sans service noté) vaut pour le service employé alors : celui par défaut du réglage d'avant (av)
function iaConsentServices(c, av) {
  const C = (c && c.consentements && typeof c.consentements === 'object') ? c.consentements : {}; const S = (c && c.consentServices && typeof c.consentServices === 'object') ? c.consentServices : {}; const out = {}; let k = null;
  Object.keys(C).forEach((u) => { if (!C[u]) return; const x = { ...(S[u] || {}) }; if (!Object.values(x).includes(C[u])) { if (k === null) k = iaServiceCle(iaActive(av || c)); x[k] = C[u]; } out[u] = x; });
  return out;
}
const iaConsentDonner = (c, usage, A, le) => { const d = le || new Date().toISOString(); const S = iaConsentServices(c); return { ...c, consentements: { ...((c && c.consentements) || {}), [usage]: d }, consentServices: { ...S, [usage]: { ...(S[usage] || {}), [iaServiceCle(A)]: d } } }; };
const iaConsentRetirer = (c, usage) => { const k = { ...((c && c.consentements) || {}) }; const s = { ...((c && c.consentServices) || {}) }; delete k[usage]; delete s[usage]; return { ...c, consentements: k, consentServices: s }; };
// note une fois le service des accords d'avant (à l'ouverture, assistant commun connu)
function iaConsentReprendre() { const c = iaConfigLire(); const C = c.consentements || {}; const S = c.consentServices || {}; if (!Object.keys(C).some((u) => C[u] && !Object.values(S[u] || {}).includes(C[u]))) return false; return iaConfigEcrire(c); }
