/* ============ IMPORT EN NOMBRE : PARTENAIRES, PARCELLES, CONTENANTS (0.200.0-alpha.1) ============
   Reprise des fiches depuis un tableur (choix validé « import en nombre, avec une revue à cocher avant d'enregistrer »). Sans interface, sans
   réseau, sans IA ; rien n'est gardé dans la base en dehors des fiches elles-mêmes (aucun champ nouveau).
   1. impFeuille / impCsv : cellules d'une feuille → lignes de textes ; impEntete : ligne des titres ; impColonnes : colonnes reconnues ;
   2. impAnalyser(db, sorte, lignes, corr) → une ligne par fiche : nouvelle | complete | identique | refusee, champ par champ (avant → après) ;
      corr = { entete, cols { champ: rang | -1 }, unites { surface: a | ha, capacite: L | hL }, defauts { roles, adhesion, cruId, siteId, type,
      matiere }, choix { [clé d'un élément inconnu]: 'creer' | 'vide' | 'id:<id>' } } ; un élément inconnu n'est jamais créé sans ce choix ;
   3. impEnregistrer : tout ou rien, par apporteurSave, parcelleSave, contSave… ; réimporter le même fichier ne crée rien.
   Une cellule vide n'efface jamais rien ; une valeur déjà saisie n'est remplacée que si le champ est coché. */
const IMP_SORTES = ['partenaires', 'parcelles', 'contenants'];
const IMP_LIGNES_MAX = 2000;
const IMP_COLS_MAX = 80;
// champs : id, libellé (= titre du modèle de tableur), mots (titres reconnus, sans accents ni mots de liaison), exemple fictif
const IMP_CHAMPS = {
  partenaires: [
    { id: 'nom', label: 'Nom', oblig: true, ex: 'EARL des Trois Clos (fictif)', mots: 'nom|raison sociale|nom exploitation|nom raison sociale|denomination|adherent|nom adherent|associe|nom associe|societaire|apporteur|nom apporteur|livreur|nom livreur|partenaire|viticulteur|exploitant|nom vendeur|vendeur|fournisseur|client|name|company|grower|member|supplier' },
    { id: 'prenom', label: 'Prénom', ex: '', mots: 'prenom|first name' },
    { id: 'roles', label: 'Rôles', ex: 'Apporteur, associé', mots: 'role|roles|type|type partenaire|categorie|qualite|role partenaire' },
    { id: 'numInterne', label: 'N° interne', ex: 'P001', mots: 'n interne|n partenaire|code|code interne|code client|code partenaire|code apporteur|code tiers|n client|n tiers|n apporteur|matricule|reference|ref|id|n' },
    { id: 'associeNum', label: 'N° d’associé', ex: '101', mots: 'n associe|n adherent|n societaire|n cooperateur|code adherent|code associe|n inscription|n adhesion|member n' },
    { id: 'adhesion', label: 'Date d’adhésion', ex: '01/08/2015', mots: 'date adhesion|adhesion|entree|date entree|date inscription|member since' },
    { id: 'statutPro', label: 'Statut', ex: 'RC', mots: 'statut|statut professionnel|statut champenois' },
    { id: 'ident', label: 'N° EVV (CVI)', ex: '5100000001', mots: 'n evv|evv|n cvi|cvi|n evv cvi|identifiant officiel|identifiant|n recoltant|n civc' },
    { id: 'siret', label: 'SIRET', ex: '', mots: 'siret|n siret' },
    { id: 'tva', label: 'N° de TVA', ex: '', mots: 'tva|n tva|tva intracommunautaire|n tva intracommunautaire|vat|vat n' },
    { id: 'adresse', label: 'Adresse', ex: '12 rue des Vignes', mots: 'adresse|rue|adresse postale|adresse 1|voie|address|street' },
    { id: 'cp', label: 'Code postal', ex: '51160', mots: 'code postal|cp|postal code|zip|postcode' },
    { id: 'commune', label: 'Commune', ex: 'Ay', mots: 'commune|ville|localite|city|town|village' },
    { id: 'telephone', label: 'Téléphone', ex: '03 00 00 00 00', mots: 'telephone|tel|portable|mobile|gsm|telephone fixe|telephone portable|telephone mobile|tel portable|tel fixe|contact|phone' },
    { id: 'courriel', label: 'Courriel', ex: 'contact@exemple.invalid', mots: 'courriel|mail|email|e mail|adresse mail|adresse email|adresse e mail|messagerie' },
    { id: 'notes', label: 'Notes', ex: '', mots: 'note|notes|remarque|remarques|commentaire|commentaires|observation|observations|comments' },
  ],
  parcelles: [
    { id: 'nom', label: 'Parcelle', oblig: true, ex: 'Les Hauts Clos', mots: 'parcelle|nom|nom parcelle|designation|libelle|plot|vineyard|block|n parcelle culturale' },
    { id: 'proprio', label: 'Exploitant', ex: 'EARL des Trois Clos (fictif)', mots: 'exploitant|nom exploitant|proprietaire|nom proprietaire|apporteur|nom apporteur|adherent|nom adherent|associe|nom associe|vendeur|nom vendeur|livreur|partenaire|viticulteur|raison sociale|grower|owner|member' },
    { id: 'proprioNum', label: 'N° de l’exploitant', ex: '101', mots: 'n exploitant|n adherent|n associe|n apporteur|n proprietaire|n partenaire|n interne|code adherent|code apporteur|code associe|code exploitant|code partenaire|n societaire' },
    { id: 'commune', label: 'Commune', ex: 'Ay', mots: 'commune|cru|village|nom commune|commune cru|cru village|localite|ville|town' },
    { id: 'lieuDit', label: 'Lieu-dit', ex: '', mots: 'lieu dit|lieudit|lieux dits' },
    { id: 'cepages', label: 'Cépage', ex: 'Pinot noir', mots: 'cepage|cepages|variete|varietes|encepagement|variety|grape' },
    { id: 'surface', label: 'Surface (ha)', court: 'Surface', ex: '0,3520', mots: 'surface|superficie|contenance|surface plantee|superficie plantee|surface parcelle|area' },
    { id: 'cadastre', label: 'Référence cadastrale', ex: 'AB 12', mots: 'reference cadastrale|cadastre|ref cadastrale|references cadastrales|parcelle cadastrale|n cadastral|n cadastre|section numero|section n' },
    { id: 'cadSection', label: 'Section cadastrale', ex: '', mots: 'section|section cadastrale' },
    { id: 'cadNumero', label: 'N° de plan cadastral', ex: '', mots: 'n plan|n parcelle|plan|n parcelle cadastrale|n' },
    { id: 'appellation', label: 'Appellation', ex: 'Champagne', mots: 'appellation|aoc|aop|igp|denomination' },
    { id: 'annee', label: 'Année de plantation', ex: '1998', mots: 'annee plantation|plantation|annee|plante|annee plante|date plantation|campagne plantation|planted' },
    { id: 'faireValoir', label: 'Faire-valoir', ex: 'Fermage', mots: 'faire valoir|mode faire valoir|mode exploitation|tenure' },
    { id: 'bailleur', label: 'Bailleur', ex: '', mots: 'bailleur|nom bailleur|landlord' },
    { id: 'notes', label: 'Notes', ex: '', mots: 'note|notes|remarque|remarques|commentaire|commentaires|observation|observations|comments' },
  ],
  contenants: [
    { id: 'nom', label: 'Nom', oblig: true, ex: 'Cuve d’exemple', mots: 'nom|contenant|cuve|nom cuve|nom contenant|designation|libelle|recipient|name|tank|vessel' },
    { id: 'numero', label: 'N°', ex: '', mots: 'n|n cuve|n contenant|n fut|n recipient|repere|code|reference|ref|id|tank n' },
    { id: 'type', label: 'Type', ex: 'Cuve', mots: 'type|type contenant|type cuve|nature|forme|categorie' },
    { id: 'matiere', label: 'Matière', ex: 'Inox', mots: 'matiere|materiau|matiere cuve|material' },
    { id: 'capacite', label: 'Capacité (hL)', court: 'Capacité', oblig: true, ex: '125', mots: 'capacite|volume|contenance|capacite utile|volume utile|volume maximal|volume total|capacite totale|jauge|capacity' },
    { id: 'site', label: 'Site', ex: 'Site principal', mots: 'site|cuverie|batiment|chai|lieu|location' },
    { id: 'zone', label: 'Zone', ex: '', mots: 'zone|rangee|travee|emplacement|allee|salle' },
    { id: 'annee', label: 'Année de fabrication', ex: '2015', mots: 'annee|annee fabrication|annee achat|mise service|annee mise service|year' },
    { id: 'fabricant', label: 'Fabricant', ex: '', mots: 'fabricant|constructeur|tonnelier|marque|cuvier|maker' },
    { id: 'notes', label: 'Notes', ex: '', mots: 'note|notes|remarque|remarques|commentaire|commentaires|observation|observations|comments' },
  ],
};
const impChampDef = (sorte, id) => (IMP_CHAMPS[sorte] || []).find((c) => c.id === id) || null;

