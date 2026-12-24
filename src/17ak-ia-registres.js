/* ============ QUESTIONS EN LANGAGE COURANT SUR LES REGISTRES (0.183.0-alpha.1, usage « registresQuestion », niveau 2) ============
   « Les pesées de Chardonnay de plus de 4 000 kg, les plus lourdes d'abord » → l'IA reçoit SEULEMENT la question, la date du jour et la
   description des registres (identifiant, titre, titres des colonnes) ; jamais une ligne ni une valeur. Elle rend un filtre : registre,
   période, colonnes, tri, conditions. Le filtre est contrôlé (iaRegistresLire : tout ce qui est inconnu est écarté et dit), puis appliqué
   ici par le script (iaRegistresAppliquer). Rien n'est enregistré ; l'aperçu de l'envoi montre le texte complet. Interface : 67g. */
const IA_REGISTRES_COL_MAX = 12; const IA_REGISTRES_COND_MAX = 6;
// description envoyée : [{ id, titre, colonnes [clés] }] — le nom de la campagne retiré des titres
const iaRegistresDescription = (regs) => (regs || []).filter((r) => r && r.id && Array.isArray(r.headers) && r.headers.length)
  .map((r) => ({ id: r.id, titre: String(r.title || r.id).replace(/ au \d.*$/, '').replace(/^(Bilan (?:matière|des liqueurs)) .*$/, '$1'), colonnes: tabClesDe(r.headers) }));
