/* ============ CERTIFICATS NSF ET CONSOMMABLES DE PRODUCTION (0.163.0-alpha.1)
   Demandes de l'exploitation du 22/12/2026 : « dans les produits de maintenance intègre la gestion des certificats NSF » et « intégrer les
   consommables de production (colles, encres, etc) ». Choix validés : n°, catégorie, date et lettre jointe lue au dépôt ; vérification
   périodique ; certificats manquants ; synthèse ; alerte simple à la saisie, jamais notée comme écart ; consommables dans la même liste, à part ;
   reliés au matériel qui les emploie.
   Relevé du 22/12/2026 (certificats « Certificate of Registration » et liste des catégories publiés par NSF) : un certificat porte un code de
   catégorie, un n° d'enregistrement et une date, aucune échéance ; il est en cours tant que le produit figure dans l'annuaire « White Book ».
   Un code d'ingrédient (HX-1, KX…) ne vaut pas pour le produit fini.
   Champs ajoutés à db.produitsMaintenance[] : nsfNumero, nsfCodes [codes], nsfLe (date du certificat), nsfVerif = { le, par, etat: 'trouve' |
   'absent' } (dernière vérification dans l'annuaire), famille ('consommable' | 'maintenance' ; absent = d'après la nature), equipementIds
   (matériel qui l'emploie). settings.nsf = { mois, par, le } (délai entre deux vérifications). Une version antérieure garde tout. */
const NSF_ANNUAIRE = 'https://www.nsfwhitebook.org';
const NSF_MOIS_DEFAUT = 12;
// codes utiles à l'atelier et à la production : [code, libellé, contact alimentaire possible ('oui' | 'non' | '')]
const NSF_CODES = [['H1', 'Lubrifiant, contact fortuit possible', 'oui'], ['3H', 'Agent de démoulage, contact direct', 'oui'], ['HT1', 'Fluide caloporteur, contact fortuit possible', 'oui'], ['H2', 'Lubrifiant, aucun contact', 'non'], ['H3', 'Huile soluble', ''], ['HT2', 'Fluide caloporteur, aucun contact', 'non'],
  ['S1', 'Mastic d’étanchéité, contact alimentaire', 'oui'], ['S2', 'Mastic d’étanchéité, aucun contact', 'non'], ['S3', 'Colle, adhésif, contact alimentaire', 'oui'], ['S4', 'Colle, adhésif, aucun contact', 'non'], ['S5', 'Produit de blocage', ''], ['S6', 'Frein-filet', ''], ['S7', 'Colle de construction', ''],
  ['K1', 'Solvant de nettoyage, hors zones de production', 'non'], ['K2', 'Nettoyant de matériel électronique', ''], ['K3', 'Décolle-étiquettes, enlève-colle', ''], ['K6', 'Nettoyant de matériel électronique, contact fortuit possible', 'oui'], ['M1', 'Agent de démoulage de moules', ''], ['N1', 'Agent de séchage', ''],
  ['A1', 'Nettoyant général', ''], ['A7', 'Produit à polir les métaux, aucun contact', 'non'], ['A8', 'Dégraissant, décarbonisant', ''], ['C1', 'Produit pour zones hors production', 'non'], ['C3', 'Décapant de peinture', 'non'], ['J1', 'Absorbant, antidérapant', ''], ['P1', 'Divers', ''],
  ['R1', 'Revêtement de surfaces au contact des aliments', 'oui'], ['R2', 'Revêtement de murs et de structures', 'non'], ['U1', 'Lubrifiant de travail des métaux', ''], ['U2', 'Huile de coupe', '']];