/* ---------- lecture des cellules ---------- */
const IMP_MOIS_RE = /jan|f[ée]v|feb|mar|avr|apr|mai|may|jui|jun|jul|ao[uû]|aug|sep|oct|nov|d[ée]c/i;
// cellule de tableur { t, v, w } → texte sûr : nombre exact, code à zéros de tête gardé, date en ISO, n° long jamais en « 1,2E+13 »
function impCellule(c) {
  if (c === null || c === undefined) return ''; if (typeof c !== 'object') return String(c).trim();
  if (c.v === null || c.v === undefined || c.t === 'e') return ''; if (c.t === 'b') return c.v ? 'oui' : 'non';
  if (c.v instanceof Date) return Number.isNaN(c.v.getTime()) ? '' : c.v.toISOString().slice(0, 10);
  if (typeof c.v !== 'number') return String(c.v).replace(/[\u00a0\u202f]/g, ' ').trim();
  const w = String(c.w || '').trim();
  if (c.v > 0 && c.v < 80000 && (/^\d{1,4}[/.-]\d{1,2}[/.-]\d{1,4}\b/.test(w) || (/\d/.test(w) && /[a-zéû]{3,}/i.test(w) && IMP_MOIS_RE.test(w)))) return new Date(Date.UTC(1899, 11, 30) + Math.floor(c.v) * 86400000).toISOString().slice(0, 10);
  if (/^0\d+$/.test(w)) return w;
  const n = String(Number(c.v.toPrecision(14))); const u = w.match(/(ha|ares?|a|hl|m[²2³3]|l|litres?)$/i); return u && !/e/i.test(n) ? `${n} ${u[1]}` : n;
}
// feuille SheetJS → { lignes: [[texte]], tronque } : seules les cellules présentes sont lues (une feuille mise en forme jusqu'en bas reste légère)
function impFeuille(ws) {
  const M = []; let tronque = false;
  Object.keys(ws || {}).forEach((k) => { const m = k.match(/^([A-Z]{1,3})(\d+)$/); if (!m) return; const r = Number(m[2]) - 1; let c = 0; for (const x of m[1]) c = c * 26 + x.charCodeAt(0) - 64; c -= 1;
    const t = impCellule(ws[k]); if (!t) return; if (r > IMP_LIGNES_MAX + 60 || c >= IMP_COLS_MAX) { if (r > IMP_LIGNES_MAX + 60) tronque = true; return; } (M[r] || (M[r] = []))[c] = t; });
  return { lignes: impRegulier(M), tronque };
}
function impRegulier(M) { let n = 0; for (let i = 0; i < M.length; i += 1) n = Math.max(n, (M[i] || []).length); return Array.from({ length: M.length }, (_, i) => Array.from({ length: n }, (_x, j) => (M[i] && M[i][j]) || '')); }
// texte d'un CSV ou de cellules collées : séparateur reconnu (tabulation, point-virgule, virgule, barre), guillemets
function impCsv(texte) {
  const T = String(texte || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); const tete = T.split('\n').filter((l) => l.trim()).slice(0, 12);
  const compte = (s) => tete.map((l) => l.replace(/"[^"]*"/g, '').split(s).length - 1); const note = (s) => { const L = compte(s); return L.filter((x) => x > 0).length * 1000 + Math.min(...(L.length ? L : [0])) * 10 + sum(L, (x) => x); };
  const sep = ['\t', ';', '|', ','].map((s) => ({ s, k: note(s) })).sort((a, b) => b.k - a.k)[0]; const S = sep.k > 0 ? sep.s : '\t';
  const M = []; let l = []; let v = ''; let g = false; let tronque = false;
  const cel = () => { if (l.length < IMP_COLS_MAX) l.push(v.replace(/[\u00a0\u202f]/g, ' ').trim()); v = ''; };
  for (let i = 0; i < T.length; i += 1) { const ch = T[i];
    if (g) { if (ch === '"') { if (T[i + 1] === '"') { v += '"'; i += 1; } else g = false; } else v += ch; continue; }
    if (ch === '"' && !v.trim()) { g = true; v = ''; } else if (ch === S) cel(); else if (ch === '\n') { cel(); M.push(l); l = []; if (M.length > IMP_LIGNES_MAX + 60) { tronque = true; break; } } else v += ch; }
  if (!tronque && (v || l.length)) { cel(); M.push(l); }
  return { lignes: impRegulier(M), tronque, sep: S };
}

/* ---------- titres et colonnes ---------- */
const IMP_LIAISONS = new Set('de du des d l la le les et of the en un une au aux'.split(' '));
const impSimple = (t) => norm(t).replace(/œ/g, 'oe').replace(/æ/g, 'ae');
const impMots = (t) => impSimple(t).replace(/\([^)]*\)/g, ' ').replace(/\bn\s*[°º]/g, ' n ').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map((x) => (/^(?:numero|num|nr|no|number)$/.test(x) ? 'n' : x)).filter((x) => x && !IMP_LIAISONS.has(x));
const IMP_UNITES_MOTS = new Set('ha hectare hectares are ares a hl hectolitre hectolitres l litre litres m2'.split(' '));
// titre comparable : mots utiles, sans l'unité (« Surface en ha » = « Surface (ha) » = surface)
const impTitre = (t) => { const M = impMots(t); const S = M.filter((x) => !IMP_UNITES_MOTS.has(x)); return (S.length ? S : M).join(' '); };
const impUnite = (t) => { const x = ` ${impSimple(t).replace(/[^a-z0-9²]+/g, ' ')} `; if (/ (ha|hectares?) /.test(x)) return 'ha'; if (/ (a|ares?) /.test(x)) return 'a'; if (/ (hl|hectolitres?) /.test(x)) return 'hL'; if (/ (l|litres?) /.test(x)) return 'L'; if (/ m(2|²) /.test(x)) return 'm2'; return ''; };
const _impSyn = {};
const impSynonymes = (sorte) => _impSyn[sorte] || (_impSyn[sorte] = IMP_CHAMPS[sorte].map((c) => ({ id: c.id, S: uniq([impTitre(c.label), ...c.mots.split('|').map(impTitre)]) })));
function impNoteTitre(titre, syn) {
  if (!titre) return 0; if (syn.includes(titre)) return 100; let n = 0; const T = ` ${titre} `; const nt = titre.split(' ').length;
  syn.forEach((s) => { if (s.length < 3) return; const ns = s.split(' ').length; if (T.includes(` ${s} `)) n = Math.max(n, 50 + ns * 8 - (nt - ns) * 5); else if (nt === ns && s.length > 4 && (`${titre}s` === s || titre === `${s}s`)) n = Math.max(n, 90); });
  return n > 30 ? n : 0;
}
// titres → { champ: rang } : meilleur accord d'abord, une colonne sert une fois
function impColonnes(titres, sorte) {
  const T = (titres || []).map(impTitre); const P = [];
  impSynonymes(sorte).forEach((c, k) => T.forEach((t, i) => { const n = impNoteTitre(t, c.S); if (n) P.push({ id: c.id, i, n, k }); }));
  P.sort((a, b) => b.n - a.n || a.k - b.k || a.i - b.i); const cols = {}; const pris = new Set();
  P.forEach((p) => { if (cols[p.id] !== undefined || pris.has(p.i)) return; cols[p.id] = p.i; pris.add(p.i); }); return cols;
}
// ligne des titres : celle des quinze premières où le plus de colonnes sont reconnues ; sinon la première ligne remplie
function impEntete(lignes, sorte) {
  let best = -1; let n = 0; (lignes || []).slice(0, 15).forEach((l, i) => { const k = Object.keys(impColonnes(l, sorte)).length; if (k > n) { n = k; best = i; } });
  if (best >= 0) return best; const p = (lignes || []).findIndex((l) => l.some(Boolean)); return Math.max(0, p);
}
const impDonnees = (lignes, entete) => (lignes || []).slice(entete + 1).map((v, i) => ({ v, i: entete + 1 + i, n: entete + 2 + i })).filter((x) => x.v.some(Boolean));
// unité d'une colonne : titre, puis valeurs ; `sure` = lue dans le titre ou les cellules (sinon proposée, à vérifier)
function impUniteColonne(sorte, lignes, corr) {
  const quoi = sorte === 'parcelles' ? 'surface' : sorte === 'contenants' ? 'capacite' : ''; const c = quoi ? (corr.cols || {})[quoi] : undefined; if (c === undefined || c < 0) return null;
  const ok = quoi === 'surface' ? ['ha', 'a', 'm2'] : ['hL', 'L']; const u = impUnite((lignes[corr.entete || 0] || [])[c]); if (ok.includes(u)) return { quoi, unite: u, sure: true };
  const V = impDonnees(lignes, corr.entete || 0).map((x) => x.v[c]).filter(Boolean); if (V.length && V.every((x) => impUnite(x.replace(/\d/g, ' ')))) return { quoi, unite: ok[quoi === 'surface' ? 0 : 1], sure: true };
  const N = V.map(impNombre).filter((x) => x !== null); const max = Math.max(0, ...N);
  if (quoi === 'surface') return { quoi, unite: max > 0 && max < 15 ? 'ha' : max > 1500 ? 'm2' : 'a', sure: false };
  const ty = (corr.cols || {}).type; const futs = ty >= 0 && impDonnees(lignes, corr.entete || 0).some((x) => /fut|barrique|piece|tonneau/.test(impSimple(x.v[ty]))); return { quoi, unite: max >= 1500 || futs ? 'L' : 'hL', sure: false };
}

