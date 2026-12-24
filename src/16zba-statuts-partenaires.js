/* Œnotrack 0.185.0-alpha.1 — statut, SIRET et n° de TVA des partenaires.
   - apporteurs[].statutPro (PARTENAIRE_STATUTS) : statuts champenois (proposés avec la Champagne) et statuts généraux ;
   - apporteurs[].siret : 14 chiffres, clé de Luhn contrôlée (établissements de La Poste : somme des chiffres multiple de 5) ;
   - n° de TVA : même donnée que les titres de mouvement (apporteurs[].titre.tva), clé contrôlée pour un n° français ;
   repris par les contrats d'achat (formulaire, export, relevé d'apports), les titres de mouvement (n° de TVA), les relevés de compte et la fin
   de tirage de l'AIDAC (tirage à façon : récoltant ou négociant). */
const PARTENAIRE_STATUTS = [
  { id: 'rm', court: 'RM', label: 'Récoltant-manipulant (RM)', champagne: true, facon: 'recoltant' }, { id: 'rc', court: 'RC', label: 'Récoltant-coopérateur (RC)', champagne: true, facon: 'recoltant' },
  { id: 'sr', court: 'SR', label: 'Société de récoltants (SR)', champagne: true, facon: 'recoltant' }, { id: 'nm', court: 'NM', label: 'Négociant-manipulant (NM)', champagne: true, facon: 'negociant' },
  { id: 'cm', court: 'CM', label: 'Coopérative de manipulation (CM)', champagne: true }, { id: 'nd', court: 'ND', label: 'Négociant-distributeur (ND)', champagne: true, facon: 'negociant' },
  { id: 'ma', court: 'MA', label: 'Marque d’acheteur (MA)', champagne: true },
  { id: 'recoltant', label: 'Récoltant', facon: 'recoltant' }, { id: 'negociant', label: 'Négociant', facon: 'negociant' }, { id: 'negociant_vinificateur', label: 'Négociant vinificateur', facon: 'negociant' }, { id: 'cooperative', label: 'Cave coopérative' }, { id: 'union', label: 'Union de coopératives' },
  { id: 'courtier', label: 'Courtier' }, { id: 'prestataire', label: 'Prestataire' }, { id: 'distillateur', label: 'Distillateur' }, { id: 'autre', label: 'Autre' }];
const partenaireStatutDe = (p) => (p && p.statutPro ? PARTENAIRE_STATUTS.find((x) => x.id === p.statutPro) || null : null);
const partenaireStatutLabel = (p) => (partenaireStatutDe(p) || { label: '' }).label;
const partenaireStatutCourt = (p) => { const s = partenaireStatutDe(p); return s ? s.court || s.label : ''; };
const partenaireFacon = (p) => (partenaireStatutDe(p) || {}).facon || '';
// statuts proposés : ceux de la Champagne si elle fait partie du Vignoble, ou s'il est déjà choisi
const partenaireStatutsProposes = (db, garder) => { const ch = profilAChampagne(db); return PARTENAIRE_STATUTS.filter((x) => !x.champagne || ch || x.id === garder); };
const luhnOk = (t) => [...t].reverse().reduce((s, c, i) => { const d = Number(c) * (i % 2 ? 2 : 1); return s + (d > 9 ? d - 9 : d); }, 0) % 10 === 0;
const siretChiffres = (v) => String(v == null ? '' : v).replace(/[\s.\u00a0\u202f-]/g, '');
const siretTexte = (v) => { const t = siretChiffres(v); return /^\d{14}$/.test(t) ? `${t.slice(0, 3)} ${t.slice(3, 6)} ${t.slice(6, 9)} ${t.slice(9)}` : t; };
// '' : correct (ou vide) ; sinon le message
function siretErreur(v) {
  const t = siretChiffres(v); if (!t) return ''; if (!/^\d{14}$/.test(t)) return 'SIRET : 14 chiffres attendus.';
  if (t.startsWith('356000000') ? sum([...t], Number) % 5 === 0 : luhnOk(t) && luhnOk(t.slice(0, 9))) return ''; return 'SIRET : la clé de contrôle est fausse, vérifiez les chiffres.';
}
const tvaNorm = (v) => String(v == null ? '' : v).toUpperCase().replace(/[\s.\u00a0\u202f-]/g, '');
function tvaErreur(v) {
  const t = tvaNorm(v); if (!t) return ''; if (!/^[A-Z]{2}[A-Z0-9+*]{2,12}$/.test(t)) return 'N° de TVA : deux lettres du pays puis 2 à 12 caractères (ex. FR 12 345678901).';
  if (!t.startsWith('FR')) return ''; if (!/^FR[A-Z0-9]{2}\d{9}$/.test(t)) return 'N° de TVA français : FR, deux caractères puis les 9 chiffres du SIREN.';
  const k = t.slice(2, 4); if (/^\d\d$/.test(k) && Number(k) !== (12 + 3 * (Number(t.slice(4)) % 97)) % 97) return 'N° de TVA : la clé de contrôle est fausse, vérifiez les chiffres.'; return '';
}
// n° de TVA français d'après le SIRET ('' si le SIRET est incomplet ou faux)
const tvaDeSiret = (v) => { const t = siretChiffres(v); if (!t || siretErreur(t)) return ''; const n = t.slice(0, 9); return `FR${String((12 + 3 * (Number(n) % 97)) % 97).padStart(2, '0')}${n}`; };
const tvaSiretDiffere = (siret, tva) => { const s = siretChiffres(siret); const t = tvaNorm(tva); return /^\d{14}$/.test(s) && /^FR..\d{9}$/.test(t) && t.slice(4) !== s.slice(0, 9); };
const partenaireSiret = (p) => siretTexte((p || {}).siret);
const partenaireTva = (p) => tvaNorm(((p || {}).titre || {}).tva);
const partenaireSiretPris = (db, v, sauf) => { const t = siretChiffres(v); return t ? ((db && db.apporteurs) || []).find((a) => a && a.id !== sauf && siretChiffres(a.siret) === t) || null : null; };
// saisie : { patch } | { msg, champ } ; un champ absent est gardé
function partenaireStatutNorm(s, ex) {
  const patch = {};
  if (s.statutPro !== undefined) { const v = String(s.statutPro || ''); if (v && !PARTENAIRE_STATUTS.some((x) => x.id === v) && !(ex && ex.statutPro === v)) return { msg: 'Statut inconnu.', champ: 'statutPro' }; if (v || (ex && ex.statutPro)) patch.statutPro = v; }
  if (s.siret !== undefined) { const t = siretChiffres(s.siret); const e = t !== siretChiffres(ex && ex.siret) ? siretErreur(t) : ''; if (e) return { msg: e, champ: 'siret' }; if (t || (ex && ex.siret)) patch.siret = t; }
  if (s.tva !== undefined) { const t = tvaNorm(s.tva); const av = partenaireTva(ex); if (t !== av) { const e = tvaErreur(t); if (e) return { msg: e, champ: 'tva' }; patch.titre = { ...((ex && ex.titre) || {}), tva: t }; } }
  return { patch };
}
