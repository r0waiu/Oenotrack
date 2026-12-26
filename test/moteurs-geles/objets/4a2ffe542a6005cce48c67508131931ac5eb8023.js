/* ============ INFORMATIONS LÉGALES (0.21.0-alpha.1) : mentions légales, confidentialité, CGU, code source & licence, réglementation ============
   Les mentions concernent le SITE où Œnotrack est mis en ligne (éditeur, hébergeur, contact) : elles sont lues dans config.json
   (rubrique « mentions », déposé à côté d'index.html ; celles du site officiel y seront mises à sa mise en ligne, chaque copie
   mise en ligne par quelqu'un d'autre y met les siennes). Plus de réglage dans les Paramètres (retiré en 0.22.0-alpha.1). Rien dans la base.
   0.82.0-alpha.1 : Œnotrack est sous licence d'utilisation « tous droits réservés » (LICENCE.txt, gratuit pour tous, ni réutilisation, ni
   modification, ni redistribution ; contributions avec cession de droits, CLA.md) ; versions jusqu'à 0.81.0-alpha.1 sous GNU AGPL v3 ou ultérieure. */
// 0.203.0-alpha.1 (audit L7-04) : date de la dernière modification réelle de chaque texte (68l-legal.jsx), avec l'empreinte du texte ce jour-là —
// après une retouche : node tools/textes-legaux.cjs --dater (un essai du moteur refuse un texte changé sans nouvelle date)
const LEGAL_TEXTES = {
  mentions: { maj: '2026-12-06', empreinte: '371dcf0e1131bbcc' },
  confidentialite: { maj: '2026-12-24', empreinte: 'bde3c10deefe7d7e' },
  cgu: { maj: '2026-12-25', empreinte: '33ad6ea088157ca1' },
  licence: { maj: '2026-12-06', empreinte: 'd7de5a44cecc29f1' },
  reglementation: { maj: '2026-12-03', empreinte: '065f38f83d3d3067' },
};
const LEGAL_DATE = Object.values(LEGAL_TEXTES).map((x) => x.maj).sort().pop(); // le plus récent des textes
// date affichée au bas d'un texte : la sienne, ou celle des mentions du site (config.json) si elle est plus récente
const legalMaj = (m, id) => { const d = (LEGAL_TEXTES[id] || {}).maj || LEGAL_DATE; return m && m.maj && m.maj > d ? m.maj : d; };
const OENOTRACK_AUTEUR = 'Romain Gréfils'; // titulaire des droits sur le code (0.94.0-alpha.2 : nommé) ; vide : « l'auteur d'Œnotrack »
const OENOTRACK_DEPOT = 'https://github.com/r0waiu/Oenotrack'; // dépôt officiel du code source (GitHub, depuis 0.24.0-alpha.1)
const OENOTRACK_SITE = 'https://oenotrack.pages.dev'; // site officiel (0.23.0-alpha.1 ; adresse en ligne depuis 0.47.0-alpha.3, déclarée chez Google, Microsoft et Dropbox)
const siteOfficielIci = (hote) => /(^|\.)oenotrack\.(pages\.dev|fr)$/i.test(String(hote || '')); // oenotrack.fr : nom de domaine réservé
/* page d'accueil (0.23.0-alpha.1) : présentation d'Œnotrack à la toute première ouverture sur un appareil, jusqu'à ce qu'on entre dans
   l'application ; plus jamais ensuite. Marque gardée dans ce navigateur (« a-voir » puis « vu »), jamais dans la base.
   marque : valeur enregistrée ; base : une base Œnotrack existait déjà à l'ouverture (personne qui utilisait déjà Œnotrack ici) ;
   recherche : location.search (retour d'une connexion Microsoft ou Dropbox : on était déjà entré dans l'application). */