const iaRegistresSchema = (D) => ({
  type: 'object', required: ['registre'], properties: {
    registre: { type: 'string', nullable: true, enum: D.map((x) => x.id) },
    periode: { type: 'string', nullable: true, enum: ['campagne_en_cours', 'toutes', 'vendange', 'dates'] }, vendange: { type: 'integer', nullable: true, minimum: 1950, maximum: 2100 },
    du: { type: 'string', nullable: true, maxLength: 10 }, au: { type: 'string', nullable: true, maxLength: 10 },
    colonnes: { type: 'array', nullable: true, maxItems: IA_REGISTRES_COL_MAX, items: { type: 'integer' } },
    tri: { type: 'object', nullable: true, required: ['colonne'], properties: { colonne: { type: 'integer' }, sens: { type: 'string', nullable: true, enum: ['croissant', 'decroissant'] } } },
    conditions: { type: 'array', nullable: true, maxItems: IA_REGISTRES_COND_MAX, items: { type: 'object', required: ['colonne'], properties: { colonne: { type: 'integer' }, contient: { type: 'array', nullable: true, maxItems: 8, items: { type: 'string', maxLength: 60 } }, sauf: { type: 'boolean', nullable: true }, min: { type: 'number', nullable: true }, max: { type: 'number', nullable: true } } } },
    explication: { type: 'string', nullable: true, maxLength: 240 },
  },
});
function iaRegistresPrompt(question, regs, o) {
  const D = iaRegistresDescription(regs); const auj = (o && o.aujourdhui) || todayISO();
  const system = 'Tu traduis une question posée par une cave (vinification) en filtre sur UN de ses registres. Tu ne vois aucune donnée de la cave : seulement les titres des registres et de leurs colonnes. Tu choisis le registre, la période, les colonnes utiles, le tri et les conditions ; le filtre est appliqué ensuite sur l’appareil. Désigne chaque colonne par son numéro dans le registre choisi. Une condition porte sur une seule colonne : « contient » = un ou plusieurs mots, l’un d’eux suffit (racines courtes, sans article : « chardonnay », « soutir ») ; « sauf » = vrai pour exclure ces mots ; « min » et « max » = bornes d’une colonne de nombres, dans l’unité écrite dans le titre de la colonne (les volumes sont en hL). Toutes les conditions doivent être remplies. N’invente ni colonne ni registre. Si aucun registre ne répond à la question, réponds registre = null et dis pourquoi en une phrase.';
  const texte = `Aujourd’hui : ${auj}.\nQuestion de l’utilisateur :\n${iaDonnee(String(question || '').trim().slice(0, 400), 'question')}\n\nPériode : « campagne_en_cours » (par défaut), « toutes », « vendange » avec l’année des vendanges (vendange = 2025 pour la campagne 2025-2026), ou « dates » avec du et au (AAAA-MM-JJ).\nColonnes : au plus ${IA_REGISTRES_COL_MAX}, dans l’ordre d’affichage ; null = toutes.\n\nRegistres (identifiant | titre | colonnes) :\n${D.map((r) => `- ${r.id} | ${r.titre} | ${r.colonnes.map((c, i) => `${i + 1}=${c}`).join(' ; ')}`).join('\n')}\n\nExemple : question « quelles pesées de meunier dépassent 5 tonnes ? » → {"registre":"pesees","periode":"campagne_en_cours","colonnes":null,"tri":{"colonne":<n° de la colonne du poids net>,"sens":"decroissant"},"conditions":[{"colonne":<n° de la colonne du cépage>,"contient":["meunier"]},{"colonne":<n° de la colonne du poids net>,"min":5000}],"explication":"Pesées de meunier de 5 000 kg et plus."}\n\nRéponds par l’objet JSON demandé.`;
  return { system, texte, schema: iaRegistresSchema(D), nom: 'question_registres' };
}
// réponse contrôlée → { ok, reg, periode (réglage de tableau), colonnes [clés], tri, conditions [{ cle, contient, sauf, min, max }], avert [], explication }
function iaRegistresLire(v, regs, o) {
  const x = v && typeof v === 'object' ? v : {}; const D = iaRegistresDescription(regs); const r = D.find((y) => y.id === x.registre); const explication = String(x.explication || '').trim().slice(0, 240);
  if (!r) return { ok: false, msg: 'Aucun registre ne répond à cette question : reformulez-la, ou choisissez un registre.', explication };
  const avert = []; const col = (n) => r.colonnes[Math.round(num(n)) - 1] || ''; const inconnue = () => { if (!avert.includes('Une colonne inconnue a été ignorée.')) avert.push('Une colonne inconnue a été ignorée.'); };
  let periode = {};
  if (x.periode === 'toutes') periode = { mode: 'tout' };
  else if (x.periode === 'vendange' && Number.isInteger(x.vendange)) { const c = ((o && o.campagnes) || []).find((y) => y && String(y.debut || '').slice(0, 4) === String(x.vendange)); periode = c ? { mode: 'campagne', campId: c.id } : { mode: 'dates', du: `${x.vendange}-08-01`, au: `${x.vendange + 1}-07-31` }; }
  else if (x.periode === 'dates') { const du = isoValide(String(x.du || '')) ? x.du : ''; const au = isoValide(String(x.au || '')) ? x.au : ''; if ((du || au) && !(du && au && du > au)) periode = { mode: 'dates', ...(du ? { du } : {}), ...(au ? { au } : {}) }; else avert.push('Dates non reconnues : la campagne en cours est montrée.'); }
  const colonnes = []; (Array.isArray(x.colonnes) ? x.colonnes : []).forEach((n) => { const c = col(n); if (!c) inconnue(); else if (!colonnes.includes(c)) colonnes.push(c); });
  let tri = null; if (x.tri && x.tri.colonne != null) { const c = col(x.tri.colonne); if (c) tri = { col: c, sens: x.tri.sens === 'decroissant' ? 'desc' : 'asc' }; else inconnue(); }
  const conditions = []; (Array.isArray(x.conditions) ? x.conditions : []).slice(0, IA_REGISTRES_COND_MAX).forEach((k) => { if (!k || typeof k !== 'object') return; const c = col(k.colonne); if (!c) { inconnue(); return; }
    const contient = uniq((Array.isArray(k.contient) ? k.contient : []).map((t) => String(t || '').trim().slice(0, 60)).filter(Boolean)); const min = hasNum(k.min) ? num(k.min) : null; const max = hasNum(k.max) ? num(k.max) : null;
    if (contient.length || min != null || max != null) conditions.push({ cle: c, contient, sauf: !!k.sauf && contient.length > 0, min, max }); });
  // une colonne qui sert au tri ou à une condition reste visible
  if (colonnes.length) [...conditions.map((k) => k.cle), ...(tri ? [tri.col] : [])].forEach((c) => { if (!colonnes.includes(c)) colonnes.push(c); });
  return { ok: true, reg: r.id, titre: r.titre, periode, colonnes, tri, conditions, avert, explication };
}
// phrase d'une condition, montrée avant le tableau
function iaRegistresCondTexte(k) {
  const L = []; if (k.contient.length) L.push(k.sauf ? `sans « ${k.contient.join(' », « ')} »` : `contient « ${k.contient.join(' » ou « ')} »`);
  if (k.min != null) L.push(`au moins ${fmt(k.min)}`); if (k.max != null) L.push(`au plus ${fmt(k.max)}`); return L.join(', ');
}
function iaRegistresCondOk(v, k) {
  const t = tabTexteValeur(v); if (k.contient.length) { const n = norm(t); const y = k.contient.some((c) => n.includes(norm(c))); if (k.sauf ? y : !y) return false; }
  if (k.min == null && k.max == null) return true; const x = typeof v === 'number' ? { t: 'n', v } : tabValeur(t); if (x.t !== 'n') return false;
  return (k.min == null || x.v >= k.min) && (k.max == null || x.v <= k.max);
}
// filtre appliqué aux lignes du registre → { titres, lignes } (données du registre inchangées)
function iaRegistresAppliquer(headers, rows, x) {
  const cles = tabClesDe(headers); const conds = x.conditions.filter((k) => cles.includes(k.cle)); const L = (rows || []).filter((l) => conds.every((k) => iaRegistresCondOk(l[cles.indexOf(k.cle)], k)));
  const ordre = x.colonnes.filter((c) => cles.includes(c)); return tabAppliquerDonnees(headers, L, { ...(ordre.length ? { ordre: [...ordre, ...cles.filter((c) => !ordre.includes(c))], masquees: cles.filter((c) => !ordre.includes(c)) } : {}), ...(x.tri ? { tri: x.tri } : {}) }, {});
}