/* ---------- valeurs ---------- */
// « 1 250,5 », « 1.250,5 », « 1,250.5 », « 12 500 » → nombre ; null si illisible
function impNombre(t) {
  let x = String(t === null || t === undefined ? '' : t).replace(/[\s\u00a0\u202f'’]/g, ''); const m = x.match(/^[-+]?\d[\d.,]*/); if (!m) return null; x = m[0].replace(/[.,]$/, '');
  const v = x.lastIndexOf(','); const p = x.lastIndexOf('.'); if (v >= 0 && p >= 0) x = v > p ? x.replace(/\./g, '').replace(',', '.') : x.replace(/,/g, '');
  else if (v >= 0) x = x.indexOf(',') !== v ? x.replace(/,/g, '') : x.replace(',', '.'); else if (p >= 0 && x.indexOf('.') !== p) x = x.replace(/\./g, '');
  const n = Number(x); return Number.isFinite(n) ? n : null;
}
// surface → ares : « 1,25 ha », « 1 ha 25 a 30 ca », « 35a20 », « 3 520 m² », ou un nombre dans l'unité de la colonne
function impAres(t, unite) {
  const x = impSimple(t).replace(/[\u00a0\u202f]/g, ' ').replace(/\bm2\b/, 'm²').trim(); if (!x) return null;
  const h = x.match(/^(\d+)\s*(?:ha|h)\s*(\d{1,2})?\s*(?:a|ares?)?\s*(\d{1,2})?\s*(?:ca|centiares?)?$/); if (h && (h[2] || h[3])) return num(h[1]) * 100 + num(h[2]) + num(h[3]) / 100;
  const a = x.match(/^(\d+)\s*(?:a|ares?)\s*(\d{1,2})\s*(?:ca|centiares?)?$/); if (a) return num(a[1]) + num(a[2]) / 100;
  const n = impNombre(x); if (n === null) return null; const u = impUnite(x.replace(/\d/g, ' ')) || unite || 'a'; return u === 'ha' ? n * 100 : u === 'm2' ? n / 100 : n;
}
// capacité → litres : « 125 hL », « 12 500 L », « 12.500 litres », « 12,5 m3 », ou un nombre dans l'unité de la colonne
function impLitres(t, unite) {
  const x = impSimple(t).replace(/[\u00a0\u202f]/g, ' ').trim(); if (!x) return null; const m3 = /m\s*[3³]/.test(x); const u = m3 ? 'm3' : impUnite(x.replace(/\d/g, ' ')) || unite || 'hL';
  const y = x.replace(/m\s*[3³]/, ''); const n = u === 'L' && /^\s*\d{1,3}[.,]\d{3}(?!\d)/.test(y) ? num(y.match(/\d{1,3}[.,]\d{3}/)[0].replace(/[.,]/, '')) : impNombre(y); if (n === null) return null; return u === 'L' ? n : u === 'm3' ? n * 1000 : n * 100;
}
// date « 01/08/2015 », « 2015-08-01 », « 1.8.15 » → ISO ; '' si illisible
function impDate(t) {
  const x = String(t || '').trim(); let m = x.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/); let r = ''; if (m) r = `${m[1]}-${pad(num(m[2]))}-${pad(num(m[3]))}`;
  else { m = x.match(/^(\d{1,2})[-/.\s](\d{1,2})[-/.\s](\d{4}|\d{2})\b/); if (m) { const a = num(m[3]); const y = a > 99 ? a : a > (new Date().getFullYear() % 100) + 1 ? 1900 + a : 2000 + a; r = `${y}-${pad(num(m[2]))}-${pad(num(m[1]))}`; } }
  return r && isoValide(r) ? r : '';
}
function impAdresse(t) {
  let x = String(t || '').replace(/\s*\n\s*/g, ', ').replace(/\s+/g, ' ').trim(); const o = {}; const m = x.match(/^(.*?)[,\s-]*\b(\d{5})[\s,]+(\D+)$/); if (m) { x = m[1].trim(); o.cp = m[2]; o.ville = m[3].trim(); }
  const r = x.match(/^(\d+\s?(?:bis|ter|quater|[a-dA-D])?)[\s,]+(.+)$/i); if (r) { o.numero = r[1].trim(); o.rue = r[2].trim(); } else if (x) o.rue = x; return o;
}
// rôles écrits en clair ; '' = rien de reconnu
function impRoles(t) {
  const x = ` ${impSimple(t).replace(/[^a-z]+/g, ' ')} `; if (!x.trim()) return null; const o = {};
  if (/ (associes?|adherents?|cooperateurs?|societaires?|members?) /.test(x)) { o.associe = true; o.apporteur = true; }
  if (/ (apporteurs?|livreurs?|raisins?|mouts?|vendanges?|growers?) /.test(x)) o.apporteur = true;
  if (/ (clients?|customers?) /.test(x)) o.client = true;
  if (/ (vendeurs?|suppliers?) /.test(x)) { if (/ (raisins?|mouts?|vendanges?) /.test(x) && !/ vins? /.test(x)) o.apporteur = true; else { o.vendeur = true; if (!/ vins? /.test(x)) o.apporteur = true; } } else if (/ (vins?|vrac) /.test(x)) o.vendeur = true;
  return Object.keys(o).length ? o : null;
}
const IMP_ROLES_DEFAUT = { apporteur: { apporteur: true }, vendeur: { vendeur: true }, deux: { apporteur: true, vendeur: true }, client: { client: true } };
const impCle = (t) => impSimple(t).replace(/['’]/g, ' ').replace(/\bste?\b/g, (x) => (x === 'st' ? 'saint' : 'sainte')).replace(/[^a-z0-9]+/g, ' ').trim();
const impNomPris = (t) => norm(t).trim(); // même comparaison que nameTaken (30-store)
const impNum = (t) => partenaireNumNorm(t).replace(/^0+(?=\d)/, '');

/* ---------- éléments des listes : retrouvés, à créer ou laissés vides ---------- */
const IMP_TYPES_SYN = [['fut', /\b(futs?|barriques?|pieces?|tonneaux?|tonnes?|demi muids?|muids?|barrels?)\b/], ['foudre', /\bfoudres?\b/], ['citerne', /\b(citernes?|containers?|cubis?)\b/], ['jarre', /\bjarres?\b/], ['amphore', /\bamphores?\b/], ['oeuf', /\boeufs?\b/], ['bombonne', /\b(bombonnes?|dames? jeannes?)\b/], ['belon', /\bbelons?\b/], ['cuve', /\b(cuves?|cuvons?|tanks?|garde vins?)\b/]];
const IMP_MATIERES_SYN = [['inox', /\b(inox|acier|stainless|304|316)\b/], ['chene', /\b(chene|bois|oak|wood)\b/], ['beton', /\b(beton|ciment|concrete)\b/], ['fibre', /\b(fibre|fibres|polyester|resine|plastique|pehd|fiberglass)\b/], ['terrecuite', /\bterre cuite\b/], ['gres', /\bgres\b/], ['verre', /\bverre\b/], ['ceramique', /\bceramique\b/]];
const IMP_CEP_COURTS = { pn: 'pinot noir', ch: 'chardonnay', cb: 'chardonnay', chard: 'chardonnay', pm: 'meunier', mn: 'meunier', me: 'meunier', cs: 'cabernet sauvignon', cf: 'cabernet franc', me2: 'merlot', sb: 'sauvignon' };
function impListeDe(db, cle, texte, syn) {
  const L = ((db.lists || {})[cle] || []).filter((x) => x && x.id); const k = impCle(texte); if (!k) return ''; const e = L.find((x) => impCle(x.label) === k) || L.find((x) => impCle(x.label).replace(/s$/, '') === k.replace(/s$/, '')); if (e) return e.id;
  if (!syn) return ''; const mots = ` ${k} `; const inclus = L.filter((x) => impCle(x.label).length > 2 && mots.includes(` ${impCle(x.label)} `)).sort((a, b) => b.label.length - a.label.length)[0]; if (inclus) return inclus.id;
  const s = syn.find(([id, re]) => re.test(k) && L.some((x) => x.id === id)); return s ? s[0] : '';
}
function impContexte(db, K) {
  const inconnus = new Map(); const memo = new Map();
  const cru = new Map(); (db.crus || []).filter(Boolean).forEach((c) => { [c.nom, ...String(c.alias || '').split(/[|,;]/)].map(cadNomCle).filter(Boolean).forEach((k) => { const a = cru.get(k); if (!a || (a.masque && !c.masque)) cru.set(k, c); }); if (c.insee) cru.set(String(c.insee).toLowerCase(), c); });
  const cep = new Map(); ((db.lists || {}).cepages || []).filter((c) => c && c.id && !/^autres?\b/i.test(String(c.label || '').trim())).forEach((c) => { [impCle(c.label), ...cdcCepVariantes(c.label)].forEach((k) => { if (k && !cep.has(k)) cep.set(k, c.id); }); });
  const pNum = new Map(); const pNom = new Map(); (db.apporteurs || []).filter(Boolean).forEach((a) => { [a.numInterne, (caAssocieDe(a) || {}).numero].forEach((n) => { if (n && !pNum.has(impNum(n))) pNum.set(impNum(n), a.id); }); if (!pNom.has(impCle(a.nom))) pNom.set(impCle(a.nom), a.id); });
  const trouver = {
    cru: (t) => { const c = cru.get(cadNomCle(t)) || cru.get(cadNomCle(String(t).replace(/\([^)]*\)|\d+/g, ' '))) || cru.get(String(t).trim().toLowerCase()); return c ? c.id : ''; },
    cepage: (t) => { const k = impCle(String(t).replace(/\([^)]*\)|\d+([.,]\d+)?\s*%?/g, ' ')); return cep.get(k) || cep.get(IMP_CEP_COURTS[k] || '') || cep.get(k.replace(/\s+(n|b|g|rs|rg)$/, '')) || ''; },
    appellation: (t) => { const L = (db.lists || {}).appellations || []; const a = L.find((x) => x && impCle(x.label) === impCle(String(t).replace(/^(AOC|AOP|IGP)\s+/i, ''))); if (a) return a.id; const r = appRefParNom(String(t).replace(/^(AOC|AOP|IGP)\s+/i, ''), profilRegions(db)[0]); const b = r && L.find((x) => x && x.ref && x.ref.id === r.id); return b ? b.id : ''; },
    site: (t) => { const s = (db.sites || []).find((x) => x && impCle(x.nom) === impCle(t)); return s ? s.id : ''; },
    type: (t) => impListeDe(db, 'typesContenant', t, IMP_TYPES_SYN), matiere: (t) => impListeDe(db, 'matieres', t, IMP_MATIERES_SYN),
    partenaire: (t) => pNom.get(impCle(t)) || pNum.get(impNum(t)) || '',
  };
  // → { id } (trouvé, choisi, ou « @clé » = à créer) | { vide: true, cle }
  const ref = (genre, texte, ligne, portee) => {
    const t0 = String(texte || '').replace(/\s+/g, ' ').trim(); if (!t0) return { id: '' }; const mk = `${genre}|${portee || ''}|${t0}`; let r = memo.get(mk);
    // libellé d'un élément à créer : sans pourcentage (cépage), code postal ni parenthèses (commune)
    if (!r) { const t = String(t0).replace(genre === 'cepage' ? /\d+([.,]\d+)?\s*%/g : genre === 'cru' ? /\([^)]*\)|\b\d{5}\b/g : /(?!)/g, ' ').replace(/\s+/g, ' ').trim() || t0; const id = genre === 'zone' ? impZone(db, portee, t0) : trouver[genre](t0) || trouver[genre](t); r = id ? { id } : { cle: genre === 'zone' ? `zone|${portee}|${impCle(t)}` : `${genre}|${impCle(t)}` };
      if (r.cle) { const ch = (K.choix || {})[r.cle] || ''; if (!inconnus.has(r.cle)) inconnus.set(r.cle, { cle: r.cle, genre, texte: t, portee: portee || '', n: 0, lignes: [], choix: ch }); if (ch.startsWith('id:')) r = { id: ch.slice(3), cle: r.cle }; else if (ch === 'creer') r = { id: `@${r.cle}`, cle: r.cle, neuf: true, texte: t }; else r = { id: '', cle: r.cle, vide: true, texte: t }; }
      memo.set(mk, r); }
    if (r.cle) { const x = inconnus.get(r.cle); if (x.lignes[x.lignes.length - 1] !== ligne) { x.n += 1; if (x.lignes.length < 5) x.lignes.push(ligne); } } return r;
  };
  return { db, K, ref, inconnus, pNum };
}
function impZone(db, siteId, t) { const s = (db.sites || []).find((x) => x && x.id === siteId); const z = s && (s.zones || []).find((x) => x && impCle(x.label) === impCle(t)); return z ? z.id : ''; }