const NSF_CODE_IDS = NSF_CODES.map((x) => x[0]);
const nsfCodeLib = (c) => (NSF_CODES.find((x) => x[0] === c) || [c, ''])[1];
const NSF_CLASSES = { H1: 'h1', '3H': '3h', HT1: 'ht1', H2: 'h2' };
const NSF_CLASSE_CODE = { h1: 'H1', '3h': '3H', ht1: 'HT1', h2: 'H2' };
const nsfCodesNorm = (L) => { const V = (Array.isArray(L) ? L : String(L || '').split(/[,;/\s]+/)).map((x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '')); return NSF_CODE_IDS.filter((c) => V.includes(c)); };
const nsfNumeroNorm = (v) => String(v == null ? '' : v).replace(/^\s*(?:nsf)?\s*(?:n\s*[°o.]\s*)?/i, '').trim().replace(/(\d)\s+(?=\d)/g, '$1').slice(0, 20);
// numéro d'un produit : le sien, sinon le « n° de certificat » saisi avant la 0.163 sur un produit de classe NSF (cinq à sept chiffres)
function nsfNumero(p) { const n = nsfNumeroNorm(p && p.nsfNumero); if (n) return n; const m = p && NSF_CLASSE_CODE[maintClasse(p)] ? /(?:^|\D)(\d{5,7})(?!\d)/.exec(String(p.classeRef || '')) : null; return m ? m[1] : ''; }
const nsfCodes = (p) => { const C = nsfCodesLibres((p && p.nsfCodes) || []); const k = NSF_CLASSE_CODE[p ? maintClasse(p) : '']; return C.length ? C : k ? [k] : []; };
const nsfAnnonce = (p) => !!p && (nsfCodes(p).length > 0 || !!nsfNumeroNorm(p.nsfNumero));
// certificats joints au produit, ou rangés chez son fournisseur ou sa marque (0.147)
function nsfDocs(db, p) {
  if (!p) return []; const hyg = (db.produitsHygiene || []).includes(p); const A = ficheDocs(db, hyg ? 'produitHygiene' : 'produitMaintenance', p.id).filter((d) => d.cat === 'nsf' || (['certificat', 'certif'].includes(d.cat) && /nsf/i.test(`${d.titre || ''} ${d.nom || ''}`))).map((d) => ({ origine: 'produit', id: d.id }));
  const B = (typeof fdDocsProduit === 'function' ? fdDocsProduit(db, hyg ? 'hygiene' : 'maintenance', p.id) : []).filter((r) => r.x.type === 'nsf' && !r.remplace && r.etat !== 'expire').map((r) => ({ origine: 'fournisseur', id: r.x.id })); return [...A, ...B];
}
const nsfReglage = (db) => { const m = db && db.settings && db.settings.nsf && num(db.settings.nsf.mois); return { mois: m >= 1 && m <= 60 ? Math.round(m) : NSF_MOIS_DEFAUT }; };
function nsfReglageSet(db, s, uid, maintenant) {
  if (!hasNum(s && s.mois) || num(s.mois) < 1 || num(s.mois) > 60 || !Number.isInteger(num(s.mois))) return fail('Délai entre deux vérifications : de 1 à 60 mois.', { champ: 'mois' });
  db.settings.nsf = { ...(db.settings.nsf || {}), mois: num(s.mois), par: uid || '', le: maintenant || new Date().toISOString() }; return okr();
}
const nsfVerif = (p) => (p && p.nsfVerif && isoOK(p.nsfVerif.le) && ['trouve', 'absent'].includes(p.nsfVerif.etat) ? p.nsfVerif : null);
/* état du certificat : sansobjet (rien d'annoncé), manquant (ni n° ni certificat), absent (plus dans l'annuaire), numero (certificat sans n°),
   divergent (classe alimentaire et catégorie du certificat différentes), averifier (jamais vérifié, ou il y a trop longtemps), ok */
