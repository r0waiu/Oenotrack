/* ============ EFFERVESCENTS HORS CHAMPAGNE : CRÉMANTS, DURÉES SUR LIES, MENTIONS (0.54.0-alpha.2) ============
   Durées minimales lues dans les cahiers des charges des appellations du lot (blocs effervescents ou méthode ancestrale) : temps sur lies
   avant dégorgement (texte « el » : « au moins 9 mois sur lies », « 12 mois en bouteille ») et délai avant mise en marché (« mm » :
   « 12 mois après le tirage », « 15 mois (non millésimé) ; 36 mois (millésimé) »). Alertes non bloquantes au dégorgement.
   Crémants : pas de mention « Grand Cru » ni « Premier Cru » (échelle des crus champenoise), appellation revendiquée proposée en
   mention ; les déclarations de tirage (AIDAC, Innov OI) restent réservées à la Champagne (profil, `sub:declarationsTirage`).
   Plafond de pressurage 150 kg / 100 L : profil de pressoir « cremant » (19-pressoir), choisi par le Vignoble pour un effervescent
   français hors Champagne. Mentions de dosage : règlement délégué (UE) 2019/33, annexe III, partie A — à vérifier. */

// mentions du dosage (teneur en sucres, g/L) — bornes à vérifier dans le texte en vigueur
const EFF_DOSAGES = [
  { id: 'brut_nature', label: 'Brut nature', max: 3 }, { id: 'extra_brut', label: 'Extra brut', max: 6 }, { id: 'brut', label: 'Brut', max: 12 },
  { id: 'extra_dry', label: 'Extra dry', max: 17 }, { id: 'sec', label: 'Sec', max: 32 }, { id: 'demi_sec', label: 'Demi-sec', max: 50 }, { id: 'doux', label: 'Doux', max: Infinity }];