const ACCUEIL_KEY = 'oenotrack-accueil';
function accueilDecision({ marque, base, recherche } = {}) {
  if (marque === 'vu') return { montrer: false, marque: 'vu' };
  if (/[?&](code|error|state)=/.test(String(recherche || ''))) return { montrer: false, marque: 'vu' };
  if (marque === 'a-voir') return { montrer: true, marque: 'a-voir' };
  return base ? { montrer: false, marque: 'vu' } : { montrer: true, marque: 'a-voir' };
}
const LEGAL_ONGLETS = [['mentions', 'Mentions légales', 'mentions-legales'], ['confidentialite', 'Confidentialité', 'confidentialite'], ['cgu', 'CGU', 'cgu'], ['licence', 'Code source & licence', 'licence'], ['reglementation', 'Réglementation', 'reglementation']];
const legalOngletDeHash = (h) => { const x = String(h || '').replace(/^#\/?/, '').toLowerCase(); const o = LEGAL_ONGLETS.find((t) => t[2] === x || t[0] === x); return o ? o[0] : ''; };
// hébergeurs courants (coordonnées relevées sur leurs propres mentions légales, novembre 2026)
const HEBERGEURS = [
  { id: 'ovh', court: 'OVHcloud', nom: 'OVH SAS (OVHcloud)', details: 'SAS au capital de 50 000 000 € · RCS Lille Métropole 424 761 419', adresse: '2 rue Kellermann, 59100 Roubaix, France', tel: '+33 9 72 10 10 07', web: 'https://www.ovhcloud.com', ue: true },
  { id: 'o2switch', court: 'o2switch', nom: 'o2switch', details: 'SARL au capital de 100 000 € · RCS Clermont-Ferrand', adresse: 'Chemin des Pardiaux, 63000 Clermont-Ferrand, France', tel: '+33 4 44 44 60 40', web: 'https://www.o2switch.fr', ue: true },
  { id: 'scaleway', court: 'Scaleway', nom: 'Scaleway SAS', details: 'SAS au capital de 214 410,50 € · RCS Paris 433 115 904', adresse: '8 rue de la Ville l’Évêque, 75008 Paris, France', tel: '', web: 'https://www.scaleway.com', ue: true },
  { id: 'netlify', court: 'Netlify', nom: 'Netlify, Inc.', details: '', adresse: '101 2nd Street, San Francisco, CA 94105, États-Unis', tel: '', web: 'https://www.netlify.com', ue: false },
  { id: 'github', court: 'GitHub Pages', nom: 'GitHub, Inc. (GitHub Pages)', details: '', adresse: '88 Colin P. Kelly Jr. Street, San Francisco, CA 94107, États-Unis', tel: '', web: 'https://pages.github.com', ue: false },
  { id: 'cloudflare', court: 'Cloudflare Pages', nom: 'Cloudflare, Inc. (Cloudflare Pages)', details: '', adresse: '101 Townsend Street, San Francisco, CA 94107, États-Unis', tel: '', web: 'https://pages.cloudflare.com', ue: false }, // 0.47.0-alpha.3 : hébergeur du site officiel
];
const MENTIONS_STATUTS = [['particulier', 'Particulier, à titre non professionnel'], ['pro', 'Professionnel (entreprise individuelle ou société)'], ['association', 'Association']];
const mentionsVides = () => ({ editeur: { statut: 'particulier', nom: '', email: '', adresse: '', tel: '', immatriculation: '', directeur: '' }, hebergeur: { id: '', nom: '', details: '', adresse: '', tel: '', web: '' }, site: '', depot: '', maj: '' });
const mailOk = (s) => /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i.test(String(s || '').trim());
// nettoyage : textes bornés, adresses web et e-mail vérifiées (une valeur invalide est ignorée)
function mentionsNettoyer(m0) {
  const m = m0 && typeof m0 === 'object' ? m0 : {}; const e = m.editeur && typeof m.editeur === 'object' ? m.editeur : {}; const h = m.hebergeur && typeof m.hebergeur === 'object' ? m.hebergeur : {};
  const t = (v, n) => (typeof v === 'string' || typeof v === 'number' ? String(v).replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const statut = MENTIONS_STATUTS.some((s) => s[0] === e.statut) ? e.statut : '';
  return { editeur: { statut, nom: t(e.nom, 120), email: mailOk(e.email) ? t(e.email, 120) : '', adresse: t(e.adresse, 200), tel: t(e.tel, 40), immatriculation: t(e.immatriculation, 160), directeur: t(e.directeur, 120) },
    hebergeur: { id: HEBERGEURS.some((x) => x.id === h.id) ? h.id : h.id === 'autre' ? 'autre' : '', nom: t(h.nom, 120), details: t(h.details, 200), adresse: t(h.adresse, 200), tel: t(h.tel, 40), web: lienNorm(h.web) },
    site: lienNorm(m.site), depot: lienNorm(m.depot), maj: isoOK(m.maj) ? m.maj : '' };
}
// fusion : chaque source ne remplace que les champs qu'elle renseigne (la première l'emporte)
function mentionsFusion(...sources) {
  const out = mentionsVides(); const S = sources.map(mentionsNettoyer);
  const pick = (f) => { for (const s of S) { const v = f(s); if (v) return v; } return ''; };
  // l'éditeur et l'hébergeur viennent chacun d'une seule source (jamais le nom de l'un avec l'e-mail d'un autre)
  const se = S.find((s) => s.editeur.nom || s.editeur.email || s.editeur.adresse); if (se) out.editeur = { ...out.editeur, ...se.editeur, statut: se.editeur.statut || 'particulier' };
  const sh = S.find((s) => s.hebergeur.nom || s.hebergeur.id); if (sh) out.hebergeur = { ...out.hebergeur, ...sh.hebergeur };
  if (out.hebergeur.id && out.hebergeur.id !== 'autre' && !out.hebergeur.nom) { const H = HEBERGEURS.find((x) => x.id === out.hebergeur.id); if (H) out.hebergeur = { ...H }; }
  ['site', 'depot', 'maj'].forEach((k) => { out[k] = pick((s) => s[k]); });
  return out;
}
const mentionsHebergeur = (id) => { const H = HEBERGEURS.find((x) => x.id === id); return H ? { id: H.id, nom: H.nom, details: H.details, adresse: H.adresse, tel: H.tel, web: H.web } : { id: 'autre', nom: '', details: '', adresse: '', tel: '', web: '' }; };
const mentionsHorsUE = (m) => { const H = HEBERGEURS.find((x) => x.id === (m && m.hebergeur && m.hebergeur.id)); return H ? !H.ue : false; };
// ce qui manque pour des mentions légales complètes (loi pour la confiance dans l'économie numérique, art. 1-1)
function mentionsManquantes(m0) {
  const m = mentionsNettoyer(m0); const e = m.editeur; const L = [];
  if (!m.hebergeur.nom) L.push('nom de l’hébergeur'); if (!m.hebergeur.adresse) L.push('adresse de l’hébergeur');
  if (e.statut !== 'particulier') {
    if (!e.nom) L.push(e.statut === 'association' ? 'nom de l’association' : 'nom ou raison sociale de l’éditeur'); if (!e.adresse) L.push(e.statut === 'association' ? 'adresse du siège' : 'adresse de l’éditeur');
    if (e.statut === 'pro' && !e.tel) L.push('téléphone de l’éditeur'); if (e.statut === 'pro' && !m.hebergeur.tel) L.push('téléphone de l’hébergeur');
  }
  return L;
}
const mentionsConseils = (m0) => { const m = mentionsNettoyer(m0); const L = []; if (!m.editeur.email) L.push('une adresse e-mail de contact (demandes RGPD, signalements)'); if (!m.depot && !OENOTRACK_DEPOT) L.push('l’adresse du dépôt du code source'); return L; };
const legalAuteur = () => OENOTRACK_AUTEUR || 'l’auteur d’Œnotrack';
// composants d'autres auteurs utilisés par Œnotrack, et leur licence
const COMPOSANTS_TIERS = [
  { nom: 'React et React DOM 18.3', role: 'interface', auteur: 'Meta Platforms, Inc.', licence: 'MIT', web: 'https://react.dev' },
  { nom: 'Tailwind CSS 3.4', role: 'mise en forme', auteur: 'Tailwind Labs, Inc.', licence: 'MIT', web: 'https://tailwindcss.com' },
  { nom: 'SheetJS Community Edition (xlsx) 0.18', role: 'exports Excel', auteur: 'SheetJS LLC', licence: 'Apache 2.0', web: 'https://sheetjs.com' },
  { nom: 'PDF.js 6.2', role: 'lecture des PDF', auteur: 'Mozilla et contributeurs', licence: 'Apache 2.0', web: 'https://mozilla.github.io/pdf.js/' },
  { nom: 'pdf-lib 1.17', role: 'fabrication des PDF', auteur: 'Andrew Dillon et contributeurs', licence: 'MIT', web: 'https://pdf-lib.js.org' },
  { nom: 'MapLibre GL JS 4.7', role: 'carte du cadastre', auteur: 'MapLibre et contributeurs', licence: 'BSD-3-Clause', web: 'https://maplibre.org' },
  { nom: 'Plan cadastral informatisé (fichiers Etalab)', role: 'carte du cadastre (données téléchargées à la demande)', auteur: 'DGFiP / Etalab', licence: 'Licence Ouverte 2.0', web: 'https://cadastre.data.gouv.fr' },
  { nom: 'Aires parcellaires des AOC viticoles', role: 'appellations proposées (indicatives)', auteur: 'INAO, diffusion IGN (Géoplateforme)', licence: 'Licence Ouverte 2.0', web: 'https://geoservices.ign.fr' },
  { nom: 'Plan IGN et photographies aériennes', role: 'fond de carte (si activé)', auteur: 'IGN', licence: 'Licence Ouverte 2.0', web: 'https://geoservices.ign.fr' },
  { nom: 'Tesseract.js 5.1 et Tesseract OCR', role: 'lecture des scans et photos', auteur: 'Projet Naptha ; Google et contributeurs', licence: 'Apache 2.0', web: 'https://tesseract.projectnaptha.com' },
  { nom: 'Polices Barlow, Lato, Inter, Lora, Manrope, IBM Plex, DM Sans, Playfair Display, Source Sans 3, Space Grotesk…', role: 'typographie', auteur: 'leurs auteurs (Google Fonts ; copies Fontsource embarquées dans Œnotrack en ligne)', licence: 'SIL Open Font License 1.1', web: 'https://fonts.google.com' },
];
// services tiers sollicités au chargement de la page (adresse IP et navigateur transmis) — à citer dans la politique de confidentialité
const SERVICES_CHARGEMENT = [
  // 0.38.0-alpha.1 : Œnotrack en ligne n'en sollicite plus aucun (bibliothèques et polices embarquées) ; liste valable pour le fichier seul
  { nom: 'Google Fonts', societe: 'Google', quoi: 'polices de caractères', quand: 'à l’ouverture' },
  { nom: 'jsDelivr', societe: 'jsDelivr (réseau de diffusion)', quoi: 'bibliothèque React à l’ouverture ; SheetJS, lecture des PDF, des scans et fabrication des PDF', quand: 'à la première utilisation de ces fonctions' },
];