function nsfEtat(db, p, today) {
  const t = today || todayISO(); if (!nsfAnnonce(p)) return { k: 'sansobjet', tone: '', label: 'Pas de classe NSF' };
  const C = nsfCodes(p); const n = nsfNumero(p); const D = nsfDocs(db, p); const v = nsfVerif(p); const base = { codes: C, numero: n, docs: D.length, verif: v };
  if (v && v.etat === 'absent') return { ...base, k: 'absent', tone: 'bad', label: `NSF : introuvable dans l’annuaire le ${fmtDate(v.le)}` };
  if (!n && !D.length) return { ...base, k: 'manquant', tone: 'bad', label: 'Certificat NSF manquant' };
  const cl = NSF_CLASSE_CODE[maintClasse(p)]; if (cl && nsfCodesNorm(p.nsfCodes).length && !C.includes(cl)) return { ...base, k: 'divergent', tone: 'warn', label: `NSF : la fiche dit ${cl}, le certificat ${C.join(', ')}` };
  if (!n) return { ...base, k: 'numero', tone: 'warn', label: 'NSF : n° d’enregistrement à saisir' };
  if (!v) return { ...base, k: 'averifier', tone: 'warn', label: 'NSF : jamais vérifié dans l’annuaire' };
  const fin = ajouterMois(v.le, nsfReglage(db).mois); if (fin <= t) return { ...base, k: 'averifier', tone: 'warn', label: `NSF : à revérifier (vérifié le ${fmtDate(v.le)})`, prochaine: fin };
  return { ...base, k: 'ok', tone: 'ok', label: `NSF vérifié le ${fmtDate(v.le)}`, prochaine: fin };
}
const NSF_GRAVITE = ['absent', 'manquant', 'divergent', 'numero', 'averifier'];
const nsfATraiter = (db, today) => produitsMaint(db).filter((p) => p.actif !== false).map((p) => ({ p, e: nsfEtat(db, p, today) })).filter((x) => NSF_GRAVITE.includes(x.e.k)).sort((a, b) => NSF_GRAVITE.indexOf(a.e.k) - NSF_GRAVITE.indexOf(b.e.k) || a.p.nom.localeCompare(b.p.nom, 'fr'));
function nsfVerifier(db, pid, etat, uid, date) {
  const p = maintProdDef(db, pid) || hygDef(db, pid); if (!p) return fail('Produit introuvable.'); if (!nsfNumero(p)) return fail('Saisissez d’abord le n° d’enregistrement NSF du produit.', { champ: 'nsfNumero' });
  const le = date || todayISO(); if (!isoValide(le) || le > todayISO()) return fail('Date de vérification invalide.', { champ: 'le' });
  p.nsfVerif = { le, par: uid || '', etat: etat === 'absent' ? 'absent' : 'trouve' }; p.modifLe = todayISO(); return okr();
}

/* ---------- enregistrement (appelé par maintProduitSave : seulement les champs envoyés) ---------- */
function maintNsfSpec(db, s, p0) {
  const o = {}; s = s || {};
  if (s.nsfNumero !== undefined) o.nsfNumero = nsfNumeroNorm(s.nsfNumero);
  if (s.nsfCodes !== undefined) o.nsfCodes = nsfCodesNorm(s.nsfCodes);
  if (s.nsfLe !== undefined) { if (s.nsfLe && !isoValide(s.nsfLe)) return { msg: 'Date du certificat NSF invalide.', champ: 'nsfLe' }; o.nsfLe = s.nsfLe || ''; }
  if (s.famille !== undefined) o.famille = ['consommable', 'maintenance'].includes(s.famille) ? s.famille : '';
  if (s.equipementIds !== undefined) { const E = ((db.lists && db.lists.equipements) || []).filter(Boolean).map((e) => e.id); o.equipementIds = uniq((Array.isArray(s.equipementIds) ? s.equipementIds : []).filter((x) => E.includes(x))); }
  // un autre numéro = un autre certificat : la vérification d'avant ne vaut plus
  if (p0 && p0.nsfVerif && o.nsfNumero !== undefined && o.nsfNumero !== nsfNumero(p0)) o.nsfVerif = null;
  // « n° de certificat » lu par les versions antérieures
  if (o.nsfNumero && (!String(s.classeRef || '').trim() || String(s.classeRef).trim() === nsfNumero(p0 || {}))) o.classeRef = o.nsfNumero;
  return { o };
}