// mention du dosage : brut nature seulement sans sucre ajouté (dosage 0) ; sinon la première classe dont le maximum n'est pas atteint
function effDosageMention(gL, opts) {
  if (!hasNum(gL)) return null; const g = num(gL); if (g < 0) return null; const ajoute = !(opts && opts.sansAjout === true);
  if (g < 3 && (!ajoute || g === 0)) return EFF_DOSAGES[0];
  return EFF_DOSAGES.slice(1).find((d) => (d.id === 'extra_brut' ? g <= d.max : g < d.max)) || EFF_DOSAGES[EFF_DOSAGES.length - 1];
}
// durées d'un bloc de cahier des charges (mois) : sur lies, mise en marché (non millésimé, millésimé)
function cdcDureeSurLies(b) { const t = String((b && b.el) || ''); const m = t.match(/(\d+)\s*mois(?:\s*(?:minimum|au moins))?\s*(?:sur lies|en bouteilles?)/i); return m ? num(m[1]) : null; }
function cdcDureeMarche(b) {
  const t = String((b && b.mm) || ''); const parts = t.split(';'); let nm = null; let mill = null;
  parts.forEach((p) => { const m = p.match(/(\d+)\s*mois/i); if (!m) return; if (/\(\s*mill[ée]sim[ée]/i.test(p) && !/non\s+mill/i.test(p)) mill = num(m[1]); else if (nm === null) nm = num(m[1]); });
  if (nm === null) { const e = String((b && b.el) || '').match(/(\d+)\s*mois[^;]*depuis le tirage/i); if (e) nm = num(e[1]); }
  return { mois: nm, millesimeMois: mill };
}
const EFF_CATS = ['e', 'a']; // blocs effervescents (seconde fermentation) et méthode ancestrale des cahiers (16og)
// appellations effervescentes d'un lot (lotAppellations) avec leurs durées
function effAppellations(db, R, lotId) {
  const lot = (R && R.lots && R.lots[lotId]) || lotById(db, lotId); if (!lot || typeof lotAppellations !== 'function') return [];
  return lotAppellations(db, R, lotId).filter((x) => x.appId).map((x) => {
    const cdc = typeof cdcDeListe === 'function' ? cdcDeListe(db, x.appId) : null; if (!cdc) return null;
    const B = cdcBlocs(cdc, { couleur: lot.couleur || '' }).filter((b) => EFF_CATS.includes(b.k)); if (!B.length) return null;
    const mx = (L) => { const v = L.filter((n) => n !== null && n !== undefined); return v.length ? Math.max(...v) : null; };
    const ap = (db.lists.appellations || []).find((a) => a.id === x.appId) || {}; const nom = x.label || ap.label || '';
    return { appId: x.appId, label: nom, part: x.part, cremant: /^cr[ée]mant\b/i.test(nom), champagne: /^champagne$/i.test(String(nom).trim()),
      surLiesMois: mx(B.map(cdcDureeSurLies)), marcheMois: mx(B.map((b) => cdcDureeMarche(b).mois)), marcheMillesimeMois: mx(B.map((b) => cdcDureeMarche(b).millesimeMois)), source: cdc.source || '' };
  }).filter(Boolean);
}
const ajouterMois = (iso, n) => { if (!isoOK(iso) || !hasNum(n)) return ''; const [y, m, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, m - 1 + num(n), 1)); const fin = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate(); return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, fin)).padStart(2, '0')}`; };
// date du tirage d'un lot (opération de tirage, sinon dateTirage notée sur le lot)
function effDateTirage(db, lotId) { const op = (db.ops || []).find((o) => o && o.type === 'tirage' && o.lotId === lotId && !(typeof estMise === 'function' && estMise(o))); const l = lotById(db, lotId) || {}; return op ? op.date : isoOK(l.dateTirage) ? l.dateTirage : ''; }
// contrôle d'un dégorgement : temps sur lies et date de mise en marché au plus tôt (alertes non bloquantes)
function effDegorgementControle(db, R, lotId, date) {
  const tirage = effDateTirage(db, lotId); const apps = effAppellations(db, R, lotId); const l = (R && R.lots && R.lots[lotId]) || lotById(db, lotId) || {};
  const millesime = /^\d{4}$/.test(String(l.millesime || '')); const mois = typeof moisEntre === 'function' ? moisEntre(tirage, date) : null;
  const alertes = []; let marche = '';
  apps.forEach((a) => {
    if (a.surLiesMois !== null && mois !== null && mois < a.surLiesMois) alertes.push({ type: 'lies', appellation: a.label, msg: `${fmt(mois)} mois sur lies depuis le tirage du ${fmtDate(tirage)} : le cahier des charges « ${a.label} » demande au moins ${fmt(a.surLiesMois)} mois avant le dégorgement.` });
    const mm = millesime && a.marcheMillesimeMois !== null ? a.marcheMillesimeMois : a.marcheMois; if (tirage && mm !== null) { const dm = ajouterMois(tirage, mm); if (dm > marche) marche = dm; }
  });
  return { tirage, mois, millesime, appellations: apps, alertes, marcheDes: marche };
}
// mentions d'une cuvée : un crémant ne porte ni « Grand Cru » ni « Premier Cru » ; son appellation est proposée en tête
function effMentionsFiltrer(apps, mentions) {
  const L = Array.isArray(mentions) ? mentions.slice() : []; const cr = (apps || []).filter((a) => a.cremant);
  if (!cr.length) return L; const sans = L.filter((m) => !/^(grand|premier|1er)\s+cru$/i.test(String(m).trim()));
  return uniq([...cr.map((a) => a.label), ...sans]);
}
// appellations effervescentes de plusieurs lots (vins de base d'une cuvée)
function effAppellationsLots(db, R, lotIds) { const out = {}; (lotIds || []).forEach((id) => effAppellations(db, R, id).forEach((a) => { out[a.appId] = out[a.appId] || a; })); return Object.values(out); }