/* ---------- comparaison d'un champ ---------- */
// ajout (la fiche n'a rien : coché), suite (texte ajouté à la suite : coché), change (valeur remplacée : à cocher soi-même)
function impPoser(L, k, avant, apres, patch, egal) {
  if (apres === '' || apres === null || apres === undefined || egal) return; const av = avant === null || avant === undefined ? '' : String(avant);
  L.push({ k, avant: av, apres: String(apres), type: av ? 'change' : 'ajout', patch });
}
function impSuite(L, k, avant, apres, sep) { // contact, notes : ce qui manque est ajouté à la suite
  const av = String(avant || '').trim(); const M = (Array.isArray(apres) ? apres : [apres]).map((x) => String(x || '').trim()).filter((x) => x && !impCle(av).includes(impCle(x)) && !av.includes(x)); if (!M.length) return;
  const v = [av, ...M].filter(Boolean).join(sep); L.push({ k, avant: av, apres: v, type: av ? 'suite' : 'ajout', patch: { [k]: v } });
}

/* ---------- partenaires ---------- */
function impPartenaires(C, D, lire) {
  const { db, K } = C; const A = (db.apporteurs || []).filter(Boolean); const parSiret = new Map(A.filter((a) => siretChiffres(a.siret)).map((a) => [siretChiffres(a.siret), a])); const parAss = new Map(); const parInt = new Map(); const parNom = new Map();
  A.forEach((a) => { const as = caAssocieDe(a); if (as) parAss.set(impNum(as.numero), a); if (a.numInterne) parInt.set(impNum(a.numInterne), a); parNom.set(impNomPris(a.nom), a); });
  const L = D.map((d) => { const g = (k) => lire(d, k); const nom = [g('nom'), g('prenom')].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(); const o = { d, nom, num: g('numInterne'), ass: g('associeNum'), siret: siretChiffres(g('siret')), commune: g('commune'), adr: impAdresse(g('adresse')) }; if (!o.commune && o.adr.ville) o.commune = o.adr.ville;
    o.cands = uniq([nom, o.commune && `${nom} (${o.commune})`, (o.num || o.ass) && `${nom} (${o.num || o.ass})`].filter(Boolean)); return o; });
  const prise = new Map(); // fiche déjà visée → ligne
  L.forEach((o) => { const a = (o.ass && parAss.get(impNum(o.ass))) || (o.num && parInt.get(impNum(o.num))) || (o.siret && parSiret.get(o.siret)) || null; if (!a) return; if (prise.has(a.id)) { o.double = prise.get(a.id); return; } o.ex = a; o.par = 'num'; prise.set(a.id, o.d.n); });
  const pris = new Set(parNom.keys()); const vus = new Map(); const ids = new Map();
  return L.map((o) => {
    const r = { i: o.d.i, n: o.d.n, nom: o.nom, champs: [], alertes: [], infos: [] };
    if (!o.nom) return { ...r, etat: 'refusee', raison: 'Nom vide.' };
    if (o.double) return { ...r, etat: 'identique', raison: `Même fiche que la ligne ${o.double}.` };
    const cl = impNomPris(o.nom); const idn = [o.num && `i${impNum(o.num)}`, o.ass && `a${impNum(o.ass)}`, o.siret && `s${o.siret}`].filter(Boolean); const dejaId = idn.map((x) => ids.get(x)).find(Boolean);
    if (!o.ex && dejaId) return { ...r, etat: dejaId.cl === cl ? 'identique' : 'refusee', raison: dejaId.cl === cl ? `Même fiche que la ligne ${dejaId.n}.` : `N° déjà donné à « ${dejaId.nom} », ligne ${dejaId.n}.` };
    if (!o.ex && vus.has(cl) && (!idn.length || !vus.get(cl).idn)) return { ...r, etat: 'identique', raison: `Même fiche que la ligne ${vus.get(cl).n}.` };
    if (!o.ex) { for (const c of o.cands) { const a = parNom.get(impNomPris(c)); if (a && !prise.has(a.id)) { o.ex = a; o.par = 'nom'; prise.set(a.id, o.d.n); break; } } }
    idn.forEach((x) => ids.set(x, { n: o.d.n, cl, nom: o.nom })); if (!vus.has(cl)) vus.set(cl, { n: o.d.n, idn: idn.length > 0 });
    const ex = o.ex; let nomF = o.nom;
    if (!ex) { nomF = o.cands.find((c) => !pris.has(impNomPris(c))); if (!nomF) return { ...r, etat: 'refusee', raison: `Le partenaire « ${o.nom} » existe déjà : ajoutez un n° pour les distinguer.` }; pris.add(impNomPris(nomF)); if (nomF !== o.nom) r.infos.push(`Nom déjà pris : fiche créée sous « ${nomF} ».`); }
    const P = r.champs; const g = (k) => lire(o.d, k); const e = ex || {};
    if (!ex || !o.cands.some((c) => impCle(c) === impCle(ex.nom))) { if (ex && parNom.has(cl)) r.alertes.push(`« ${o.nom} » est déjà le nom d’un autre partenaire.`); else impPoser(P, 'nom', e.nom, nomF, { nom: nomF }); }
    const R0 = impRoles(g('roles')); if (g('roles') && !R0) r.alertes.push(`Rôle non reconnu : « ${g('roles')} ».`); const R = { ...(R0 || (ex ? {} : IMP_ROLES_DEFAUT[(K.defauts || {}).roles] || IMP_ROLES_DEFAUT.apporteur)) }; if (o.ass) R.apporteur = R.apporteur || !ex;
    if (ex) { const q = { apporteur: ex.apporteur !== false, vendeur: !!ex.vendeur, client: pcClient(ex) }; const M = ['apporteur', 'vendeur', 'client'].filter((x) => R[x] && !q[x]); if (M.length) P.push({ k: 'roles', avant: apporteurRoles(ex).join(', '), apres: [...apporteurRoles(ex), ...M.map((x) => IMP_ROLES_NOMS[x])].join(', '), type: 'suite', patch: { ...(R.apporteur ? { apporteur: true } : {}), ...(R.vendeur ? { vendeur: true } : {}), ...(M.includes('client') ? { compte: { ...pcCompteDe(ex), client: true } } : {}) } }); }
    else impPoser(P, 'roles', '', ['apporteur', 'vendeur', 'client'].filter((x) => R[x]).map((x) => IMP_ROLES_NOMS[x]).join(', '), { apporteur: !!R.apporteur, vendeur: !!R.vendeur, ...(R.client ? { compte: { client: true } } : {}) });
    if (o.num) { const a = parInt.get(impNum(o.num)); if (a && a !== ex) r.alertes.push(`N° interne « ${o.num} » déjà donné à « ${a.nom} » : non repris.`); else if (String(o.num).length > 40) r.alertes.push(`N° interne trop long : non repris.`); else impPoser(P, 'numInterne', e.numInterne, o.num, { numInterne: o.num }, impNum(e.numInterne) === impNum(o.num)); }
    const as = caAssocieDe(ex); const ad = impDate(g('adhesion')); if (g('adhesion') && !ad) r.alertes.push(`Date d’adhésion illisible : « ${g('adhesion')} ».`);
    if (R.associe && !o.ass && !as) r.alertes.push('Associé sans n° : fiche associé non créée.');
    if (o.ass) { const a = parAss.get(impNum(o.ass)); const adh = ad || (as && as.adhesion) || (K.defauts || {}).adhesion || '';
      if (a && a !== ex) r.alertes.push(`N° d’associé « ${o.ass} » déjà donné à « ${a.nom} » : non repris.`); else if (!adh) { r.alertes.push('Date d’adhésion absente : n° d’associé non repris.'); r.sansAdhesion = true; }
      else impPoser(P, 'associeNum', as ? as.numero : '', o.ass, { associe: { ...(as || {}), actif: true, numero: o.ass, adhesion: adh } }, as && impNum(as.numero) === impNum(o.ass)); }
    if (ad && (as || o.ass)) { if (!as) { if (P.some((x) => x.k === 'associeNum')) P.push({ k: 'adhesion', avant: '', apres: fmtDate(ad), type: 'ajout', patch: {}, avec: 'associeNum' }); } else impPoser(P, 'adhesion', as.adhesion ? fmtDate(as.adhesion) : '', fmtDate(ad), { associeAdhesion: ad }, as.adhesion === ad); }
    const st = g('statutPro'); if (st) { const k = impCle(st); const s = PARTENAIRE_STATUTS.find((x) => x.id === k || impCle(x.court || '') === k || impCle(x.label) === k || impCle(x.label.replace(/\s*\([^)]*\)/, '')) === k); if (!s) r.alertes.push(`Statut non reconnu : « ${st} ».`); else impPoser(P, 'statutPro', partenaireStatutLabel(ex), s.label, { statutPro: s.id }, e.statutPro === s.id); }
    impPoser(P, 'ident', e.ident, g('ident'), { ident: g('ident') }, impCle(e.ident).replace(/ /g, '') === impCle(g('ident')).replace(/ /g, ''));
    if (o.siret) { const er = siretErreur(o.siret); if (er) r.alertes.push(er, 'Ce n° n’est pas repris.'); else impPoser(P, 'siret', partenaireSiret(ex), siretTexte(o.siret), { siret: o.siret }, siretChiffres(e.siret) === o.siret); }
    const tv = tvaNorm(g('tva')); if (tv) { const er = tvaErreur(tv); if (er) r.alertes.push(er, 'Ce n° n’est pas repris.'); else impPoser(P, 'tva', partenaireTva(ex), tv, { tva: tv }, partenaireTva(ex) === tv); }
    let cp = g('cp').replace(/\s/g, '') || o.adr.cp || ''; if (/^\d{4}$/.test(cp)) cp = `0${cp}`;
    const T = e.titre || {}; const adr = { ...(o.adr.rue ? { rue: tmTxt(o.adr.rue, 65), numero: tmTxt(o.adr.numero || '', 11) } : {}), ...(cp ? { cp: tmTxt(cp, 10) } : {}) }; const at = (x) => [[x.numero, x.rue].filter(Boolean).join(' '), x.cp].filter(Boolean).join(', ');
    if (Object.keys(adr).length) impPoser(P, 'adresse', at(T), at({ ...T, ...adr }), { adr }, impCle(at(T)) === impCle(at({ ...T, ...adr })));
    if (P.length && P[P.length - 1].k === 'adresse' && P[P.length - 1].type === 'change' && !(T.rue && adr.rue) && !(T.cp && adr.cp)) P[P.length - 1].type = 'suite';
    impPoser(P, 'commune', e.commune, o.commune, { commune: o.commune }, impCle(e.commune) === impCle(o.commune));
    impSuite(P, 'contact', e.contact, [g('telephone'), g('courriel')], ' · '); impSuite(P, 'notes', e.notes, g('notes'), '\n');
    return impFin(r, ex, o.par);
  });
}
const IMP_ROLES_NOMS = { apporteur: 'apporteur', vendeur: 'vendeur de vins', client: 'client (vins confiés)' };
function impFin(r, ex, par) { if (ex) { r.exId = ex.id; r.exNom = ex.nom; r.par = par; r.etat = r.champs.length ? 'complete' : 'identique'; } else r.etat = 'nouvelle'; return r; }

