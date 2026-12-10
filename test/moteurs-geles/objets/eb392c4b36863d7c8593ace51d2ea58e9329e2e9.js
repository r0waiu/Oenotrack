/* ============ ASSISTANT IA — USAGES, NIVEAUX DE DONNÉES, JOURNAL, IMAGES, RÉPONSES CONTRÔLÉES (0.49.0-alpha.1) ============
   Socle validé par l'exploitation (audit IA : S1 à S5) :
   - S2 : chaque usage de l'IA a son interrupteur (sur cet appareil : oenotrack-ia › usages), son niveau de données (IA_NIVEAUX) et,
     pour le niveau 2 (données de l'exploitation), un aperçu de ce qui part avant le premier envoi (consentement par usage :
     oenotrack-ia › consentements) ; journal local des envois (oenotrack-ia-journal : date, usage, niveau, service, modèle, taille,
     images ; jamais le contenu), consultable et effaçable dans Paramètres › Assistant IA ;
   - S3 : l'administrateur peut réserver le niveau 2 à un modèle installé sur l'ordinateur (db.settings.ia.niveau2 = 'local' :
     service « compatible OpenAI » à une adresse locale — localhost, 127.0.0.1, ::1, *.local, réseau privé) ;
   - S1 : images envoyées au service (vision) : iaRequete reçoit o.images = [{ type, data (base64) }] ;
   - S5 : réponse au format imposé (schéma JSON demandé au service quand il le permet, toujours rappelé dans les consignes) puis
     contrôlée par iaSchemaValider : une réponse hors schéma est refusée, jamais devinée ;
   - S4 : l'IA ne fait que proposer ; ce qui est enregistré après relecture garde la trace iaTraceNorm → { usage, modele, fournisseur, le }
     (champ « ia » d'une opération, d'un arrivage, d'une pesée… ; ignoré par les versions antérieures, jamais recalculé).
   Rien de ce fichier n'écrit dans la base. */