/* ---------- lecture d'un certificat, d'une fiche technique, d'un texte ---------- */
const NSF_CODE_RE = NSF_CODE_IDS.slice().sort((a, b) => b.length - a.length).join('|');
// → { numero, codes, le, ingredient } ; le n° de société (« Company No: C0398066 ») n'est jamais pris pour celui du produit
function nsfLire(texte) {
  const T = String(texte || '').replace(/[\u00a0\u202f]/g, ' '); const out = { numero: '', codes: [], le: '', ingredient: false }; if (!/nsf/i.test(T)) return out;
  const cat = /category\s+codes?\s*:?\s*((?:[A-Z0-9]{1,3}(?:-\d)?)(?:\s*[,/&]\s*[A-Z0-9]{1,3}(?:-\d)?)*)/i.exec(T); const brut = cat ? cat[1].toUpperCase().split(/[\s,/&]+/).filter(Boolean) : [];
  if (brut.length && brut.every((x) => /X(?:-?\d)?$/.test(x))) { out.ingredient = true; return out; }
  out.codes = nsfCodesNorm(brut); if (!out.codes.length) { const m = new Set(); for (const x of T.matchAll(new RegExp(`nsf[^;\\n]{0,50}?\\b(${NSF_CODE_RE})\\b`, 'gi'))) m.add(x[1].toUpperCase()); if (!/non (?:enregistr|agre|homologu)[^.\n]{0,20}nsf|not nsf/i.test(T)) out.codes = nsfCodesNorm([...m]); }
  const N = '(\\d{5,7}|\\d{3} \\d{3})(?!\\d)'; const re = (s) => new RegExp(s, 'i').exec(T);
  const n = re(`nsf[^\\n;:]{0,45}?(?:no\\.?|n\\s*[°º]|number|num[ée]ro|#)\\s*(?:d.enregistrement\\s*)?:?\\s*${N}`) || re(`nsf\\s*(?:${NSF_CODE_RE})\\s*[-–:(#]*\\s*${N}`) || re(`(?:registration|enregistrement)\\s*(?:no\\.?|n\\s*[°º]|number)?\\s*:?\\s*${N}`);
  if (n) out.numero = n[1].replace(/\s/g, '');
  if (/certificate of registration|nsf registration no|achieved registration status/i.test(T)) { const L = T.split('\n'); for (let i = 0; i < L.length && !out.le; i += 1) { const m = /\b((?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:,\s*|\s+)\d{4})\b/i.exec(L[i]); if (m) { const d = fdsDate(m[1].replace(/,\s*/, ', '), { anglais: true }); if (isoValide(d)) out.le = d; } } }
  return out;
}
const nsfEstCertificat = (texte) => /certificate of registration[\s\S]{0,400}nsf|nsf registration (?:no|number)[\s\S]{0,2000}(?:white book|nsfwhitebook)|(?:white book|nsfwhitebook)[\s\S]{0,2000}nsf registration (?:no|number)/i.test(String(texte || ''));

/* ---------- alerte à la saisie d'une intervention (choix validé : alerte simple, jamais un écart) ---------- */
function nsfAlertes(db, s) {
  if (!s || s.statut === 'ouverte') return []; const M = maintMaterielDe(db, s).filter((e) => equipContactVin(e) === 'oui'); if (!M.length) return [];
  return uniq((Array.isArray(s.produits) ? s.produits : []).filter((l) => l && l.produitId).map((l) => l.produitId)).map((id) => maintProdDef(db, id)).filter((p) => p && ON_VAL(p.contactAlimentaire) !== 'non').map((p) => {
    const e = nsfEtat(db, p, s.date || undefined); const c = (e.codes || []).join(', '); const ou = M.map((x) => x.label).slice(0, 3).join(', ');
    if (e.k === 'manquant') return { tone: 'warn', msg: `${p.nom} : annoncé NSF ${c} sans certificat, employé sur un matériel en contact avec le moût ou le vin (${ou}).`, nsf: e.k };
    if (e.k === 'absent') return { tone: 'warn', msg: `${p.nom} : introuvable dans l’annuaire NSF à la dernière vérification (${ou}).`, nsf: e.k };
    if (e.k === 'averifier' && !e.verif) return { tone: 'warn', msg: `${p.nom} : certificat NSF ${c} jamais vérifié dans l’annuaire (${ou}).`, nsf: e.k };
    return null;
  }).filter(Boolean);
}

