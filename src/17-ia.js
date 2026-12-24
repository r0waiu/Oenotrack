/* ============ ASSISTANT IA (0.20.0-alpha.1) : le service d'IA choisi par chaque utilisateur, avec SA propre clé API ============
   Œnotrack ne fournit ni IA ni clé. La clé est gardée dans ce navigateur seulement (localStorage « oenotrack-ia ») : jamais dans
   la base, la synchronisation, les sauvegardes ni le Drive. Les demandes partent directement de ce navigateur vers le service choisi.
   Ce qui est envoyé : pour identifier un document, le début de son texte et la liste des noms de produits ; pour la veille,
   le nom du produit, son fournisseur, sa référence et les dates des fiches jointes. Jamais les volumes, lots, analyses ni la traçabilité.
   Usages : (a) identifier un document fournisseur non reconnu ; (b) veille : trouver en ligne les dernières FT et FDS (recherche web du service) ;
   (c) 0.26.0-alpha.1 : compléter la fiche d'un produit à la lecture de ses documents (FT, FDS, certificats) : envoyé, le texte du document
   lu (ou reconnu sur un scan, une photo) et le nom du produit ; réglage « completer » (activé par défaut).
   (d) 0.27.0-alpha.1 : lire les bulletins d'analyses (onglet Analyses) : envoyé, le texte du bulletin et la liste des paramètres d'analyse
   de la cave (noms et unités) ; jamais les codes des lots ni les noms des cuves (rapprochés sur l'appareil) ; réglage « bulletins » (activé par défaut).
   0.49.0-alpha.1 : usages, niveaux de données, consentement, journal, images (vision), réponses au format imposé et trace des
   propositions dans 17a-ia-usages.js ; iaRequete accepte o.images et o.format.
   0.38.0-alpha.1 :
   - les clés personnelles ne sont plus en clair dans le navigateur : elles vont dans le coffre de l'appareil (33d-coffre.js, secret
     « iaCles », chiffré) ; « oenotrack-ia » ne garde que les choix (service, modèles, options) ; option « memoire » : clé gardée le
     temps de la session seulement (jamais enregistrée) ;
   - espace de travail : l'administrateur règle un service, un modèle et une clé communs (db.settings.ia = { fournisseur, modele, url,
     cle, cleId, masque, perso: 'tous' | 'aucun' | 'choisis', persoUtilisateurs: [uid], par, le }). La clé commune est CHIFFRÉE avec la
     clé de chiffrement de l'équipe (33b, enveloppe « oenotrack-chiffre ») : jamais en clair dans la base, la synchronisation ni les
     sauvegardes ; déchiffrée en mémoire sur les appareils qui ont la clé de l'équipe. L'administrateur accorde ou retire aux autres
     utilisateurs le droit d'utiliser leurs propres clés et modèles (iaPersoAutorise). */