const IA_NIVEAUX = [
  { n: 0, court: 'Niveau 0', label: 'Rien de l’exploitation' },
  { n: 1, court: 'Niveau 1', label: 'Un document ou une photo' },
  { n: 2, court: 'Niveau 2', label: 'Données de l’exploitation' },
];
// usages : id, nom, niveau, module (droit de l'interface), envoie (ce qui part, en clair pour l'aperçu et les réglages)
const IA_USAGES = [
  { id: 'identifier', nom: 'Identifier un document fournisseur', niveau: 1, module: 'intrants', envoie: 'Le début du texte du document et la liste des noms de produits.' },
  { id: 'completer', nom: 'Compléter la fiche d’un intrant (FT, FDS, certificat)', niveau: 1, module: 'intrants', envoie: 'Le texte du document et le nom du produit.' },
  { id: 'veille', nom: 'Veille en ligne des FT et FDS', niveau: 0, module: 'intrants', envoie: 'Le nom du produit, son fournisseur, sa référence et les dates des fiches.' },
  { id: 'bulletins', nom: 'Lire un bulletin d’analyses', niveau: 1, module: 'analyses', envoie: 'Le texte ou l’image du bulletin et les noms des paramètres d’analyse.' },
  { id: 'catalogue', nom: 'Relever un catalogue fournisseur', niveau: 1, module: 'intrants', envoie: 'Le texte du catalogue.' },
  { id: 'cahier', nom: 'Relever un cahier des charges', niveau: 1, module: 'intrants', envoie: 'Le texte du cahier des charges.' },
  { id: 'fdsHygiene', nom: 'Lire la FDS d’un produit d’hygiène', niveau: 1, module: 'hygiene', envoie: 'Le texte de la FDS.' },
  { id: 'saisie', nom: 'Saisie dictée ou tapée en langage courant', niveau: 2, module: 'ops', envoie: 'La phrase, les noms des opérations du catalogue, des contenants et des produits en stock.' },
  { id: 'ficheRelue', nom: 'Relire une fiche papier remplie au chai', niveau: 2, module: 'previsions', envoie: 'La photo de la fiche (cuves, lots et volumes qui y figurent) et la structure de la fiche.' },
  { id: 'fermentation', nom: 'Expliquer une alerte de fermentation', niveau: 2, module: 'cuverie', envoie: 'Les points de la courbe (densité, température, dates) et les intrants du lot, sans code de lot ni nom de cuve.' },
  { id: 'reception', nom: 'Photo d’un sac ou d’un bidon à la réception', niveau: 1, module: 'intrants', envoie: 'La photo de l’étiquette et la liste des noms de produits.' },
  { id: 'pesee', nom: 'Ticket de pesée, bon de livraison, DAE', niveau: 2, module: 'pressoir', envoie: 'Le document ou sa photo, les noms des apporteurs, crus, parcelles et cépages.' },
  { id: 'baremes', nom: 'Barèmes de jaugeage difficiles à lire', niveau: 1, module: 'cuverie', envoie: 'Les pages du certificat de jaugeage.' },
  { id: 'planProtocole', nom: 'Plan de vinification depuis un protocole', niveau: 1, module: 'plan', envoie: 'Le document du protocole.' },
  { id: 'composes', nom: 'Composés actifs d’un produit', niveau: 1, module: 'intrants', envoie: 'Le texte de la fiche technique et la liste des composés connus.' },
  { id: 'veilleTextes', nom: 'Veille des textes réglementaires', niveau: 0, module: 'intrants', envoie: 'Les noms et références des textes du référentiel.' },
  { id: 'audit', nom: 'Préparer un audit', niveau: 2, module: 'trace', envoie: 'Les points de contrôle, réponses, pièces et notes de l’audit.' },
  { id: 'aide', nom: 'Assistant « Comment faire… ? »', niveau: 0, module: null, envoie: 'La question et la documentation d’Œnotrack.' },
  { id: 'traceRecherche', nom: 'Recherche de traçabilité en langage courant', niveau: 0, module: 'trace', envoie: 'La question et la liste des filtres possibles ; jamais les résultats.' },
  { id: 'histoireLot', nom: 'Histoire d’un lot rédigée', niveau: 2, module: 'cuverie', envoie: 'La chaîne de traçabilité du lot (étapes, volumes, intrants, dates).' },
  { id: 'codification', nom: 'Règle de codification dictée', niveau: 0, module: 'params', envoie: 'La phrase et les noms des tables de codification.' },
  { id: 'codificationDocs', nom: 'Codification des lots depuis une description (documents facultatifs)', niveau: 2, chaqueFois: true, module: 'params', envoie: 'La description saisie, le texte des documents joints (procédures de codification), les noms des stades et des tables de codification, les libellés des cépages, fractions, revendications, couleurs et stades.' }, // 0.60.0-alpha.1 : aperçu et accord à chaque envoi
  { id: 'configuration', nom: 'Configuration guidée depuis une description', niveau: 0, module: 'params', envoie: 'La description saisie et la liste des questions.' },
  { id: 'configurationParcours', nom: 'Configuration guidée par questions-réponses', niveau: 2, module: 'params', envoie: 'Vos réponses au parcours, les questions de la configuration guidée et les réglages actuels : vignobles, appellations, types de vins, revendications, fractions de pressurage, opérations du catalogue, onglets masqués, stades codifiés. Jamais les partenaires, les personnes, les comptes ni les identifiants douaniers.' }, // 0.62.0-alpha.1
  { id: 'planNettoyage', nom: 'Plan de nettoyage proposé', niveau: 0, module: 'hygiene', envoie: 'Les types d’équipements et de contenants, les noms des produits d’hygiène.' },
  { id: 'planNettoyageDocs', nom: 'Plan de nettoyage depuis vos documents', niveau: 2, chaqueFois: true, module: 'hygiene', envoie: 'Le texte ou les images des documents joints (protocoles de nettoyage, fiches techniques et FDS des produits, plans des équipements), la consigne saisie, les types de contenants et d’équipements, les locaux à nettoyer, les noms des produits d’hygiène et les lignes du plan actuel.' }, // 0.67.0-alpha.1 : aperçu et accord à chaque envoi
  { id: 'bulletinCommentaire', nom: 'Commentaire d’un bulletin d’analyses', niveau: 2, module: 'analyses', envoie: 'Les résultats du bulletin, le stade et la revendication du lot.' },
];
const iaUsageDef = (id) => IA_USAGES.find((u) => u.id === id) || null;
// usage activé sur cet appareil ? (niveau 0 et 1 : oui par défaut ; niveau 2 : non par défaut) ; anciens réglages « completer » et « bulletins » repris
function iaUsageActif(c, id) {
  const u = iaUsageDef(id); if (!u) return false; const U = (c && c.usages && typeof c.usages === 'object') ? c.usages : {};
  if (typeof U[id] === 'boolean') return U[id];
  if (id === 'completer' && c && c.completer === false) return false; if (id === 'bulletins' && c && c.bulletins === false) return false;
  return u.niveau < 2;
}
// adresse d'un service installé sur l'ordinateur ou le réseau de l'exploitation
function iaAdresseLocale(url) {
  let h = ''; try { h = new URL(String(url || '')).hostname.toLowerCase().replace(/^\[|\]$/g, ''); } catch (e) { return false; }
  if (h === 'localhost' || h === '::1' || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.local$/.test(h)) return true;
  // 0.58.0-alpha.2 (audit A9) : adresse IPv4 écrite en chiffres seulement (« 10.attacker.example », « 127.0.0.1.nip.io » ne sont pas locales)
  if (!/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return false; const o = h.split('.').map(Number); if (o.some((x) => x > 255)) return false;
  return o[0] === 127 || o[0] === 10 || (o[0] === 192 && o[1] === 168) || (o[0] === 172 && o[1] >= 16 && o[1] <= 31);
}
const iaServiceLocal = (c) => !!c && c.fournisseur === 'perso' && iaAdresseLocale(c.url);
// niveau 2 réservé au modèle local (réglage de l'administrateur, db.settings.ia.niveau2 = 'local')
const IA_NIVEAU2 = ['tous', 'local'];
const iaNiveau2Reglage = (db) => { const s = db && db.settings && db.settings.ia; return s && s.niveau2 === 'local' ? 'local' : 'tous'; };
function iaNiveau2Set(db, v, uid) {
  if (!IA_NIVEAU2.includes(v)) return fail('Réglage du niveau 2 inconnu.');
  db.settings.ia = { ...((db.settings && db.settings.ia) || {}), niveau2: v, niveau2Par: uid || '', niveau2Le: new Date().toISOString() }; return okr();
}
// l'usage peut-il partir vers ce service ? → '' ou la raison du refus
function iaUsageRefus(c, id, regleNiveau2) {
  const u = iaUsageDef(id); if (!u) return 'Usage de l’IA inconnu.';
  if (!c || !c.pret) return 'Assistant IA non configuré : Paramètres › 🤖 Assistant IA (service et clé API).';
  if (!iaUsageActif(c, id)) return `« ${u.nom} » est désactivé sur cet appareil (Paramètres › 🤖 Assistant IA › Usages).`;
  if (u.niveau === 2 && regleNiveau2 === 'local' && !iaServiceLocal(c)) return `« ${u.nom} » envoie des données de l’exploitation : votre administrateur le réserve à un modèle installé sur l’ordinateur (service compatible OpenAI à une adresse locale).`;
  return '';
}
// 0.67.0-alpha.2 (audit des prompts, P0-2) : usage permis sur cet appareil (service prêt, interrupteur, niveau 2 réservé) — pour les lectures
// qui se passent de l'IA sans le dire (bulletins, fiches, FDS, veille) ; tout envoi passe ensuite par iaUsage (interrupteur, journal, trace)
const iaUsagePermis = (id, db) => !iaUsageRefus(iaActive(), id, db ? iaNiveau2Reglage(db) : 'tous');
// consentement (niveau 2) : demandé avant le premier envoi de chaque usage, gardé sur cet appareil
const iaConsentRequis = (c, id) => { const u = iaUsageDef(id); return !!u && u.niveau === 2 && (!!u.chaqueFois || !(c && c.consentements && c.consentements[id])); }; // 0.60.0-alpha.1 : chaqueFois = aperçu à chaque envoi

/* ---------- journal local des envois (jamais le contenu) ---------- */
const IA_JOURNAL_KEY = 'oenotrack-ia-journal'; const IA_JOURNAL_MAX = 300;
function iaJournalLire() { try { const L = JSON.parse(window.localStorage.getItem(IA_JOURNAL_KEY) || '[]'); return Array.isArray(L) ? L.filter((x) => x && typeof x === 'object') : []; } catch (e) { return []; } }
function iaJournalAjouter(e) {
  const x = { le: new Date().toISOString(), usage: String(e.usage || ''), niveau: Number(e.niveau) || 0, fournisseur: String(e.fournisseur || ''), modele: String(e.modele || ''), local: !!e.local, taille: Math.max(0, Math.round(Number(e.taille) || 0)), images: Math.max(0, Math.round(Number(e.images) || 0)), ok: e.ok !== false, erreur: e.ok === false ? String(e.erreur || '').slice(0, 160) : '', ...(e.relance === 'coupee' || e.relance === 'illisible' ? { relance: e.relance } : {}), ...(Number(e.ecartes) > 0 ? { ecartes: Math.round(Number(e.ecartes)) } : {}) }; // 0.68.0-alpha.1 : relance et éléments écartés
  try { const L = [x, ...iaJournalLire()].slice(0, IA_JOURNAL_MAX); window.localStorage.setItem(IA_JOURNAL_KEY, JSON.stringify(L)); } catch (er) { /* stockage indisponible : rien n'est gardé */ }
  return x;
}
const iaJournalVider = () => { try { window.localStorage.removeItem(IA_JOURNAL_KEY); } catch (e) { /* ignoré */ } };

/* ---------- S1 : images (vision) ---------- */
const IA_IMAGES_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const IA_IMAGES_MAX = 8; const IA_IMAGE_MAX_OCTETS = 5 * 1024 * 1024;
// images acceptées : type d'image connu, base64 sans en-tête, taille raisonnable ; au plus IA_IMAGES_MAX
function iaImagesNorm(L) {
  return (Array.isArray(L) ? L : []).filter((i) => i && IA_IMAGES_TYPES.includes(i.type) && typeof i.data === 'string' && /^[A-Za-z0-9+/=]+$/.test(i.data.slice(0, 200)) && i.data.length * 0.75 <= IA_IMAGE_MAX_OCTETS).slice(0, IA_IMAGES_MAX).map((i) => ({ type: i.type, data: i.data }));
}
// contenu « utilisateur » au format de chaque service (texte + images)
function iaContenuImages(fid, texte, images) {
  const I = iaImagesNorm(images); if (!I.length) return null; const uri = (i) => `data:${i.type};base64,${i.data}`;
  if (fid === 'anthropic') return [...I.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.type, data: i.data } })), { type: 'text', text: texte }];
  if (fid === 'openai') return [{ type: 'input_text', text: texte }, ...I.map((i) => ({ type: 'input_image', image_url: uri(i) }))];
  if (fid === 'gemini') return [{ text: texte }, ...I.map((i) => ({ inline_data: { mime_type: i.type, data: i.data } }))];
  if (fid === 'mistral') return [{ type: 'text', text: texte }, ...I.map((i) => ({ type: 'image_url', image_url: uri(i) }))];
  return [{ type: 'text', text: texte }, ...I.map((i) => ({ type: 'image_url', image_url: { url: uri(i) } }))]; // OpenRouter, service compatible OpenAI
}