/* ---------- parcelles ---------- */
const IMP_FV_SYN = [[/nature/, 'metayage_nature'], [/espece/, 'metayage_especes'], [/bailleur|donnee? en metayage/, 'bailleur'], [/ferm/, 'fermage'], [/propri/, 'propriete']];
function impParcelles(C, D, lire) {
  const { db, K, ref } = C; const U = (K.unites || {}).surface || 'a'; const nomP = (id, t) => (id && id[0] !== '@' ? apporteurName(db, id) : t || '');
  const cleRefs = (t) => cadRefsParse(t).map((x) => `${x.prefixe || ''}${x.section.replace(/^0/, '')}${Number(x.numero)}`); const parNom = new Map(); const parCad = new Map(); const pris = new Map();
  (db.parcelles || []).filter(Boolean).forEach((p) => { parNom.set(`${p.cruId}|${impNomPris(p.nom)}`, p); cleRefs(p.cadastre).forEach((k) => { const c = `${p.cruId}|${k}`; if (!parCad.has(c)) parCad.set(c, []); parCad.get(c).push(p); }); pris.set(`${p.cruId}|${impNomPris(p.nom)}`, 0); });
  const L = D.map((d) => { const g = (k) => lire(d, k); const cad = g('cadastre') || [g('cadSection'), g('cadNumero')].filter(Boolean).join(' '); const o = { d, cad: g('cadastre') || (g('cadSection') && g('cadNumero')) ? cad : '' };
    o.nom = (g('nom') || g('lieuDit') || o.cad).replace(/\s+/g, ' ').trim(); o.refs = cleRefs(o.cad); const cm = g('commune'); o.cru = cm ? ref('cru', cm, d.n) : { id: (K.defauts || {}).cruId || '' };
    const pn = g('proprioNum'); const pt = g('proprio'); const idN = pn ? C.pNum.get(impNum(pn)) : ''; o.prop = idN ? { id: idN } : pt ? ref('partenaire', pt, d.n) : pn ? { id: '', vide: true, num: pn } : { id: '' }; o.propNom = nomP(o.prop.id, pt); o.groupe = `${o.cru.id}|${impNomPris(o.nom)}|${o.prop.id}`;
    o.cep = g('cepages') ? g('cepages').split(/[,;/+&\n]|\bet\b/i).map((x) => x.trim()).filter(Boolean).map((x) => ref('cepage', x, d.n)) : null; o.app = g('appellation') ? ref('appellation', g('appellation'), d.n) : null; return o; }); // cherchés pour toutes les lignes : les éléments absents des listes sont dits en une fois
  const nb = new Map(); L.forEach((o) => nb.set(o.groupe, (nb.get(o.groupe) || 0) + 1)); const prise = new Map(); const vus = new Map();
  return L.map((o) => {
    const { d, cru, prop } = o; const g = (k) => lire(d, k); const r = { i: d.i, n: d.n, nom: o.nom, champs: [], alertes: [], infos: [] };
    if (!o.nom) return { ...r, etat: 'refusee', raison: 'Nom de la parcelle vide.' };
    if (!cru.id) return { ...r, etat: 'refusee', raison: cru.vide ? `Commune inconnue : « ${cru.texte} ». Choisissez de la créer ou de la remplacer.` : 'Commune absente.' };
    const multi = nb.get(o.groupe) > 1; const cadT = o.refs.length ? o.cad : ''; const pN = o.propNom;
    const deja = vus.get(`${o.groupe}|${o.refs.join('+')}`) || (multi && !o.refs.length ? vus.get(o.groupe) : 0); if (deja) return { ...r, etat: 'refusee', raison: `En double avec la ligne ${deja}.` };
    vus.set(`${o.groupe}|${o.refs.join('+')}`, d.n); if (!vus.has(o.groupe)) vus.set(o.groupe, d.n);
    const cN = pN && `${o.nom} (${pN})`; const cC = cadT && `${o.nom} – ${cadT}`; const cands = uniq((multi ? [o.nom, cC, cN, cN && cC && `${cN} – ${cadT}`] : [o.nom, cN, cC, cN && cC && `${cN} – ${cadT}`]).filter(Boolean));
    const libre = (p) => p && !prise.has(p.id); const memeP = (p) => !p.apporteurId || !prop.id || p.apporteurId === prop.id; let ex = null; let par = '';
    if (o.refs.length) { const T = uniq(o.refs.flatMap((k) => parCad.get(`${cru.id}|${k}`) || [])).filter(libre); const c = T.filter((p) => cands.some((x) => impNomPris(x) === impNomPris(p.nom)) && memeP(p)); const e1 = c.length ? c : T.filter((p) => cands.some((x) => impNomPris(x) === impNomPris(p.nom)) || memeP(p)); if (e1.length === 1) { [ex] = e1; par = 'cadastre'; } }
    if (!ex) for (const c of cands) { const p = parNom.get(`${cru.id}|${impNomPris(c)}`); if (libre(p) && memeP(p) && !(multi && o.refs.length && p.cadastre && !cleRefs(p.cadastre).some((k) => o.refs.includes(k)))) { ex = p; par = 'nom'; break; } }
    let nomF = o.nom; if (ex) prise.set(ex.id, d.n); else { nomF = cands.find((c) => !pris.has(`${cru.id}|${impNomPris(c)}`)); if (!nomF) return { ...r, etat: 'refusee', raison: `La parcelle « ${o.nom} » existe déjà dans cette commune.` }; pris.set(`${cru.id}|${impNomPris(nomF)}`, d.n); if (nomF !== o.nom) r.infos.push(`Nom déjà pris dans cette commune : parcelle créée sous « ${nomF} ».`); }
    const P = r.champs; const e = ex || {}; r.sous = cru.neuf ? cru.texte : cruName(db, cru.id);
    if (!ex) { impPoser(P, 'nom', '', nomF, { nom: nomF }); P.push({ k: 'commune', avant: '', apres: r.sous, type: 'ajout', patch: { cruId: cru.id } }); } else if (!cands.some((c) => impNomPris(c) === impNomPris(ex.nom))) impPoser(P, 'nom', ex.nom, nomF, { nom: nomF });
    if (prop.vide) r.alertes.push(prop.num ? `Exploitant n° ${prop.num} inconnu : laissé vide.` : `Exploitant inconnu : « ${prop.texte} », laissé vide.`); else if (prop.id) impPoser(P, 'proprio', e.apporteurId ? apporteurName(db, e.apporteurId) : '', pN, { apporteurId: prop.id }, e.apporteurId === prop.id);
    if (g('nom')) impPoser(P, 'lieuDit', e.lieuDit, g('lieuDit'), { lieuDit: g('lieuDit') }, impCle(e.lieuDit) === impCle(g('lieuDit')));
    if (o.cep) { const B = o.cep; B.filter((x) => x.vide).forEach((x) => r.alertes.push(`Cépage inconnu : « ${x.texte} », laissé vide.`)); const ids = uniq(B.map((x) => x.id).filter(Boolean)); const nm = (id) => (id[0] === '@' ? (B.find((x) => x.id === id) || {}).texte : lbl(db, 'cepages', id)); const av = ex ? parcelleCepages(ex) : [];
      if (ids.length) impPoser(P, 'cepages', av.map(nm).join(', '), ids.map(nm).join(', '), { cepageId: ids[0], cepages: ids.length > 1 ? ids : [] }, av.length === ids.length && ids.every((x) => av.includes(x))); }
    if (g('surface')) { const a = impAres(g('surface'), U); if (a === null || a <= 0) r.alertes.push(`Surface illisible : « ${g('surface')} ».`); else { const v = Math.round(a * 10000) / 10000; impPoser(P, 'surface', e.surface ? `${fmt(e.surface, 2)} a` : '', `${fmt(v, 2)} a`, { surface: v }, Math.abs(num(e.surface) - v) < 0.005); } }
    if (o.cad) impPoser(P, 'cadastre', e.cadastre, o.cad, { cadastre: o.cad }, impCle(e.cadastre) === impCle(o.cad) || (o.refs.length > 0 && cleRefs(e.cadastre).sort().join() === [...o.refs].sort().join()));
    if (o.app) { const a = o.app; if (a.vide) r.alertes.push(`Appellation inconnue : « ${a.texte} », laissée vide.`); else impPoser(P, 'appellation', e.appellationId ? lbl(db, 'appellations', e.appellationId) : '', a.neuf ? a.texte : lbl(db, 'appellations', a.id), { appellationId: a.id, niveau: '' }, e.appellationId === a.id); }
    const an = (g('annee').match(/\b(1[89]\d\d|20\d\d)\b/) || [])[1] || ''; if (g('annee') && !an) r.alertes.push(`Année illisible : « ${g('annee')} ».`); impPoser(P, 'annee', e.annee, an, { annee: an }, String(e.annee || '') === an);
    if (g('faireValoir')) { const k = impSimple(g('faireValoir')); const f = (IMP_FV_SYN.find(([re]) => re.test(k)) || [])[1]; if (!f) r.alertes.push(`Faire-valoir non reconnu : « ${g('faireValoir')} ».`); else impPoser(P, 'faireValoir', e.faireValoir ? edrFv(e).label : '', EDR_FV.find((x) => x.id === f).label, { faireValoir: f }, (e.faireValoir || (ex && 'propriete')) === f); }
    impPoser(P, 'bailleur', e.bailleur, g('bailleur').slice(0, 120), { bailleur: g('bailleur').slice(0, 120) }, impCle(e.bailleur) === impCle(g('bailleur')));
    impSuite(P, 'notes', e.notes, g('notes'), '\n'); return impFin(r, ex, par);
  });
}