const IA_KEY = 'oenotrack-ia'; const IA_AUTO_KEY = 'oenotrack-ia-veille';
const IA_FOURNISSEURS = [
  { id: 'anthropic', nom: 'Claude (Anthropic)', court: 'Claude', modele: 'claude-sonnet-5-5', web: true, console: 'https://platform.claude.com/settings/keys', aide: 'Clé « sk-ant-… » créée dans la console Claude (platform.claude.com › API keys). Recherche et lecture de pages web incluses.' },
  { id: 'openai', nom: 'ChatGPT (OpenAI)', court: 'ChatGPT', modele: 'gpt-6.2-astra', web: true, console: 'https://platform.openai.com/api-keys', aide: 'Clé « sk-… » créée sur platform.openai.com (l’abonnement ChatGPT ne donne pas de clé API : le compte API se crédite à part).' },
  { id: 'gemini', nom: 'Gemini (Google)', court: 'Gemini', modele: 'gemini-3.8-flash', web: true, console: 'https://aistudio.google.com/apikey', aide: 'Clé créée dans Google AI Studio (aistudio.google.com › Get API key). Recherche Google incluse.' },
  { id: 'mistral', nom: 'Mistral AI (Le Chat)', court: 'Mistral', modele: 'mistral-medium-latest', web: true, console: 'https://console.mistral.ai/api-keys', aide: 'Clé créée dans la console Mistral (console.mistral.ai › API Keys). Si votre navigateur refuse la connexion directe, passez par OpenRouter avec un modèle « mistralai/… ».' },
  { id: 'openrouter', nom: 'OpenRouter (Claude, GPT, Gemini, Mistral, Llama… avec une seule clé)', court: 'OpenRouter', modele: 'openrouter/auto', web: true, console: 'https://openrouter.ai/keys', aide: 'Clé « sk-or-… » créée sur openrouter.ai › Keys. Modèle au choix, par exemple « mistralai/mistral-medium-3.1 » ou « anthropic/claude-sonnet-5.5 ».' },
  { id: 'perso', nom: 'Autre service compatible OpenAI (adresse à saisir)', court: 'Service IA', modele: '', web: false, console: '', aide: 'Adresse de base du service (ex. https://api.exemple.com/v1) ; clé facultative. Pour un modèle installé sur cet ordinateur, suivez plutôt le guide « Installer et relier pas à pas… ».' },
];
const iaFournisseur = (id) => IA_FOURNISSEURS.find((f) => f.id === id) || IA_FOURNISSEURS[0];
let _iaClesMemoire = {}; // clés « pour cette session seulement » : en mémoire, jamais enregistrées
let _iaClesAssistantsMemoire = {}; // 0.169.0-alpha.1 : de même pour les autres assistants d'un même service (17aj)
function iaConfigLire() {
  let c = {}; try { const j = JSON.parse(window.localStorage.getItem(IA_KEY) || 'null'); c = j && typeof j === 'object' && !Array.isArray(j) ? j : {}; } catch (e) { c = {}; }
  if (typeof coffrePret === 'function' && coffrePret()) {
    if ((c.cles && Object.keys(c.cles).length) || (c.clesAssistants && Object.keys(c.clesAssistants).length)) { coffreMigrerSecrets(); } // clé en clair laissée par une version antérieure : reprise dans le coffre
    const { cles: _x, clesAssistants: _y, ...reste } = c; return { ...reste, cles: { ...(c.memoire ? {} : coffreSecret('iaCles') || {}), ...(c.memoire ? _iaClesMemoire : {}) }, clesAssistants: { ...(c.memoire ? _iaClesAssistantsMemoire : coffreSecret('iaClesAssistants') || {}) } };
  }
  return { ...c, cles: { ...(c.cles || {}), ...(c.memoire ? _iaClesMemoire : {}) }, clesAssistants: { ...(c.memoire ? _iaClesAssistantsMemoire : c.clesAssistants || {}) } }; // navigateur sans coffre : comme avant 0.38
}
function iaConfigEcrire(c0) {
  const c = c0 || {}; const cles = {}; Object.keys(c.cles || {}).forEach((k) => { const v = String(c.cles[k] || '').trim(); if (v) cles[k] = v; });
  // 0.169.0-alpha.1 : clés des autres assistants (absentes de c0 : celles de l'appareil gardées), accords rapportés à leur service (17aj)
  const av = iaConfigLire(); const ca = {}; const K = c.clesAssistants === undefined ? av.clesAssistants || {} : c.clesAssistants || {}; Object.keys(K).forEach((k) => { const v = K[k] && String(K[k].cle || '').trim(); if (v && (k === iaAssistantPlace('perso') || (Array.isArray(c.assistants) && c.assistants.some((a) => a && a.id === k)))) ca[k] = { cle: v, service: String(K[k].service || '') }; });
  const { cles: _x, clesAssistants: _y, ...reste } = c; const coffre = typeof coffrePret === 'function' && coffrePret(); const ou = (o) => (Object.keys(o).length ? o : null);
  if (c.consentements || c.consentServices) reste.consentServices = iaConsentServices(c, av);
  try {
    if (c.memoire) { _iaClesMemoire = cles; _iaClesAssistantsMemoire = ca; if (coffre) { coffreSecretEcrire('iaCles', null); if (coffreSecret('iaClesAssistants')) coffreSecretEcrire('iaClesAssistants', null); } window.localStorage.setItem(IA_KEY, JSON.stringify(reste)); }
    else {
      _iaClesMemoire = {}; _iaClesAssistantsMemoire = {};
      if (coffre) { coffreSecretEcrire('iaCles', ou(cles)); if (ou(ca) || coffreSecret('iaClesAssistants')) coffreSecretEcrire('iaClesAssistants', ou(ca)); window.localStorage.setItem(IA_KEY, JSON.stringify(reste)); }
      else window.localStorage.setItem(IA_KEY, JSON.stringify({ ...reste, cles, ...(ou(ca) ? { clesAssistants: ca } : {}) }));
    }
  } catch (e) { return false; }
  try { if (typeof window.dispatchEvent === 'function' && typeof Event === 'function') window.dispatchEvent(new Event('oenotrack-ia-regle')); } catch (e) { /* hors navigateur */ }
  return true;
}
/* ---------- espace de travail (réglage commun de l'administrateur) ---------- */
const IA_PERSO = ['tous', 'aucun', 'choisis'];
function iaEspaceReglage(db) {
  const s = db && db.settings && db.settings.ia; if (!s || typeof s !== 'object' || Array.isArray(s)) return null;
  return { fournisseur: iaFournisseur(s.fournisseur).id, modele: String(s.modele || '').trim(), url: String(s.url || '').trim(), cle: typeof s.cle === 'string' ? s.cle : '', cleId: String(s.cleId || ''), masque: String(s.masque || ''),
    perso: IA_PERSO.includes(s.perso) ? s.perso : 'tous', niveau2: s.niveau2 === 'local' ? 'local' : 'tous', persoUtilisateurs: Array.isArray(s.persoUtilisateurs) ? s.persoUtilisateurs.filter((x) => typeof x === 'string') : [], localPoste: s.localPoste === true && iaFournisseur(s.fournisseur).id === 'perso', cleFournisseur: String(s.cleFournisseur || ''), cleHote: String(s.cleHote || ''), par: s.par || '', le: s.le || '' };
}
// l'utilisateur peut-il utiliser ses propres clés et modèles ? (sans identifiants : oui ; administrateurs : toujours)
function iaPersoAutorise(db, uid) {
  const r = iaEspaceReglage(db); if (!r || !securiteActive(db)) return true; if (estAdmin(db, uid)) return true;
  return r.perso === 'tous' || (r.perso === 'choisis' && r.persoUtilisateurs.includes(uid));
}
// réglage commun : contrôlé par gardeDroits (administrateurs) ; la clé arrive déjà chiffrée (enveloppe de l'équipe)
function iaEspaceRegler(db, patch, uid) {
  const r0 = iaEspaceReglage(db) || { perso: 'tous', persoUtilisateurs: [] }; const p = patch || {}; const n = { ...((db.settings && db.settings.ia) || {}) };
  if (p.fournisseur !== undefined) n.fournisseur = iaFournisseur(p.fournisseur).id;
  if (p.modele !== undefined) n.modele = String(p.modele || '').trim().slice(0, 120);
  if (p.url !== undefined) { const u = String(p.url || '').trim().replace(/\/+$/, ''); if (u && !/^https?:\/\/\S+$/.test(u)) return fail('Adresse du service : https://… attendue.'); n.url = u; }
  if (p.cle !== undefined) { if (p.cle && !enveloppeChiffree(p.cle)) return fail('La clé commune doit être chiffrée avec la clé de l’équipe.'); n.cle = p.cle || ''; n.cleId = p.cle ? String(p.cleId || '') : ''; n.masque = p.cle ? String(p.masque || '').slice(0, 24) : ''; }
  if (p.localPoste !== undefined) n.localPoste = !!p.localPoste && n.fournisseur === 'perso'; // 0.58.0-alpha.1 : modèle installé sur chaque poste (17ae)
  else if (p.fournisseur !== undefined && n.fournisseur !== 'perso') n.localPoste = false;
  // 0.58.0-alpha.2 (audit A10) : la clé commune ne suit jamais un autre service (fournisseur ou adresse changés, modèle de chaque poste) —
  // sans nouvelle clé, elle est retirée (à ressaisir) ; le service de la clé est noté et vérifié par iaActive
  const ancien = (db.settings && db.settings.ia) || {}; const hote = iaEspaceHote(n.fournisseur, n.url);
  const change = (ancien.fournisseur && iaFournisseur(ancien.fournisseur).id !== n.fournisseur) || iaEspaceHote(n.fournisseur, ancien.url) !== hote || (n.localPoste && !ancien.localPoste);
  let retiree = false; if (p.cle === undefined && n.cle && (change || n.localPoste)) { n.cle = ''; n.cleId = ''; n.masque = ''; n.cleRetiree = new Date().toISOString(); retiree = true; }
  if (n.cle) { n.cleFournisseur = n.fournisseur; n.cleHote = hote; delete n.cleRetiree; } else { delete n.cleFournisseur; delete n.cleHote; }
  if (p.perso !== undefined) { if (!IA_PERSO.includes(p.perso)) return fail('Droit des clés personnelles inconnu.'); n.perso = p.perso; }
  if (p.persoUtilisateurs !== undefined) n.persoUtilisateurs = uniq((p.persoUtilisateurs || []).filter((x) => typeof x === 'string'));
  if (!n.perso) n.perso = r0.perso; if (!Array.isArray(n.persoUtilisateurs)) n.persoUtilisateurs = r0.persoUtilisateurs;
  n.par = uid || ''; n.le = new Date().toISOString(); db.settings.ia = n; return okr({ cleRetiree: retiree });
}
const iaEspaceRetirer = (db) => { delete db.settings.ia; return okr(); };
// hôte du service (adresse du service compatible OpenAI) : une clé commune n'est utilisée qu'avec le service pour lequel elle a été saisie
function iaEspaceHote(fournisseur, url) { if (iaFournisseur(fournisseur).id !== 'perso') return ''; try { return new URL(String(url || '')).host.toLowerCase(); } catch (e) { return ''; } }
// la clé commune convient-elle au service réglé ? (réglage d'avant 0.58.0-alpha.2 sans service noté : oui)
const iaEspaceCleOk = (r) => !!r && (!r.cleFournisseur || (r.cleFournisseur === iaFournisseur(r.fournisseur).id && (r.cleHote || '') === iaEspaceHote(r.fournisseur, r.url))) && !r.localPoste;
// état de l'espace de travail pour cet appareil : posé par IaEspaceSync (68k-ia.jsx) après déchiffrement de la clé commune
let _iaEspace = null; // { reglage, cle (déchiffrée ou ''), persoAutorise, etatCle: 'ok' | 'sans-cle-equipe' | 'illisible' | 'absente' }
// réglage effectif : service choisi, sa clé, son modèle, et si la recherche web est demandée
// (source : clé personnelle de l'utilisateur ou clé commune de l'espace de travail ; c.source = 'auto' | 'perso' | 'espace')
// 0.169.0-alpha.1 : usage → l'assistant retenu à côté du bouton de cet usage (17aj), sinon celui par défaut ; un assistant retenu sans clé
// n'est jamais remplacé en silence par un autre service
function iaActive(c0, usage) {
  const c = c0 || iaConfigLire(); const S = iaActiveEquipe(c); const E = _iaEspace;
  if (S && !E.persoAutorise) return S;
  const v = usage ? (c.choixUsages || {})[iaChoixCle(usage)] : ''; if (v === IA_EQUIPE && S && S.pret) return S;
  if (v && v !== IA_EQUIPE) { const L = iaAssistants(c); if (L.some((a) => a.id === v)) return iaActivePerso(c, v, L); }
  const P = iaActivePerso(c); if (!S) return P;
  if (c.source === 'espace') return S; if (c.source === 'perso') return P;
  return P.pret ? P : S.pret ? S : P;
}
// assistant commun de l'équipe sur cet appareil (null : non réglé)
function iaActiveEquipe(c) {
  const E = _iaEspace; if (!E || !E.reglage) return null; const P = iaActivePerso(c);
  const f = iaFournisseur(E.reglage.fournisseur); let modele = E.reglage.modele || f.modele || ''; let url = f.id === 'perso' ? E.reglage.url.replace(/\/chat\/completions$/, '') : '';
  // 0.58.0-alpha.1 : assistant commun « modèle de chaque poste » → adresse et modèle installés sur cet ordinateur s'ils y sont réglés
  const L = E.reglage.localPoste && typeof iaLocalDeConfig === 'function' ? iaLocalDeConfig(c) : null; if (L) { url = L.url; modele = L.modele; }
  const cleE = iaEspaceCleOk(E.reglage) ? E.cle || '' : ''; // 0.58.0-alpha.2 : jamais la clé commune d'un autre service ni vers le modèle de chaque poste
  return { ...P, assistantId: IA_EQUIPE, fournisseur: f.id, nom: f.court, cle: cleE, modele, url, web: f.web, source: 'espace', pret: !!modele && (f.id === 'perso' ? /^https?:\/\/\S+$/.test(url) : !!cleE) };
}
function iaActivePerso(c, id, L0) {
  const L = L0 || iaAssistants(c); const a = (id && L.find((x) => x.id === id)) || iaAssistantDefaut(c, L); const f = iaFournisseur(a ? a.fournisseur : c.fournisseur);
  const cle = a ? a.cle : ''; const modele = a ? a.modele : String((c.modeles || {})[f.id] || f.modele || '').trim(); const url = a ? a.url : f.id === 'perso' ? iaUrlNette(c.url) : '';
  return { assistantId: a ? a.id : '', fournisseur: f.id, nom: a ? a.nom : f.court, cle, modele, url, web: f.web, pret: !!modele && (f.id === 'perso' ? /^https?:\/\/\S+$/.test(url) : !!cle), auto: !!c.auto, completer: c.completer !== false, bulletins: c.bulletins !== false, usages: c.usages && typeof c.usages === 'object' ? c.usages : {}, consentements: c.consentements && typeof c.consentements === 'object' ? c.consentements : {}, source: 'perso', autoJours: Math.max(7, Math.min(365, Number(c.autoJours) || 30)) };
}
const iaMasque = (k) => { const s = String(k || ''); return s.length <= 10 ? '•'.repeat(s.length) : `${s.slice(0, 6)}…${s.slice(-4)}`; };