/* ---------- S5 : réponses au format imposé ---------- */
// 0.68.0-alpha.1 (audit des prompts, lot 2, P1-1 : validation souple, choix validé « garder le reste ») : sous-ensemble de JSON Schema —
// type (object, array, string, number, integer, boolean, null ou liste), properties, required, items, enum, maxLength, minimum, maximum,
// maxItems, nullable, toutOuRien. Ce qui est valide est gardé ; un élément de tableau ou une propriété facultative hors format est ÉCARTÉ
// et signalé (ecartes), jamais deviné ; null sur une propriété facultative = absente ; seul un champ obligatoire illisible rend la réponse
// inutilisable (erreurs). toutOuRien sur un tableau : retirer un élément en changerait le sens (briques d'une règle, moments d'une ligne,
// sources d'un assemblage, points d'un barème) → un élément hors format fait écarter tout le tableau. Valeurs normalisées : énumérations
// sans tenir compte de la casse, des accents ni des espaces (« hl » → « hL ») ; nombres « 1 012 », « 18 °C », « 25 kg », « 3,5 » ;
// booléens « oui » / « non ». Propriétés inconnues retirées. toutOuRien sur un objet : aucune propriété ne peut être écartée seule (moment
// « tous les N jours » sans son N, élément d'une règle de codification sans son nombre de chiffres).
const iaEnumCle = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim();
function iaNombreSouple(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null; if (typeof v !== 'string') return null;
  const m = /^\s*([-+]?\d[\d \u00a0\u202f]*(?:[.,]\d+)?)\s*(?:[A-Za-zµ°%][A-Za-zµ°%/³²·.\s]{0,14})?$/.exec(v); if (!m) return null;
  let t = m[1].trim(); if (/[ \u00a0\u202f]/.test(t)) { if (!/^[-+]?\d{1,3}(?:[ \u00a0\u202f]\d{3})+(?:[.,]\d+)?$/.test(t)) return null; t = t.replace(/[ \u00a0\u202f]/g, ''); }
  const n = Number(t.replace(',', '.')); return Number.isFinite(n) ? n : null;
}
function iaSchemaValider(schema, v, chemin) {
  const ch = chemin || 'réponse'; const S = schema || {}; const err = []; const ecartes = [];
  const types = Array.isArray(S.type) ? S.type : S.type ? [S.type] : [];
  const nul = S.nullable || types.includes('null') || !types.length;
  if (v == null) { if (nul) return { ok: true, valeur: null, erreurs: [], ecartes: [] }; return { ok: false, valeur: null, erreurs: [`${ch} : valeur absente`], ecartes: [] }; }
  const essais = types.length ? types.filter((t) => t !== 'null') : [typeof v === 'object' ? (Array.isArray(v) ? 'array' : 'object') : typeof v];
  for (const t of essais) {
    if (t === 'object' && typeof v === 'object' && !Array.isArray(v)) {
      const P = S.properties || {}; const req = S.required || []; const out = {}; const e2 = []; const ec = [];
      req.forEach((k) => { if (!(k in v) || v[k] == null) { if (!(P[k] && (P[k].nullable || [].concat(P[k].type || []).includes('null')))) e2.push(`${ch}.${k} : obligatoire`); } });
      Object.keys(P).forEach((k) => {
        if (!(k in v)) return; if (v[k] == null && !req.includes(k)) { const pn = P[k].nullable || [].concat(P[k].type || []).includes('null'); if (pn) out[k] = null; return; } // null facultatif = absent
        const r = iaSchemaValider(P[k], v[k], `${ch}.${k}`); ec.push(...r.ecartes);
        if (r.ok) out[k] = r.valeur; else if (req.includes(k) || S.toutOuRien) e2.push(...r.erreurs); else ec.push(...r.erreurs);
      });
      if (!e2.length) return { ok: true, valeur: out, erreurs: [], ecartes: ec }; err.push(...e2); continue;
    }
    if (t === 'array' && Array.isArray(v)) {
      const L = S.maxItems ? v.slice(0, S.maxItems) : v; const out = []; const e2 = []; const ec = [];
      L.forEach((x, i) => { const r = iaSchemaValider(S.items || {}, x, `${ch}[${i}]`); ec.push(...r.ecartes); if (r.ok) out.push(r.valeur); else (S.toutOuRien ? e2 : ec).push(...r.erreurs); });
      if (!e2.length) return { ok: true, valeur: out, erreurs: [], ecartes: ec }; err.push(...e2.slice(0, 6)); continue;
    }
    if (t === 'string' && (typeof v === 'string' || typeof v === 'number')) {
      let s = String(v); if (S.maxLength) s = s.slice(0, S.maxLength);
      if (S.enum && !S.enum.includes(s)) { const k = iaEnumCle(s); const m = S.enum.filter((x) => iaEnumCle(x) === k); if (m.length === 1) s = m[0]; else { err.push(`${ch} : valeur « ${s.slice(0, 40)} » hors liste`); continue; } }
      return { ok: true, valeur: s, erreurs: [], ecartes: [] };
    }
    if (t === 'number' || t === 'integer') {
      const n = iaNombreSouple(v); if (n == null) { err.push(`${ch} : nombre attendu`); continue; }
      if (t === 'integer' && !Number.isInteger(n)) { err.push(`${ch} : nombre entier attendu`); continue; }
      if ((S.minimum != null && n < S.minimum) || (S.maximum != null && n > S.maximum)) { err.push(`${ch} : ${n} hors bornes`); continue; }
      if (S.enum && !S.enum.includes(n)) { err.push(`${ch} : valeur hors liste`); continue; }
      return { ok: true, valeur: n, erreurs: [], ecartes: [] };
    }
    if (t === 'boolean') {
      if (typeof v === 'boolean') return { ok: true, valeur: v, erreurs: [], ecartes: [] };
      const k = typeof v === 'string' ? iaEnumCle(v) : ''; if (['true', 'oui', 'vrai'].includes(k)) return { ok: true, valeur: true, erreurs: [], ecartes: [] }; if (['false', 'non', 'faux'].includes(k)) return { ok: true, valeur: false, erreurs: [], ecartes: [] };
    }
    err.push(`${ch} : ${t} attendu`);
  }
  return { ok: false, valeur: null, erreurs: err.length ? err : [`${ch} : type inattendu`], ecartes };
}
// consignes ajoutées au message système : répondre par un objet JSON conforme au schéma, rien autour
const iaSchemaConsigne = (schema) => `\n\nRéponds uniquement par un objet JSON valide, sans texte autour, conforme à ce schéma JSON :\n${JSON.stringify(schema)}\nSi une information manque, mets null plutôt que de l’inventer.`;
// format de réponse demandé au service quand il le permet (contrôlé ensuite de toute façon)
function iaFormatReponse(fid, schema, nom) {
  if (!schema) return {};
  if (fid === 'openai') return { text: { format: { type: 'json_schema', name: String(nom || 'reponse').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 60), schema, strict: false } } };
  if (fid === 'gemini') return { generationConfig: { responseMimeType: 'application/json' } };
  if (fid === 'mistral' || fid === 'openrouter' || fid === 'perso') return { response_format: { type: 'json_object' } };
  return {};
}