/* ---------- contenants ---------- */
function impContenants(C, D, lire) {
  const { db, K, ref } = C; const U = (K.unites || {}).capacite || 'hL'; const F = K.defauts || {}; const T0 = (db.lists.typesContenant[0] || {}).id; const M0 = (db.lists.matieres[0] || {}).id; const site0 = (db.sites.some((s) => s.id === F.siteId) ? F.siteId : '') || (db.sites[0] || {}).id;
  const parNom = new Map((db.contenants || []).filter(Boolean).map((c) => [impNomPris(c.nom).replace(/\s+/g, ' '), c])); const nb = new Map(); const L = D.map((d) => { const o = { d, nom: lire(d, 'nom').replace(/\s+/g, ' ').trim(), no: lire(d, 'numero') }; const k = impNomPris(o.nom); nb.set(k, (nb.get(k) || 0) + 1); return o; }); const vus = new Map();
  return L.map((o) => {
    const { d } = o; const g = (k) => lire(d, k); let nom = o.nom; if (!nom) nom = o.no; else if (o.no && nb.get(impNomPris(nom)) > 1) nom = `${nom} ${o.no}`; const r = { i: d.i, n: d.n, nom, champs: [], alertes: [], infos: [] };
    if (!nom) return { ...r, etat: 'refusee', raison: 'Nom vide.' }; if (nom.length > CONT_NOM_MAX) return { ...r, etat: 'refusee', raison: 'Nom trop long.' };
    const k = impNomPris(nom); if (vus.has(k)) return { ...r, etat: 'refusee', raison: `En double avec la ligne ${vus.get(k)}.` }; vus.set(k, d.n);
    const ex = parNom.get(k) || null; const e = ex || {}; const P = r.champs; const comp = ex && compEst(ex); const cadre = ex && contEstCadre(db, ex);
    let cap = null; if (g('capacite')) { cap = impLitres(g('capacite'), U); if (cap !== null) cap = Math.round(cap * 100) / 100; if (!(cap > 0)) { if (!ex) return { ...r, etat: 'refusee', raison: `Capacité illisible : « ${g('capacite')} ».` }; r.alertes.push(`Capacité illisible : « ${g('capacite')} ».`); cap = null; } } else if (!ex) return { ...r, etat: 'refusee', raison: 'Capacité absente.' };
    if (!ex) P.push({ k: 'nom', avant: '', apres: nom, type: 'ajout', patch: { nom } });
    const tT = g('type'); const ty = tT ? ref('type', tT, d.n) : { id: '' }; if (ty.vide) r.alertes.push(`Type inconnu : « ${ty.texte} », valeur d’origine reprise.`); let mT = g('matiere'); if (!mT && tT) { const m = impListeDe(db, 'matieres', tT, IMP_MATIERES_SYN); if (m) mT = lbl(db, 'matieres', m); }
    const ma = mT ? ref('matiere', mT, d.n) : { id: '' }; if (ma.vide) r.alertes.push(`Matière inconnue : « ${ma.texte} », valeur d’origine reprise.`);
    const tId = ty.id || (ex ? '' : F.type || T0); const tDef = tId && tId[0] !== '@' ? db.lists.typesContenant.find((x) => x.id === tId) : null; const bois = db.lists.matieres.find((x) => x.finition === 'bois'); const mId = ma.id || (ex ? '' : (tDef && ['fut', 'foudre'].includes(tDef.forme) && bois ? bois.id : F.matiere || M0));
    if (tId) impPoser(P, 'type', ex ? lbl(db, 'typesContenant', e.type) : '', ty.neuf ? ty.texte : lbl(db, 'typesContenant', tId), { type: tId }, e.type === tId); if (mId) impPoser(P, 'matiere', ex ? lbl(db, 'matieres', e.matiere) : '', ma.neuf ? ma.texte : lbl(db, 'matieres', mId), { matiere: mId }, e.matiere === mId);
    if (cap && !cadre) impPoser(P, 'capacite', ex ? fmtL(e.volMax) : '', fmtL(cap), { volMax: cap }, Math.abs(num(e.volMax) - cap) < 0.05);
    let sId = ex ? e.siteId : site0; if (!comp) { const s = g('site') ? ref('site', g('site'), d.n) : { id: '' }; if (s.vide) r.alertes.push(`Site inconnu : « ${s.texte} ».`); if (s.id || !ex) { const v = s.id || site0; impPoser(P, 'site', ex ? siteName(db, e.siteId) : '', s.neuf ? s.texte : siteName(db, v), { siteId: v }, e.siteId === v); sId = v; }
      if (g('zone')) { const z = ref('zone', g('zone'), d.n, sId); if (z.vide) r.alertes.push(`Zone inconnue : « ${z.texte} », laissée vide.`); else { const zA = ex ? contZoneId(db, ex) : ''; const nz = (id) => (((db.sites.find((x) => x.id === (ex || {}).siteId) || {}).zones || []).find((x) => x.id === id) || {}).label || ''; impPoser(P, 'zone', nz(zA), z.neuf ? z.texte : impZoneNom(db, sId, z.id), { zoneId: z.id }, zA === z.id); } } }
    const an = (g('annee').match(/\b(1[89]\d\d|20\d\d)\b/) || [])[1] || ''; if (g('annee') && !an) r.alertes.push(`Année illisible : « ${g('annee')} ».`); impPoser(P, 'annee', e.annee || '', an, { annee: an }, String(e.annee || '') === an);
    impPoser(P, 'fabricant', e.fabricant, g('fabricant'), { fabricant: g('fabricant') }, impCle(e.fabricant) === impCle(g('fabricant'))); impSuite(P, 'notes', e.notes, g('notes'), '\n');
    return impFin(r, ex, 'nom');
  });
}
const impZoneNom = (db, siteId, id) => (((db.sites.find((x) => x.id === siteId) || {}).zones || []).find((x) => x.id === id) || {}).label || '';