/* ---------- synthèse (audit, tableur, impression) ---------- */
const NSF_SYNTHESE_ENTETES = ['Produit', 'Famille', 'Nature', 'Fabricant', 'Apte au contact alimentaire', 'Catégorie NSF', 'N° d’enregistrement', 'Certificat du', 'Certificat joint', 'Vérifié le', 'État', 'Matériel'];
function nsfSynthese(db, today, o) {
  const t = today || todayISO(); return produitsMaint(db).filter((p) => p.actif !== false && (!(o && o.nsf) || nsfAnnonce(p))).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')).map((p) => { const e = nsfEtat(db, p, t); const v = nsfVerif(p);
    return { p, e, cells: [p.nom, maintFamilleLib(p), p.nature ? hygLib(PMAINT_NATURES, p.nature) : '', p.fabricant || '', onLib(p.contactAlimentaire), nsfCodes(p).join(', '), nsfNumero(p), isoOK(p.nsfLe) ? fmtDate(p.nsfLe) : '', e.docs ? 'oui' : nsfAnnonce(p) ? 'NON' : '', v ? fmtDate(v.le) : '', e.k === 'sansobjet' ? 'sans classe NSF' : e.k === 'ok' ? 'en règle' : e.label, (p.equipementIds || []).map((id) => lbl(db, 'equipements', id)).filter(Boolean).join(', ')] }; });
}

/* ---------- consommables de production ---------- */
const PMAINT_NATURES_ORIGINE = PMAINT_NATURES.map((x) => x[0]); // avant toute synchronisation de la liste
const HYG_LISTES_163 = { maintNatures: PMAINT_CONSO.map((x) => x[0]) };
const MAINT_FAMILLES = [['maintenance', 'Produits de maintenance'], ['consommable', 'Consommables de production']];
const maintNatureConso = (n) => PMAINT_CONSO.some((x) => x[0] === n);
const maintFamille = (p) => (p && ['consommable', 'maintenance'].includes(p.famille) ? p.famille : p && maintNatureConso(p.nature) ? 'consommable' : 'maintenance');
const maintFamilleLib = (p) => (maintFamille(p) === 'consommable' ? 'Consommable de production' : 'Produit de maintenance');
// natures proposées pour une famille (celles ajoutées par l'exploitation : dans les deux)
const maintNaturesPour = (fam, garde) => PMAINT_NATURES.filter((x) => x[0] === garde || x[0] === 'autre' || (maintNatureConso(x[0]) ? fam === 'consommable' : fam !== 'consommable' || !PMAINT_NATURES_ORIGINE.includes(x[0])));
// nature devinée d'un consommable : mots du nom et de l'usage
function maintConsoDevine(texte) {
  const T = plier(String(texte || '')); if (!T.trim()) return '';
  const R = [[/(?:solvant|nettoyant|diluant|make-?up|additif)[^.\n]{0,40}(?:encre|jet d|marqu|imprim)|make-?up|encre[^.\n]{0,20}(?:solvant|nettoyant)/, 'encre_solvant'], [/\bencres?\b|\bink\b|ruban (?:de )?transfert thermique/, 'encre'], [/\bruban|\badhesif d.emballage|\bscotch\b/, 'ruban'],
    [/(?:colle|adhesif|glue|hot-?melt|thermofusible|caseine)[^.\n]{0,60}(?:etiquet|carton|emballage|bouteille|flacon|label)|(?:etiquet|carton)[^.\n]{0,30}\bcolle\b|colle (?:thermofusible|caseine|hot-?melt)|hot-?melt/, 'colle'],
    [/film (?:etirable|palette|retractable|plastique)|housses? (?:de )?palette|\bcoiffes?\b/, 'film']];
  const r = R.find(([re]) => re.test(T)); return r ? r[1] : '';
}
// produits et consommables qu'emploie un matériel (désignés sur leur fiche)
const equipProduitsPrevus = (db, equipId) => produitsMaint(db).filter((p) => p.actif !== false && (p.equipementIds || []).includes(equipId)).sort((a, b) => maintFamille(a).localeCompare(maintFamille(b)) || a.nom.localeCompare(b.nom, 'fr'));