/* ---------- S4 : trace de ce que l'IA a proposé ---------- */
function iaTraceNorm(t) {
  if (!t || typeof t !== 'object') return null; const u = iaUsageDef(t.usage); if (!u) return null;
  const le = typeof t.le === 'string' && !Number.isNaN(Date.parse(t.le)) ? t.le : new Date().toISOString();
  return { usage: u.id, modele: String(t.modele || '').slice(0, 120), fournisseur: String(t.fournisseur || '').slice(0, 40), le, ...(t.local ? { local: true } : {}) };
}
const iaTraceTexte = (t) => { const x = iaTraceNorm(t); if (!x) return ''; const u = iaUsageDef(x.usage); return `Proposé par l’IA (${u.nom}${x.modele ? ` · ${x.modele}` : ''}) puis relu et validé`; };

/* ---------- 0.68.0-alpha.1 (audit des prompts, lot 2) : longueur, réflexion, réponse coupée, relance ---------- */
// par usage : genre (« extraire » un document ou une phrase, « rediger » un texte ou un plan) et longueur de la réponse en jetons (sortie),
// réglée sur ce que l'usage peut produire (mesuré : réponses coupées entre 900 et 1 600 caractères avec les limites d'avant)
const IA_USAGES_REGLAGES = {
  identifier: ['extraire', 1500], completer: ['extraire', 3000], veille: ['extraire', 3000], bulletins: ['extraire', 6000], catalogue: ['extraire', 16000],
  cahier: ['extraire', 8000], fdsHygiene: ['extraire', 3000], saisie: ['extraire', 2000], ficheRelue: ['extraire', 4000], reception: ['extraire', 2000],
  pesee: ['extraire', 4000], baremes: ['extraire', 16000], planProtocole: ['extraire', 12000], composes: ['extraire', 2000], veilleTextes: ['extraire', 4000],
  traceRecherche: ['extraire', 1500], codification: ['extraire', 3000], codificationDocs: ['extraire', 16000], configuration: ['extraire', 3000],
  fermentation: ['rediger', 4000], histoireLot: ['rediger', 4000], audit: ['rediger', 8000], aide: ['rediger', 3000], configurationParcours: ['rediger', 6000],
  planNettoyage: ['rediger', 12000], planNettoyageDocs: ['rediger', 16000], bulletinCommentaire: ['rediger', 3000],
};
// réflexion du modèle, réglage de cet appareil (oenotrack-ia › reflexion, choix validé) : « auto » (par défaut : basse pour extraire, celle
// du service pour rédiger), « rapide » (basse partout), « precis » (celle du service pour extraire, haute pour rédiger)
const IA_REFLEXIONS = [
  { id: 'auto', label: 'Automatique (conseillé)', aide: 'Réflexion courte pour lire un document ou une phrase, réflexion normale pour rédiger un texte ou un plan.' },
  { id: 'rapide', label: 'Rapide', aide: 'Réflexion courte partout : réponses plus rapides et moins coûteuses, un peu moins sûres sur les cas difficiles.' },
  { id: 'precis', label: 'Précis', aide: 'Réflexion plus poussée : réponses plus lentes et plus coûteuses, utiles pour les documents difficiles et les plans.' },
];
const iaReflexionReglage = (c) => { const r = c && c.reflexion; return IA_REFLEXIONS.some((x) => x.id === r) ? r : 'auto'; };
// marge de jetons laissée à la réflexion (Claude, OpenAI et Gemini la comptent dans la limite de la réponse)
const IA_MARGE_REFLEXION = { low: 3000, '': 8000, high: 16000 }; const IA_SORTIE_MAX = 32000;
// → { genre, effort ('low' | '' = celui du service | 'high'), max (jetons, réflexion comprise), delai (ms) }
function iaUsageParametres(id, reflexion, maxDemande) {
  const R = IA_USAGES_REGLAGES[id] || ['extraire', 3000]; const genre = R[0];
  const effort = reflexion === 'rapide' ? 'low' : reflexion === 'precis' ? (genre === 'rediger' ? 'high' : '') : (genre === 'extraire' ? 'low' : '');
  const sortie = Math.max(Number(maxDemande) || 0, R[1]); const max = Math.min(IA_SORTIE_MAX, sortie + IA_MARGE_REFLEXION[effort]);
  return { genre, effort, sortie, max, delai: Math.max(180000, Math.round(max * 12)) };
}
const IA_RELANCE_ILLISIBLE = '\n\nTa réponse précédente n’était pas un objet JSON lisible : réponds uniquement par l’objet JSON demandé, sans texte avant ni après.';
const IA_MSG_COUPEE = 'La réponse de l’IA a été coupée avant la fin, même après une seconde demande : réessayez avec moins de documents ou de pages, ou choisissez la réflexion « Rapide » (Paramètres › 🤖 Assistant IA).';
const IA_MSG_REFUS = 'Le service d’IA a refusé de répondre à cette demande (filtre de sécurité du service). Rien n’a été prérempli.';
// envoi d'un usage, sans accord ni journal (testable en Node, repris par le banc d'essai) : longueur et réflexion de l'usage, réponse
// coupée détectée, UNE relance (choix validé) quand la réponse est coupée ou illisible — jamais sur un refus —, lecture et validation souple
// → { ok, valeur, erreurs, ecartes, texte, sources, relance ('' | 'coupee' | 'illisible'), fin, envois: [{ ok, fin }] }
async function iaUsageEnvoyer(c, id, o, opts) {
  const O = o || {}; const schema = O.schema; const images = iaImagesNorm(O.images); const conf = (opts && opts.reflexion) || 'auto';
  const pa = iaUsageParametres(id, conf, O.max);
  const base = { ...O, images, system: `${O.system || ''}${schema ? iaSchemaConsigne(schema) : ''}`, format: iaFormatReponse(c.fournisseur, schema, O.nom), max: pa.max, maxTotal: true, effort: pa.effort || null, delai: O.delai || pa.delai };
  const lire = (R) => {
    if (!schema) return { ok: true, valeur: null, erreurs: [], ecartes: [], lisible: true };
    let obj = null; try { obj = iaJson(R.texte); } catch (e) { obj = null; }
    if (!obj) return { ok: false, valeur: null, erreurs: ['La réponse n’est pas un objet JSON lisible.'], ecartes: [], lisible: false };
    const v = iaSchemaValider(schema, obj); return { ok: v.ok, valeur: v.ok ? v.valeur : null, erreurs: v.erreurs, ecartes: v.ecartes || [], lisible: true };
  };
  const envois = []; let R = await iaDemander(c, base); envois.push({ fin: R.fin || '' });
  if (R.fin === 'refus') return { ok: false, valeur: null, erreurs: [IA_MSG_REFUS], ecartes: [], texte: R.texte, sources: R.sources, relance: '', fin: 'refus', envois };
  let L = lire(R); let relance = '';
  if (R.fin === 'coupee' || !L.lisible) {
    relance = R.fin === 'coupee' ? 'coupee' : 'illisible';
    const P2 = relance === 'coupee' ? { ...base, max: Math.min(IA_SORTIE_MAX, Math.round(base.max * 2)), delai: Math.max(base.delai, 300000) } : { ...base, system: `${base.system}${IA_RELANCE_ILLISIBLE}` };
    R = await iaDemander(c, P2); envois.push({ fin: R.fin || '' });
    if (R.fin === 'refus') return { ok: false, valeur: null, erreurs: [IA_MSG_REFUS], ecartes: [], texte: R.texte, sources: R.sources, relance, fin: 'refus', envois };
    L = lire(R);
    if (R.fin === 'coupee' && !(L.ok && schema)) return { ok: false, valeur: null, erreurs: [IA_MSG_COUPEE], ecartes: [], texte: R.texte, sources: R.sources, relance, fin: 'coupee', envois };
  }
  return { ok: L.ok, valeur: L.valeur, erreurs: L.erreurs, ecartes: L.ecartes, texte: R.texte, sources: R.sources, relance, fin: R.fin || '', envois };
}
// texte court des éléments écartés d'une réponse (affiché à la relecture)
const iaEcartesTexte = (L) => { const n = (L || []).filter(Boolean).length; return n ? `${n} élément(s) de la réponse de l’IA hors format : écarté(s), le reste est prérempli. Vérifiez avant d’enregistrer.` : ''; };