/* ---------- requête au format de chaque service ---------- */
function iaRequete(c, o) {
  const system = o.system || ''; const texte = o.texte || ''; const web = !!o.web && c.web !== false; const M = o.max || 1600;
  // 0.68.0-alpha.1 (audit des prompts, lot 2) : o.maxTotal = limite déjà calculée par l'usage (réflexion comprise : iaUsageParametres) ;
  // o.effort = réflexion demandée ('low' | 'high'), retirée (o.sansEffort) si le modèle la refuse
  const MT = (k, min) => (o.maxTotal ? M : Math.max(min, M * k)); const ef = o.effort && !o.sansEffort ? o.effort : '';
  const json = { 'content-type': 'application/json' };
  // 0.49.0-alpha.1 : images (o.images, vision) et format de réponse demandé (o.format : schéma JSON) — 17a-ia-usages.js
  const fid0 = c.fournisseur === 'mistral' || c.fournisseur === 'openrouter' || c.fournisseur === 'anthropic' || c.fournisseur === 'openai' || c.fournisseur === 'gemini' ? c.fournisseur : 'perso';
  const contenu = typeof iaContenuImages === 'function' ? iaContenuImages(fid0, texte, o.images, o.legendes) : null;
  // 0.68.0-alpha.2 (lot 3) : format imposé à chaque service (o.format, iaFormatReponse), retiré si le service refuse le schéma (o.sansFormat) ;
  // température (o.temperature : 0 pour lire, 0,3 pour rédiger) envoyée seulement à Mistral et aux modèles installés sur l'ordinateur —
  // Claude, OpenAI et les modèles à raisonnement la refusent ou l'ignorent —, retirée si refusée (o.sansTemperature)
  const F = o.sansFormat ? {} : o.format || {};
  const locale = c.fournisseur === 'perso' && typeof iaAdresseLocale === 'function' && iaAdresseLocale(c.url);
  const T = typeof o.temperature === 'number' && !o.sansTemperature && (c.fournisseur === 'mistral' || locale) ? { temperature: o.temperature } : {};
  const msgs = [{ role: 'system', content: system }, { role: 'user', content: contenu || texte }];
  if (c.fournisseur === 'anthropic') {
    const tools = web ? [{ type: 'web_search_20250305', name: 'web_search', max_uses: 5 }, ...(o.sansFetch ? [] : [{ type: 'web_fetch_20250910', name: 'web_fetch', max_uses: 3, max_content_tokens: 20000 }])] : null;
    return { url: 'https://api.anthropic.com/v1/messages', headers: { ...json, 'x-api-key': c.cle, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
      body: { model: c.modele, max_tokens: M, system, messages: [{ role: 'user', content: contenu || texte }], ...(tools ? { tools } : {}), ...(ef || (F.anthropic && !web) ? { output_config: { ...(ef ? { effort: ef } : {}), ...(F.anthropic && !web ? { format: F.anthropic } : {}) } } : {}) } };
  }
  if (c.fournisseur === 'openai') return { url: 'https://api.openai.com/v1/responses', headers: { ...json, authorization: `Bearer ${c.cle}` },
    body: { model: c.modele, instructions: system, input: contenu ? [{ role: 'user', content: contenu }] : texte, max_output_tokens: MT(4, 8000), ...(ef ? { reasoning: { effort: ef } } : {}), ...(web ? { tools: [{ type: 'web_search' }], include: ['web_search_call.action.sources'] } : {}), ...(web ? {} : F) } };
  if (c.fournisseur === 'gemini') return { url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(c.modele.replace(/^models\//, ''))}:generateContent`, headers: { ...json, 'x-goog-api-key': c.cle },
    body: { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: contenu || [{ text: texte }] }], ...(web ? { tools: [{ google_search: {} }] } : {}), generationConfig: { maxOutputTokens: MT(4, 8000), ...(ef ? { thinkingConfig: { thinkingLevel: ef } } : {}), ...(!web && F.generationConfig ? F.generationConfig : {}) } } };
  if (c.fournisseur === 'mistral' && web) return { url: 'https://api.mistral.ai/v1/conversations', headers: { ...json, authorization: `Bearer ${c.cle}` },
    body: { model: c.modele, instructions: system, inputs: texte, tools: [{ type: 'web_search' }], completion_args: { max_tokens: M, ...T } } };
  if (c.fournisseur === 'mistral') return { url: 'https://api.mistral.ai/v1/chat/completions', headers: { ...json, authorization: `Bearer ${c.cle}` }, body: { model: c.modele, messages: msgs, max_tokens: M, ...T, ...(F.response_format ? { response_format: F.response_format } : {}) } };
  if (c.fournisseur === 'openrouter') return { url: 'https://openrouter.ai/api/v1/chat/completions', headers: { ...json, authorization: `Bearer ${c.cle}` },
    body: { model: c.modele, messages: msgs, max_tokens: MT(2, 4000), ...(ef ? { reasoning: { effort: ef } } : {}), ...(web ? { plugins: [{ id: 'web', max_results: 5 }] } : {}), ...(F.response_format && !web ? { response_format: F.response_format } : {}) } };
  return { url: `${c.url}/chat/completions`, headers: { ...json, ...(c.cle ? { authorization: `Bearer ${c.cle}` } : {}) }, body: { model: c.modele, messages: msgs, max_tokens: MT(2, 4000), ...T, ...(ef && !locale ? { reasoning_effort: ef } : {}), ...(F.response_format ? { response_format: F.response_format } : {}) } };
}
// réponse → texte et sources (adresses consultées ou citées)
function iaReponse(fid, j) {
  const src = []; const ajout = (url, titre) => { const u = String(url || ''); if (/^https?:\/\//.test(u) && !src.some((s) => s.url === u)) src.push({ url: u, titre: String(titre || '').slice(0, 160) }); };
  let texte = ''; let suite = false; let fin = ''; const J = j || {};
  // 0.68.0-alpha.1 : fin = 'coupee' (limite de longueur atteinte) | 'refus' (filtre de sécurité du service) | ''
  if (fid === 'anthropic') {
    (J.content || []).forEach((b) => {
      if (!b) return; if (b.type === 'text') { texte += b.text || ''; (b.citations || []).forEach((x) => ajout(x.url, x.title)); }
      if (b.type === 'web_search_tool_result' && Array.isArray(b.content)) b.content.forEach((r) => ajout(r.url, r.title));
      if (b.type === 'web_fetch_tool_result' && b.content && b.content.url) ajout(b.content.url, (b.content.content || {}).title);
    });
    suite = J.stop_reason === 'pause_turn'; fin = J.stop_reason === 'max_tokens' ? 'coupee' : J.stop_reason === 'refusal' ? 'refus' : '';
  } else if (fid === 'openai') {
    (J.output || []).forEach((it) => {
      if (!it) return; if (it.type === 'message') (it.content || []).forEach((x) => { if (x.type === 'output_text') { texte += x.text || ''; (x.annotations || []).forEach((a) => { if (a.type === 'url_citation') ajout(a.url, a.title); }); } });
      if (it.type === 'web_search_call' && it.action && Array.isArray(it.action.sources)) it.action.sources.forEach((s) => ajout(s.url, s.title));
    });
    if (!texte && typeof J.output_text === 'string') texte = J.output_text;
    const ra = (J.incomplete_details || {}).reason; if (J.status === 'incomplete') fin = ra === 'content_filter' ? 'refus' : 'coupee';
    if ((J.output || []).some((it) => it && it.type === 'message' && (it.content || []).some((x) => x && x.type === 'refusal'))) fin = 'refus';
  } else if (fid === 'gemini') {
    const c0 = (J.candidates || [])[0] || {}; ((c0.content || {}).parts || []).forEach((p) => { if (p && p.text && !p.thought) texte += p.text; });
    ((c0.groundingMetadata || {}).groundingChunks || []).forEach((g) => { if (g && g.web) ajout(g.web.uri, g.web.title); });
    fin = c0.finishReason === 'MAX_TOKENS' ? 'coupee' : ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'].includes(c0.finishReason) || (J.promptFeedback && J.promptFeedback.blockReason) ? 'refus' : '';
  } else if (fid === 'mistral' && Array.isArray(J.outputs)) {
    J.outputs.forEach((o) => { if (!o || o.type !== 'message.output') return; if (typeof o.content === 'string') texte += o.content; else (o.content || []).forEach((x) => { if (x.type === 'text') texte += x.text || ''; if (x.type === 'tool_reference') ajout(x.url, x.title); }); });
  } else { // format « chat completions » : Mistral sans recherche, OpenRouter, services compatibles (Perplexity : citations)
    const ch0 = (J.choices || [])[0] || {}; fin = ch0.finish_reason === 'length' ? 'coupee' : ch0.finish_reason === 'content_filter' ? 'refus' : '';
    const m = ch0.message || {}; if (m.refusal) fin = 'refus'; texte = typeof m.content === 'string' ? m.content : Array.isArray(m.content) ? m.content.map((x) => (x && x.text) || '').join('') : '';
    (m.annotations || []).forEach((a) => { const u = (a && a.url_citation) || a || {}; ajout(u.url, u.title); });
    (J.citations || []).forEach((u) => ajout(typeof u === 'string' ? u : u && u.url, u && u.title)); (J.search_results || []).forEach((s) => ajout(s && s.url, s && s.title));
  }
  return { texte: texte.trim(), sources: src.slice(0, 15), suite, fin, jetons: iaJetons(fid, J) };
}
/* 0.184.0-alpha.1 : quantité facturée par le service, telle qu'il la rend (jetons lus, jetons écrits, réflexion comprise) ; null quand il ne la
   donne pas. Aucun prix : les tarifs changent et dépendent du compte. */
function iaJetons(fid, J) {
  const n = (...L) => L.reduce((s, x) => s + (Number.isFinite(Number(x)) && x != null ? Number(x) : 0), 0); const U = J && (fid === 'gemini' ? J.usageMetadata : J.usage); if (!U || typeof U !== 'object') return null;
  const lus = fid === 'anthropic' ? n(U.input_tokens, U.cache_creation_input_tokens, U.cache_read_input_tokens) : fid === 'gemini' ? n(U.promptTokenCount, U.toolUsePromptTokenCount) : n(U.input_tokens != null ? U.input_tokens : U.prompt_tokens);
  const ecrits = fid === 'gemini' ? n(U.candidatesTokenCount, U.thoughtsTokenCount) : n(U.output_tokens != null ? U.output_tokens : U.completion_tokens); return lus || ecrits ? { lus, ecrits } : null;
}
const iaJetonsPlus = (a, b) => (!a ? b || null : !b ? a : { lus: a.lus + b.lus, ecrits: a.ecrits + b.ecrits });
// objet JSON contenu dans la réponse (bloc ```json, ou le plus grand objet {…} lisible)
// réponse du service d'IA : lue comme une donnée importée (clés piégées retirées, profondeur limitée — 0.27.0-alpha.1)
const iaParse = (t) => { const j = jsonSur(t, { max: 8 * GARDE_MO, profondeur: 24 }); if (!j.ok) throw new Error(j.msg); return j.valeur; };
// 0.68.0-alpha.1 (audit, lot 2) : quand la réponse contient plusieurs objets (le modèle se corrige : « Voici la version corrigée »), le DERNIER
// objet complet de premier niveau l'emporte (avant : le plus grand, souvent la première version fausse) ; même règle pour les blocs ```json
function iaJson(texte) {
  const t = String(texte || '');
  const blocs = [...t.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)].map((m) => m[1].trim()).reverse();
  for (const b of blocs) { try { const o = iaParse(b); if (o && typeof o === 'object') return o; } catch (e) { /* bloc suivant */ } }
  const objets = [];
  for (let i = t.indexOf('{'); i >= 0;) {
    let prof = 0; let ch = false; let esc = false; let finObj = -1;
    for (let k = i; k < t.length; k += 1) {
      const c = t[k]; if (ch) { if (esc) esc = false; else if (c === '\\') esc = true; else if (c === '"') ch = false; continue; }
      if (c === '"') ch = true; else if (c === '{') prof += 1; else if (c === '}') { prof -= 1; if (!prof) { finObj = k; break; } }
    }
    // 0.90.0-alpha.1 (audit, lot 5) : accolade jamais refermée = réponse coupée — tout ce qui suit est À L'INTÉRIEUR de cet objet : un
    // objet intérieur complet (« doseMax »: { … }) n'est jamais pris pour la réponse (elle était acceptée presque vide)
    if (finObj < 0) break;
    const seg = t.slice(i, finObj + 1); let ok = false; try { iaParse(seg); ok = true; } catch (e) { ok = false; }
    if (ok) { objets.push(seg); i = t.indexOf('{', finObj + 1); } else i = t.indexOf('{', i + 1);
  }
  if (!objets.length) return null;
  const grand = Math.max(...objets.map((x) => x.length)); const retenu = [...objets].reverse().find((x) => x.length >= grand / 2);
  return iaParse(retenu);
}
const iaNul = (v) => v == null || (typeof v === 'string' && /^\s*(?:null|none|n\/?a|inconnu[e]?|-|)\s*$/i.test(v));
const iaTexte = (v, n) => (iaNul(v) ? '' : String(v).trim().slice(0, n || 200));
const iaDateDe = (v) => { if (iaNul(v)) return ''; const s = String(v).trim(); const d = isoOK(s) ? (isoValide(s) ? s : '') : fdsDate(s) || moisAnnee(s) || (/^\d{4}-\d{2}$/.test(s) ? `${s}-01` : ''); return dateRevOk(d) ? d : ''; };

/* ---------- messages d'erreur compréhensibles ---------- */
function iaErreurMsg(c, statut, j) {
  const nom = iaFournisseur(c.fournisseur).court; const e = j && (j.error || j);
  const det = String((e && (typeof e === 'string' ? e : e.message || e.detail || e.type)) || (j && j.message) || '').slice(0, 220);
  if (statut === 401 || statut === 403 || (statut === 400 && /api.?key|clé|unauthori[sz]ed|permission/i.test(det))) return `${nom} refuse la clé API (${statut}) : vérifiez-la dans Paramètres › 🤖 Assistant IA.${det ? ` (${det})` : ''}`;
  if (statut === 402) return `${nom} : crédit épuisé ou moyen de paiement à renseigner sur votre compte.${det ? ` (${det})` : ''}`;
  if (statut === 404) return `${nom} : modèle « ${c.modele} » introuvable. Choisissez-en un dans la liste (Paramètres › 🤖 Assistant IA › « Charger la liste des modèles »).`;
  if (statut === 429) return `${nom} : trop de demandes, ou crédit épuisé (429). Patientez un peu ou vérifiez votre compte.${det ? ` (${det})` : ''}`;
  if (statut >= 500) return `${nom} est momentanément indisponible (${statut}). Réessayez plus tard.`;
  return `${nom} a refusé la demande (${statut})${det ? ` : ${det}` : ''}.`;
}
function iaErreurReseau(c) {
  const nom = iaFournisseur(c.fournisseur).court; let cadre = false; try { cadre = window.self !== window.top; } catch (e) { cadre = true; }
  if (cadre) return `Impossible de joindre ${nom} depuis cette page : dans claude.ai, Œnotrack ne peut pas appeler de service extérieur. Utilisez Œnotrack en ligne (Paramètres › 💾 Sauvegarde & Drive › « Mettre Œnotrack en ligne ») ou le fichier enregistré puis ouvert dans votre navigateur.`;
  if (c.fournisseur === 'mistral') return 'Mistral n’accepte pas la connexion directe depuis ce navigateur. Choisissez « OpenRouter » et un modèle « mistralai/… » (une seule clé pour tous les modèles), ou un autre service.';
  if (c.fournisseur === 'perso') return `Impossible de joindre ${c.url} : adresse inexacte, service arrêté, ou service qui n’accepte pas les appels depuis un navigateur (CORS).`;
  return `Impossible de joindre ${nom} : vérifiez la connexion internet de cet appareil.`;
}

/* ---------- appel (navigateur) ---------- */
const iaFormatPresent = (F) => !!F && typeof F === 'object' && Object.keys(F).length > 0;
// 0.90.0-alpha.1 (audit, lot 5) : nouvelle tentative quand le service est saturé ou indisponible (429, 500, 502, 503, 504, 529) ou que
// le réseau a flanché — deux au plus, après l'attente demandée par le service (en-tête Retry-After, 30 s au plus), sinon 2 s puis 6 s ;
// jamais après une interruption, un délai dépassé, une erreur de la demande (400, 401, 403…) ni vers un modèle installé sur l'ordinateur
const IA_RETRY = { max: 2, base: 2000, plafond: 30000, statuts: [429, 500, 502, 503, 504, 529] };
function iaRetryDelai(entete, essai) {
  const h = String(entete == null ? '' : entete).trim(); let ms = null;
  if (/^\d+(?:\.\d+)?$/.test(h)) ms = Number(h) * 1000; else if (h) { const d = Date.parse(h); if (Number.isFinite(d)) ms = d - Date.now(); }
  if (ms == null || !(ms >= 0)) ms = IA_RETRY.base * (essai <= 1 ? 1 : 3);
  return Math.min(IA_RETRY.plafond, Math.max(0, Math.round(ms)));
}
const iaAttendre = (ms, signal) => new Promise((res, rej) => { const t = setTimeout(res, ms); if (signal) signal.addEventListener('abort', () => { clearTimeout(t); rej({ arret: true, message: 'Demande interrompue.' }); }, { once: true }); });
async function iaDemander(c0, o) {
  const c = c0 || iaActive(); if (!c.pret) throw { config: true, message: 'Assistant IA non configuré : Paramètres › 🤖 Assistant IA (service et clé API).' };
  let rq = iaRequete(c, o); let sansFetch = false; let tours = 0; const tout = { texte: '', sources: [], jetons: null }; let essais = 0; const local = typeof iaAdresseLocale === 'function' && c.fournisseur === 'perso' && iaAdresseLocale(c.url);
  for (;;) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null; const delai = setTimeout(() => { if (ctrl) ctrl.abort(); }, o.delai || 180000);
    if (o.signal) { if (o.signal.aborted) { clearTimeout(delai); throw { arret: true, message: 'Demande interrompue.' }; } o.signal.addEventListener('abort', () => { if (ctrl) ctrl.abort(); }, { once: true }); }
    let r;
    try { r = await fetch(rq.url, { method: 'POST', headers: rq.headers, body: JSON.stringify(rq.body), signal: ctrl ? ctrl.signal : undefined }); }
    catch (e) { clearTimeout(delai); if (o.signal && o.signal.aborted) throw { arret: true, message: 'Demande interrompue.' }; if (e && e.name === 'AbortError') throw { message: `${c.nom} n’a pas répondu à temps (plus de ${Math.round((o.delai || 180000) / 1000)} s).` }; if (!local && essais < IA_RETRY.max) { essais += 1; await iaAttendre(iaRetryDelai('', essais), o.signal); continue; } throw { reseau: true, message: iaErreurReseau(c) }; }
    clearTimeout(delai);
    let j = null; try { j = await r.json(); } catch (e) { j = null; }
    if (!r.ok) {
      // lecture des pages désactivée pour l'organisation (console Claude) : la recherche seule suffit
      if (r.status === 400 && c.fournisseur === 'anthropic' && !sansFetch && o.web && /web.?fetch/i.test(JSON.stringify(j || {}))) { sansFetch = true; rq = iaRequete(c, { ...o, sansFetch: true }); continue; }
      // 0.68.0-alpha.1 : réglage de la réflexion refusé par ce modèle (ancien modèle, modèle sans réflexion) → même demande sans ce réglage
      const det = JSON.stringify(j || {});
      if (r.status === 400 && o.effort && !o.sansEffort && /effort|reasoning|thinking/i.test(det)) { o = { ...o, sansEffort: true }; rq = iaRequete(c, { ...o, sansFetch }); continue; }
      // 0.68.0-alpha.2 (lot 3) : schéma refusé (modèle sans sorties structurées, schéma trop complexe, service compatible qui ne connaît que
      // json_object) → même demande avec la seule consigne ; température refusée → sans température
      if (r.status === 400 && iaFormatPresent(o.format) && !o.sansFormat && /schema|format|output_config|grammar/i.test(det)) { o = { ...o, sansFormat: true }; rq = iaRequete(c, { ...o, sansFetch }); continue; }
      if (r.status === 400 && typeof o.temperature === 'number' && !o.sansTemperature && /temperature/i.test(det)) { o = { ...o, sansTemperature: true }; rq = iaRequete(c, { ...o, sansFetch }); continue; }
      if (IA_RETRY.statuts.includes(r.status) && !local && essais < IA_RETRY.max) { essais += 1; await iaAttendre(iaRetryDelai(r.headers && r.headers.get ? r.headers.get('retry-after') : '', essais), o.signal); continue; }
      throw { statut: r.status, message: iaErreurMsg(c, r.status, j) };
    }
    const R = iaReponse(c.fournisseur, j); tout.jetons = iaJetonsPlus(tout.jetons, R.jetons); tout.texte += (tout.texte && R.texte ? '\n' : '') + R.texte; R.sources.forEach((s) => { if (!tout.sources.some((x) => x.url === s.url)) tout.sources.push(s); });
    if (R.suite && c.fournisseur === 'anthropic' && tours < 3) { tours += 1; rq = { ...rq, body: { ...rq.body, messages: [...rq.body.messages, { role: 'assistant', content: j.content }] } }; continue; } // recherche longue : on laisse le service poursuivre
    return { texte: tout.texte.trim(), sources: tout.sources, brut: j, fin: R.fin || '', essais, jetons: tout.jetons };
  }
}
// liste des modèles proposés par le service (avec la clé)
async function iaModeles(c) {
  const f = c.fournisseur; let url; let headers = {};
  if (f === 'anthropic') { url = 'https://api.anthropic.com/v1/models?limit=100'; headers = { 'x-api-key': c.cle, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' }; }
  else if (f === 'openai') { url = 'https://api.openai.com/v1/models'; headers = { authorization: `Bearer ${c.cle}` }; }
  else if (f === 'gemini') { url = 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200'; headers = { 'x-goog-api-key': c.cle }; }
  else if (f === 'mistral') { url = 'https://api.mistral.ai/v1/models'; headers = { authorization: `Bearer ${c.cle}` }; }
  else if (f === 'openrouter') { url = 'https://openrouter.ai/api/v1/models'; headers = c.cle ? { authorization: `Bearer ${c.cle}` } : {}; }
  else { url = `${c.url}/models`; headers = c.cle ? { authorization: `Bearer ${c.cle}` } : {}; }
  let r; try { r = await fetch(url, { headers }); } catch (e) { throw { reseau: true, message: iaErreurReseau(c) }; }
  let j = null; try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok) throw { statut: r.status, message: iaErreurMsg(c, r.status, j) };
  return iaModelesDe(f, j);
}
function iaModelesDe(f, j) {
  const J = j || {};
  if (f === 'gemini') return (J.models || []).filter((m) => (m.supportedGenerationMethods || []).includes('generateContent') && /gemini/i.test(m.name || '') && !/embedding|image|tts|live|transcribe|robotics/i.test(m.name || '')).map((m) => ({ id: String(m.name).replace(/^models\//, ''), nom: m.displayName || '' }));
  let L = (J.data || []).map((m) => ({ id: m.id, nom: m.display_name || m.name || '' })).filter((m) => m.id);
  if (f === 'openai') L = L.filter((m) => /^(?:gpt|o\d|chatgpt)/i.test(m.id) && !/audio|realtime|tts|transcribe|image|embedding|moderation|search|instruct|davinci|babbage/i.test(m.id));
  if (f === 'mistral') L = L.filter((m) => !/embed|moderation|ocr|transcri/i.test(m.id));
  return L.sort((a, b) => a.id.localeCompare(b.id));
}

/* ---------- (a) identifier un document fournisseur ---------- */
function iaPromptIdentifier(db, lu) {
  const C = ficheCandidatsListe(db).slice(0, 400); const codes = {};
  const lignes = C.map((x, i) => { const k = `P${i + 1}`; codes[k] = { type: x.type, id: x.id }; return `${k} | ${x.nom}${x.type === 'produitHygiene' ? ' (hygiène)' : ''} | ${x.fo || '—'} | ${x.ref || '—'}`; });
  const system = 'Tu aides une cave (vinification) à ranger les documents de ses fournisseurs de produits œnologiques et de produits d’hygiène. Tu réponds uniquement par un objet JSON valide, sans texte autour.';
  const texte = `Document : « ${lu.fichier || 'document'} »${lu.ocr ? ' (texte reconnu sur un scan : il peut contenir des erreurs)' : ''}.\nDébut du texte :\n${iaDonnee(String(lu.extrait || '').slice(0, 3500))}\n\nProduits de la cave (code | nom | fournisseur | référence) :\n${lignes.join('\n') || '(aucun)'}\n\nDis de quel document il s’agit et à quel produit de la liste il se rapporte. Réponds par :\n{"type": "fds" | "ft" | "certificat" | "autre", "code": "<code du produit de la liste, ou null si aucun ne correspond>", "nomProduit": "<nom commercial du produit d’après le document>", "fabricant": "<société qui a émis le document, ou null>", "dateRevision": "AAAA-MM-JJ ou null", "version": "<version ou null>", "confiance": <de 0 à 1>}\nN’associe un produit que si le document le concerne clairement : le même nom commercial (à la casse, aux accents ou à une abréviation près), pas seulement la même famille de produits. Un document qui couvre toute une gamme (« plaques K100 à K900 », « toutes nos levures ») ne s’associe à un produit de la liste que si son nom y figure en toutes lettres ; sinon code = null et confiance faible (0,3 au plus). Attestation, certificat (alimentarité, bio, analyse) → « certificat ».`;
  return { system, texte, codes };
}
function iaLireIdentification(o, codes) {
  if (!o || typeof o !== 'object') return null; const type = String(o.type || '').toLowerCase();
  const genre = /fds|sds|securit/.test(type) ? 'fds' : /^ft$|techn/.test(type) ? 'ft' : /certif|attest/.test(type) ? 'certificat' : type ? 'autre' : '';
  const k = iaNul(o.code) ? '' : String(o.code).trim().toUpperCase(); const cible = (codes || {})[k] || null;
  const conf = Number(o.confiance); return { genre, cible, nom: iaTexte(o.nomProduit, 90), fabricant: iaTexte(o.fabricant, 90), date: iaDateDe(o.dateRevision), version: iaTexte(o.version, 20), confiance: Number.isFinite(conf) ? Math.max(0, Math.min(1, conf)) : null };
}

/* ---------- (b) veille : dernière FT et FDS en ligne ---------- */
function iaPromptVeille(db, id, type) {
  const T = type || 'produit'; const p = ficheCibleObj(db, { type: T, id }); if (!p) return null; // 0.161.0-alpha.1 : aussi produits d'hygiène et de maintenance
  const fo = ficheFournisseur(db, { type: T, id }, p); const fd = prodFdsDate(db, p, T); const fv = (ficheDocs(db, T, p.id, 'fds').find((x) => x.revision === fd) || {}).version || p.fdsVersion || ''; const td = prodFtDate(db, p, T); const quoi = T === 'produitHygiene' ? `Produit de nettoyage ou de désinfection${p.type ? ` (${hygLib(HYG_TYPES, p.type)})` : ''}` : T === 'produitMaintenance' ? `Produit de maintenance${p.nature ? ` (${hygLib(PMAINT_NATURES, p.nature)})` : ''}` : 'Produit';
  const system = 'Tu fais la veille documentaire d’une cave (vinification) : tu cherches sur internet, chez le fabricant ou le distributeur du produit, sa fiche technique (FT) et sa fiche de données de sécurité (FDS) en français les plus récentes. Tu ne donnes que des adresses réellement trouvées dans tes recherches ou dans les pages consultées, jamais une adresse devinée ou reconstituée. Tu réponds uniquement par un objet JSON valide.';
  const texte = `${quoi} : ${p.nom}\nFournisseur / fabricant : ${fo || 'inconnu'}${p.reference ? `\nRéférence : ${p.reference}` : ''}${lienNorm(p.lien) ? `\nPage connue du produit : ${lienNorm(p.lien)}` : ''}\nFDS dont dispose la cave : ${fd ? `révision du ${fd}${fv ? `, version ${fv}` : ''}` : 'aucune'}\nFiche technique dont dispose la cave : ${td ? `du ${td}` : 'aucune'}\n\nCherche : 1) la page officielle de ce produit chez le fabricant ou le distributeur ; 2) le lien direct vers la FDS en français la plus récente, avec sa date de révision et sa version ; 3) le lien vers la fiche technique en français et sa date.\nRéponds par :\n{"page": "<adresse ou null>", "fds": {"url": "<adresse ou null>", "date": "AAAA-MM-JJ ou null", "version": "<ou null>"}, "ft": {"url": "<adresse ou null>", "date": "AAAA-MM-JJ ou null"}, "fabricant": "<nom ou null>", "remarque": "<une phrase utile (produit renommé, plus commercialisé, FDS fournie seulement sur demande…) ou null>"}`;
  return { system, texte, web: true, max: 1600 };
}
function iaLireVeille(o, sources, c, today) {
  const O = o && typeof o === 'object' ? o : {}; const S = (sources || []).slice(0, 8);
  const sans = (u) => String(u || '').split('#')[0].replace(/\/+$/, '');
  const vu = (u) => !!u && S.some((s) => sans(s.url) === sans(u));
  const lien = (u) => (iaNul(u) ? '' : lienNorm(u));
  const page = lien(O.page); const fds = { url: lien(O.fds && O.fds.url), date: iaDateDe(O.fds && O.fds.date), version: iaTexte(O.fds && O.fds.version, 20) }; const ft = { url: lien(O.ft && O.ft.url), date: iaDateDe(O.ft && O.ft.date) };
  return { date: today || todayISO(), page, fds, ft, fabricant: iaTexte(O.fabricant, 90), remarque: iaTexte(O.remarque, 300), sources: S, service: (c && c.fournisseur) || '', modele: (c && c.modele) || '',
    verifie: { page: vu(page), fds: vu(fds.url), ft: vu(ft.url) }, trouve: !!(page || fds.url || ft.url) };
}
// produits à vérifier lors de la veille automatique : jamais vérifiés ou vérifiés il y a plus de N jours, les plus anciens d'abord
function iaVeilleAFaire(db, jours, today, max) {
  const t = today || todayISO();
  return (db.produits || []).filter((p) => p.actif !== false && prodFdsRequise(p) && (!p.veille || !isoOK(p.veille.date) || daysBetween(p.veille.date, t) >= jours))
    .sort((a, b) => String((a.veille || {}).date || '').localeCompare(String((b.veille || {}).date || '')) || a.nom.localeCompare(b.nom, 'fr')).slice(0, max || 5).map((p) => p.id);
}
// 0.161.0-alpha.1 : les trois listes (intrants, hygiène, maintenance) ; types = celles que la personne peut modifier → [{ type, id }]
function iaVeilleAFaireTous(db, jours, today, max, types) {
  const t = today || todayISO(); const A = VEILLE_TYPES.map((x) => x[0]).filter((ty) => !types || types.includes(ty)).flatMap((type) => veilleProduits(db, type).filter((p) => !p.veille || !isoOK(p.veille.date) || daysBetween(p.veille.date, t) >= jours).map((p) => ({ type, id: p.id, nom: p.nom, d: String((p.veille || {}).date || '') })));
  return A.sort((a, b) => a.d.localeCompare(b.d) || a.nom.localeCompare(b.nom, 'fr')).slice(0, max || 5).map(({ type, id }) => ({ type, id }));
}
