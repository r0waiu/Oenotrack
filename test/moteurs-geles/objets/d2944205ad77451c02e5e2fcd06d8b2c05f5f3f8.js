/* ============ RECHERCHE EN LIGNE PAR L'IA : CERTIFICAT NSF ET NOTICES DU MATÉRIEL (0.197.0-alpha.1) ============
   À la demande seulement (usages « nsfMaj » et « noticeMateriel », niveau 1) : le service cherche sur Internet et rend des LIENS avec leur
   source. Rien n'est enregistré ni téléchargé d'office : la personne ouvre la page, télécharge le fichier et le joint elle-même. Une adresse
   que le service n'a pas citée parmi ses sources est montrée « adresse à vérifier » (comme la veille des FT et FDS). Interface : 66v. */
const IA_NOTICE_TYPES = [['notice', 'Notice d’utilisation, d’entretien'], ['ft', 'Fiche technique'], ['conformite', 'Certificat de conformité'], ['alimentarite', 'Certificat d’aptitude au contact alimentaire (alimentarité)'], ['autre', 'Autre document']];
const IA_RL_MAX = 8;
const IA_NSF_SCHEMA = { type: 'object', properties: {
  inscrit: { type: 'string', nullable: true, enum: ['oui', 'non', 'incertain'] }, numero: { type: 'string', nullable: true, maxLength: 20 }, categories: { type: 'array', nullable: true, maxItems: 6, items: { type: 'string', maxLength: 10 } },
  produit: { type: 'string', nullable: true, maxLength: 160 }, entreprise: { type: 'string', nullable: true, maxLength: 160 }, date: { type: 'string', nullable: true, maxLength: 10 },
  url: { type: 'string', nullable: true, maxLength: 500 }, certificat: { type: 'string', nullable: true, maxLength: 500 }, remarque: { type: 'string', nullable: true, maxLength: 300 } } };
const IA_NOTICES_SCHEMA = { type: 'object', properties: {
  documents: { type: 'array', maxItems: IA_RL_MAX, items: { type: 'object', required: ['url'], properties: { type: { type: 'string', nullable: true, enum: IA_NOTICE_TYPES.map((x) => x[0]) }, titre: { type: 'string', nullable: true, maxLength: 200 },
    modele: { type: 'string', nullable: true, maxLength: 120 }, langue: { type: 'string', nullable: true, maxLength: 30 }, date: { type: 'string', nullable: true, maxLength: 10 }, url: { type: 'string', maxLength: 500 }, source: { type: 'string', nullable: true, maxLength: 200 } } } },
  remarque: { type: 'string', nullable: true, maxLength: 300 } } };
const iaRlSans = (u) => String(u || '').split('#')[0].replace(/\/+$/, '');
const iaRlVu = (S, u) => !!u && (S || []).some((s) => s && iaRlSans(s.url) === iaRlSans(u));
const iaRlLien = (u) => (iaNul(u) ? '' : lienNorm(u));