/* ---------- analyse ---------- */
// → { sorte, lignes [{ i, n (ligne du tableur), etat, nom, exNom?, par?, champs [{ k, avant, apres, type }], alertes (à vérifier), infos (nom complété), raison? }], inconnus, comptes, trop }
function impAnalyser(db, sorte, lignes, corr) {
  const K = { cols: {}, unites: {}, defauts: {}, choix: {}, ...(corr || {}) }; const entete = K.entete === undefined ? impEntete(lignes, sorte) : K.entete; if (!corr || !corr.cols) K.cols = impColonnes((lignes || [])[entete] || [], sorte);
  if (!corr || !corr.unites) { const u = impUniteColonne(sorte, lignes, { ...K, entete }); if (u) K.unites = { [u.quoi]: u.unite }; }
  const tout = impDonnees(lignes, entete); const D = tout.slice(0, IMP_LIGNES_MAX); const lire = (d, k) => { const c = K.cols[k]; return c === undefined || c < 0 || c === '' ? '' : String(d.v[c] || '').trim(); }; const C = impContexte(db, K);
  // ligne d'exemple du modèle laissée dans le fichier : jamais reprise
  const estEx = (d) => IMP_CHAMPS[sorte].every((c) => c.id === 'site' || (K.cols[c.id] === undefined || K.cols[c.id] < 0 ? !c.ex : lire(d, c.id) === c.ex)); const exL = D.filter(estEx).map((d) => ({ i: d.i, n: d.n, nom: lire(d, 'nom'), champs: [], alertes: [], infos: [], etat: 'refusee', raison: 'Ligne d’exemple du modèle.' })); const D1 = exL.length ? D.filter((d) => !exL.some((x) => x.i === d.i)) : D;
  const L = (sorte === 'partenaires' ? impPartenaires : sorte === 'parcelles' ? impParcelles : impContenants)(C, D1, lire).concat(exL).sort((a, b) => a.i - b.i);
  const comptes = { nouvelle: 0, complete: 0, identique: 0, refusee: 0 }; L.forEach((l) => { comptes[l.etat] += 1; });
  return { sorte, lignes: L, inconnus: [...C.inconnus.values()], comptes, trop: Math.max(0, tout.length - D.length), sansAdhesion: L.filter((l) => l.sansAdhesion).length };
}
// réglages de départ d'une feuille : titres, colonnes, unités, valeurs d'origine
function impDepart(db, sorte, lignes, entete0) {
  const entete = entete0 === undefined ? impEntete(lignes, sorte) : entete0; const cols = impColonnes((lignes || [])[entete] || [], sorte); const u = impUniteColonne(sorte, lignes, { entete, cols });
  return { entete, cols, unites: u ? { [u.quoi]: u.unite } : {}, uniteSure: !u || u.sure, choix: {},
    defauts: sorte === 'partenaires' ? { roles: 'apporteur', adhesion: '' } : sorte === 'parcelles' ? { cruId: '' } : { siteId: (db.sites[0] || {}).id || '', type: (db.lists.typesContenant[0] || {}).id || '', matiere: (db.lists.matieres[0] || {}).id || '' } };
}
// « Tout créer » : choix de créer chaque élément absent, y compris ceux qui n'apparaissent qu'ensuite (zones d'un site à créer)
function impToutCreer(db, sorte, lignes, corr, peut) {
  let choix = { ...((corr || {}).choix || {}) }; for (let i = 0; i < 4; i += 1) { const A = impAnalyser(db, sorte, lignes, { ...corr, choix }); const L = A.inconnus.filter((x) => (!peut || peut(x)) && choix[x.cle] !== 'creer' && !String(choix[x.cle] || '').startsWith('id:')); if (!L.length) break; choix = { ...choix, ...Object.fromEntries(L.map((x) => [x.cle, 'creer'])) }; } return choix;
}
/* ---------- choix de la revue : coches = { [i]: { on?: bool, k?: { champ: bool } } } par-dessus les valeurs proposées ---------- */
const impActive = (l) => l.etat === 'nouvelle' || l.etat === 'complete';
function impChampsChoisis(l, coches) {
  if (!impActive(l)) return []; const c = (coches || {})[l.i] || {}; if (l.etat === 'nouvelle') return c.on === false ? [] : l.champs;
  // zone d'un contenant : jamais sans le site qui la porte
  const S0 = l.champs.filter((x) => { const v = (c.k || {})[x.k]; return v === undefined ? x.type !== 'change' : v; }); const S = l.champs.some((x) => x.k === 'site') && !S0.some((x) => x.k === 'site') ? S0.filter((x) => x.k !== 'zone') : S0; return c.on === false ? [] : S;
}
const impCochee = (l, coches) => impChampsChoisis(l, coches).length > 0;
function impBilan(A, coches) {
  const b = { nouvelles: 0, completees: 0, remplacees: 0, total: 0, creer: {} }; A.lignes.forEach((l) => { const S = impChampsChoisis(l, coches); if (!S.length) return; b.total += 1; if (l.etat === 'nouvelle') b.nouvelles += 1; else { b.completees += 1; b.remplacees += S.filter((x) => x.type === 'change').length; } });
  A.inconnus.filter((x) => x.choix === 'creer').forEach((x) => { b.creer[x.genre] = (b.creer[x.genre] || 0) + 1; }); return b;
}