/* ---------- appel d'un usage ---------- */
// o = { system, texte, images, schema, nom, web, max, signal, consenti } ; ctx = { db } (réglage niveau 2)
// → { ok, valeur, erreurs, ecartes, texte, sources, trace, relance } ; lève { usage | consentement | config | statut… , message }
async function iaUsage(id, o, ctx) {
  const u = iaUsageDef(id); const c = iaActive(); const db = (ctx && ctx.db) || null;
  const regle = db ? iaNiveau2Reglage(db) : ((typeof _iaEspace !== 'undefined' && _iaEspace && _iaEspace.reglage && _iaEspace.reglage.niveau2) || 'tous');
  const refus = iaUsageRefus(c, id, regle); if (refus) throw { usage: true, message: refus };
  const conf = iaConfigLire();
  if (iaConsentRequis(conf, id) && !(o && o.consenti)) throw { consentement: true, usage: id, message: `« ${u.nom} » envoie des données de l’exploitation : voyez ce qui part avant le premier envoi.` };
  const images = iaImagesNorm(o && o.images);
  const taille = String((o && o.system) || '').length + String((o && o.texte) || '').length + images.reduce((s, i) => s + Math.round(i.data.length * 0.75), 0);
  const J = { usage: id, niveau: u.niveau, fournisseur: c.fournisseur, modele: c.modele, local: iaServiceLocal(c), taille, images: images.length };
  let r;
  try { r = await iaUsageEnvoyer(c, id, { ...(o || {}), images }, { reflexion: iaReflexionReglage(conf) }); }
  catch (e) { iaJournalAjouter({ ...J, ok: false, erreur: e && e.message }); throw e; }
  iaJournalAjouter({ ...J, ok: r.fin !== 'refus' && !(r.fin === 'coupee' && !r.ok), erreur: r.fin === 'refus' ? IA_MSG_REFUS : r.fin === 'coupee' && !r.ok ? IA_MSG_COUPEE : '', relance: r.relance, ecartes: (r.ecartes || []).length });
  const trace = iaTraceNorm({ usage: id, modele: c.modele, fournisseur: c.fournisseur, local: iaServiceLocal(c) });
  if (!(o && o.schema) && (r.fin === 'refus' || (r.fin === 'coupee' && r.relance))) throw { message: r.erreurs[0] }; // usages sans schéma : rien d'exploitable
  return { ...r, trace };
}