/* ---------- certificat NSF d'un produit ---------- */
function iaPromptNsfMaj(db, pid, o) {
  const p = maintProdDef(db, pid) || hygDef(db, pid); if (!p) return null; const n = nsfNumero(p); const C = nsfCodes(p); const t = (o && o.date) || todayISO();
  const system = 'Tu vérifies l’enregistrement NSF d’un produit de maintenance ou d’un consommable employé près des aliments. Sources : l’annuaire officiel NSF (nsfwhitebook.org, info.nsf.org) et le site du fabricant. Tu ne rapportes que ce que tu as lu sur une page consultée, avec son adresse exacte ; jamais un numéro, une date ni une adresse devinés. Réponds en JSON.';
  const texte = [`Produit : ${iaDonnee(p.nom, 'note')}`, `Fabricant : ${iaDonnee(p.fabricant || p.fournisseur || 'inconnu', 'note')}${p.reference ? `\nRéférence : ${iaDonnee(p.reference, 'note')}` : ''}`,
    `N° d’enregistrement NSF connu : ${n || 'aucun'} ; catégorie annoncée : ${C.length ? C.join(', ') : 'aucune'}${isoOK(p.nsfLe) ? ` ; certificat du ${p.nsfLe}` : ''}.`,
    `Cherche l’enregistrement en cours de ce produit. Rends : inscrit = « oui » s’il figure dans l’annuaire, « non » si l’annuaire consulté ne le contient pas ou plus, « incertain » sinon ; numero ; categories (codes : ${NSF_CODES.map((x) => x[0]).join(', ')}) ; produit et entreprise tels qu’ils sont écrits dans l’annuaire ; date du certificat (AAAA-MM-JJ) ; url = page de l’annuaire ou du fabricant ; certificat = adresse directe du PDF du certificat ou de la lettre d’enregistrement, s’il existe ; remarque courte. Aujourd’hui : ${t}.`].join('\n\n');
  return { system, texte, web: true, max: 2000, schema: IA_NSF_SCHEMA, nom: 'nsf_enregistrement' };
}
function iaLireNsfMaj(db, pid, v, sources) {
  const o = v && typeof v === 'object' ? v : {}; const p = maintProdDef(db, pid) || hygDef(db, pid) || {}; const inscrit = ['oui', 'non'].includes(o.inscrit) ? o.inscrit : 'incertain';
  const numero = iaNul(o.numero) ? '' : nsfNumeroNorm(o.numero); const codes = nsfCodesNorm(o.categories || []); const date = iaDateDe(o.date); const url = iaRlLien(o.url); const certificat = iaRlLien(o.certificat);
  return { inscrit: url || certificat ? inscrit : 'incertain', numero, codes, produit: iaTexte(o.produit, 160), entreprise: iaTexte(o.entreprise, 160), date, url, certificat, verifie: { url: iaRlVu(sources, url), certificat: iaRlVu(sources, certificat) }, remarque: iaTexte(o.remarque, 300),
    // ce qui changerait la fiche, si la personne le reprend
    change: { numero: !!numero && numero !== nsfNumero(p), codes: codes.length > 0 && codes.join() !== nsfCodesNorm(nsfCodes(p)).join(), date: !!date && date !== (p.nsfLe || '') && (!isoOK(p.nsfLe) || date > p.nsfLe) }, trouve: !!(url || certificat || numero) };
}
// reprise dans la fiche, champ par champ, après lecture de la source (jamais la date de vérification : elle se note avec « ✓ Trouvé aujourd'hui »)
function nsfReprendre(db, pid, s, uid) {
  const p = maintProdDef(db, pid) || hygDef(db, pid); if (!p) return fail('Produit introuvable.'); let n = 0;
  if (s && s.numero) { const x = nsfNumeroNorm(s.numero); if (x && x !== p.nsfNumero) { p.nsfNumero = x; n += 1; } }
  if (s && s.codes && s.codes.length) { const C = nsfCodesNorm(s.codes); if (C.length) { p.nsfCodes = C; n += 1; } }
  if (s && isoValide(String(s.date || '')) && s.date <= todayISO()) { p.nsfLe = s.date; n += 1; }
  if (!n) return fail('Rien à reprendre.'); p.modifLe = todayISO(); p.modifPar = uid || p.modifPar || ''; return okr({ n });
}

/* ---------- notices d'un matériel ---------- */
// la marque ou le modèle suffit ; le nom donné au matériel dans la cave ne part jamais
const noticeRechercheOk = (e) => !!e && !!(String(e.marque || '').trim() || String(e.modele || '').trim());
function iaPromptNotices(db, eqId, o) {
  const e = equipementsDe(db).find((x) => x.id === eqId); if (!noticeRechercheOk(e)) return null; const t = (o && o.date) || todayISO();
  const system = 'Tu cherches sur Internet les documents d’un matériel de cave (vinification, embouteillage) : notice d’utilisation et d’entretien d’abord, puis fiche technique, déclaration de conformité, aptitude au contact alimentaire. Sources : site du fabricant, puis de ses distributeurs. Tu ne rapportes que des adresses réellement trouvées et consultées, jamais devinées ; tu écartes les pages payantes et les documents d’un autre modèle. Réponds en JSON.';
  const texte = [`Type de matériel : ${hygLib(EQUIP_CATEGORIES, equipCategorie(e))}`, `Marque : ${iaDonnee(e.marque || 'inconnue', 'note')}`, `Modèle : ${iaDonnee(e.modele || 'inconnu', 'note')}${e.annee ? `\nMise en service : ${String(e.annee).slice(0, 10)}` : ''}`,
    `Au plus ${IA_RL_MAX} documents, le français d’abord. Pour chacun : type (${IA_NOTICE_TYPES.map((x) => `${x[0]} = ${x[1]}`).join(' ; ')}), titre, modele = modèle écrit dans le document, langue, date (AAAA-MM-JJ) si elle est écrite, url = adresse exacte du PDF ou de la page, source = nom du site. Rien de sûr : liste vide et une remarque. Aujourd’hui : ${t}.`].join('\n\n');
  return { system, texte, web: true, max: 2500, schema: IA_NOTICES_SCHEMA, nom: 'notices_materiel' };
}
function iaLireNotices(v, sources) {
  const vus = new Set(); const out = [];
  (v && Array.isArray(v.documents) ? v.documents : []).forEach((x) => {
    if (!x || typeof x !== 'object') return; const url = iaRlLien(x.url); if (!url || vus.has(iaRlSans(url)) || out.length >= IA_RL_MAX) return; vus.add(iaRlSans(url));
    out.push({ type: IA_NOTICE_TYPES.some((y) => y[0] === x.type) ? x.type : 'autre', titre: iaTexte(x.titre, 200), modele: iaTexte(x.modele, 120), langue: iaTexte(x.langue, 30), date: iaDateDe(x.date), url, source: iaTexte(x.source, 200), verifie: iaRlVu(sources, url) });
  });
  const rang = (x) => IA_NOTICE_TYPES.findIndex((y) => y[0] === x.type); out.sort((a, b) => rang(a) - rang(b)); return { documents: out, remarque: iaTexte(v && v.remarque, 300) };
}