/* ---------- enregistrement : tout ou rien ---------- */
// élément d'une liste créé sur demande ; il a pu naître entre-temps (communes d'une appellation ajoutée) : l'existant est repris
function impCreer(db, x, uid) {
  const t = x.texte; const g = x.genre;
  if (g === 'cru') { if (db.crus.some((c) => cadNomCle(c.nom) === cadNomCle(t))) return okr(); const bas = [...(ECHELLES || [])].sort((a, b) => (a.rang || 0) - (b.rang || 0))[0] || {}; return cruSave(db, { nom: t, echelle: bas.id }); }
  if (g === 'cepage') return ((db.lists.cepages || []).some((c) => impCle(c.label) === impCle(t)) ? okr() : listAdd(db, 'cepages', t)); if (g === 'appellation') return vignobleAppellationSaisir(db, t, uid); if (g === 'site') return siteSave(db, { nom: t }); if (g === 'partenaire') return apporteurSave(db, { nom: t });
  if (g === 'type') { const s = IMP_TYPES_SYN.find(([, re]) => re.test(impCle(t))); return typeCont(db, 'add', null, { label: t, forme: s && FORMES.some((f) => f.id === s[0]) ? s[0] : 'cuve' }); } if (g === 'matiere') return matiereCont(db, 'add', null, { label: t }); return okr();
}
const IMP_ORDRE_CREER = ['site', 'type', 'matiere', 'cepage', 'appellation', 'cru', 'partenaire'];
function impEcrire(db, sorte, l, S, uid) {
  const p = Object.assign({}, ...S.map((x) => x.patch)); if (!p) return okr();
  if (sorte === 'partenaires') {
    const ex = l.exId ? db.apporteurs.find((a) => a.id === l.exId) : null; const { adr, associeAdhesion, ...q } = p; if (associeAdhesion && ex && ex.associe) q.associe = { ...(q.associe || ex.associe), adhesion: associeAdhesion };
    const b = ex ? { nom: ex.nom, commune: ex.commune, contact: ex.contact, notes: ex.notes, apporteur: ex.apporteur, vendeur: ex.vendeur, crusDefaut: ex.crusDefaut, cruAuto: ex.cruAuto } : { cruAuto: true }; const r = apporteurSave(db, { ...b, ...q }, ex ? ex.id : undefined); if (!r.ok || !adr) return r;
    const a = db.apporteurs.find((x) => x.id === r.id); a.titre = { ...(a.titre || {}), ...adr }; return r;
  }
  if (sorte === 'parcelles') { const ex = l.exId ? db.parcelles.find((x) => x.id === l.exId) : null; const r = parcelleSave(db, { ...(ex || {}), ...p }, ex ? ex.id : undefined); return r.ok && ex && p.cadastre !== undefined && parcelleCadastreRefs(ex).length ? parcelleCadastreSynchroniser(db, ex.id, p.cadastre, null, {}) : r; }
  const ex = l.exId ? db.contenants.find((x) => x.id === l.exId) : null; const b = ex ? { nom: ex.nom, type: ex.type, matiere: ex.matiere, annee: ex.annee, volMax: ex.volMax, statut: ex.statut, notes: ex.notes, siteId: ex.siteId } : { statut: 'actif' }; return contSave(db, { ...b, ...p }, ex ? ex.id : null);
}
function impEnregistrer(db, sorte, lignes, corr, coches, uid) {
  if (!IMP_SORTES.includes(sorte)) return fail('Sorte de fiches inconnue.');
  const cles = ['apporteurs', 'parcelles', 'contenants', 'crus', 'lists', 'sites', 'settings', 'meta']; const avant = {}; cles.forEach((k) => { avant[k] = db[k] === undefined ? undefined : JSON.stringify(db[k]); }); if (!Array.isArray(db.parcelles)) db.parcelles = [];
  const refus = (r, l) => { cles.forEach((k) => { if (avant[k] === undefined) delete db[k]; else db[k] = JSON.parse(avant[k]); }); syncConfig(db); return fail(l ? `Ligne ${l.n} (${l.nom}) : ${r.msg}` : r.msg, l ? { ligne: l.n } : undefined); };
  let A = impAnalyser(db, sorte, lignes, corr); const B = impBilan(A, coches); if (!B.total) return fail('Rien à enregistrer : cochez au moins une ligne.');
  const voulus = new Set(A.lignes.filter((l) => impCochee(l, coches)).flatMap((l) => impChampsChoisis(l, coches).map((x) => JSON.stringify(x.patch)))); const texteVoulu = [...voulus].join('\n'); const utile = (x) => texteVoulu.includes(JSON.stringify(`@${x.cle}`)) || (x.genre === 'site' && texteVoulu.includes(JSON.stringify(`@zone|@${x.cle}|`).slice(1, -1)));
  const crees = {}; const N = A.inconnus.filter((x) => x.choix === 'creer' && utile(x)); const creer = (L) => { for (const x of L) { const r = impCreer(db, x, uid); if (!r.ok) return r; crees[x.genre] = (crees[x.genre] || 0) + 1; } return null; };
  const e1 = creer(IMP_ORDRE_CREER.flatMap((g) => N.filter((x) => x.genre === g))); if (e1) return refus(e1); if (N.some((x) => x.genre !== 'partenaire')) syncConfig(db);
  // zones : après les sites (la clé d'une zone porte l'identifiant de son site, connu seulement une fois le site créé)
  const Z = N.filter((x) => x.genre === 'zone'); const choix = { ...((corr || {}).choix || {}) }; const nouvSite = (id) => { const m = String(id).match(/^@site\|(.*)$/); return m ? (db.sites.find((s) => impCle(s.nom) === m[1]) || {}).id : id; };
  for (const x of Z) { const sid = nouvSite(x.portee); if (!impZone(db, sid, x.texte)) { const r = zoneSave(db, sid, { label: x.texte }); if (!r.ok) return refus(r); } crees.zone = (crees.zone || 0) + 1; }
  if (N.length) A = impAnalyser(db, sorte, lignes, { ...(corr || {}), choix });
  const b = { nouvelles: 0, completees: 0, remplacees: 0 };
  for (const l of A.lignes) { const S = impChampsChoisis(l, coches); if (!S.length) continue; const r = impEcrire(db, sorte, l, S, uid); if (!r.ok) return refus(r, l); if (l.etat === 'nouvelle') b.nouvelles += 1; else { b.completees += 1; b.remplacees += S.filter((x) => x.type === 'change').length; } }
  return okr({ ...b, crees });
}

/* ---------- modèle de tableur ---------- */
const impModele = (sorte, db) => ({ titres: IMP_CHAMPS[sorte].map((c) => c.label), exemple: IMP_CHAMPS[sorte].map((c) => (c.id === 'site' && db && (db.sites || [])[0] ? db.sites[0].nom : c.ex)) });
