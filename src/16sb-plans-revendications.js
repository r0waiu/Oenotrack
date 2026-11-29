/* ============ PLAN DE VINIFICATION — NOUVELLE REVENDICATION (0.58.0-alpha.1, choix validé « colonne copiée ») ============
   À la création d'une revendication (qualifListCont 'add', 31-crud), chaque plan dont les colonnes détaillent les revendications
   (au moins une colonne qui est une revendication de la liste) reçoit la colonne de la nouvelle revendication, juste après sa source :
   la revendication dont les règles d'intrants ont été copiées, sinon Conventionnel, sinon la première du plan. Les valeurs et les doses
   des cases de la source sont copiées (étendues « colonne » et « revendication » ; une ligne « par groupe » couvre déjà toutes les
   revendications). Le plan est marqué « à vérifier » et garde la trace (p.revendicationsAjoutees = [{ id, copieDe, le, par }]).
   Un plan « Toutes » (colonne qui n'est pas une revendication de la liste) couvre déjà la nouvelle revendication : inchangé.
   Les règles de la nouvelle revendication (dose maximale, intrants refusés) s'appliquent ensuite par les alertes du plan.
   Synchronisation : la revendication garde sa source (lists.qualifs[].planCopieDe, planLe) ; à l'ouverture (normalizeDb), un plan créé
   avant elle qui n'a ni sa colonne ni sa trace la reçoit (deux appareils qui ajoutent chacun une revendication : aucune colonne perdue) ;
   une colonne retirée ensuite à la main n'est jamais remise (sa trace reste).
   0.58.0-alpha.2 (audit, lot B) : jour de la revendication en date locale (planJour, comme p.cree ; avant : planLe lu en UTC), trace jamais
   tronquée, horodatage de la complétion à l'ouverture = celui de la revendication (o.le : deux ouvertures écrivent la même chose). */
function planVinifDetailleRevendications(db, p) {
  const Q = new Set(((db.lists && db.lists.qualifs) || []).filter((q) => q && q.id).map((q) => q.id)); Q.add('conv');
  return planVinifListe(p && p.revendications).some((r) => Q.has(r.id) || /^(bio|dem|demeter|hve|vdc|biodyvin)$/i.test(r.id));
}
function planVinifRevendicationAjouter(db, qualifId, copieDe, uid, o) {
  const q = ((db.lists && db.lists.qualifs) || []).find((x) => x && x.id === qualifId); if (!q) return fail('Revendication introuvable.');
  const L = o && o.sansExemple ? (Array.isArray(db.plansVinif) ? db.plansVinif : []) : plansVinifMaterialiser(db); const out = []; const avant = o && o.avant; const le = (o && o.le) || new Date().toISOString();
  L.forEach((p) => {
    if (!p || !planVinifDetailleRevendications(db, p)) return; const R = planVinifListe(p.revendications); if (R.some((r) => r.id === qualifId)) return;
    if ((p.revendicationsAjoutees || []).some((x) => x && x.id === qualifId)) return; // ajoutée puis retirée à la main : jamais remise
    if (avant && p.cree && String(p.cree) >= avant) return; // plan créé le jour de la revendication ou après : ses colonnes sont celles choisies
    const src = R.find((r) => r.id === copieDe) || R.find((r) => r.id === 'conv') || R[0]; if (!src) return;
    const nr = { id: qualifId, label: (typeof qLabel === 'function' && qLabel(qualifId)) || q.label };
    const i = p.revendications.indexOf(src); p.revendications.splice(i + 1, 0, nr);
    const k2 = (k) => { const x = String(k).split('|'); return x.length >= 2 && x[1] === src.id ? [x[0], qualifId, ...x.slice(2)].join('|') : null; };
    (p.lignes || []).forEach((l) => {
      if (!l || l.etendue === 'groupe') return;
      ['valeurs', 'doses'].forEach((c) => { const V = l[c]; if (!V || typeof V !== 'object') return; Object.keys(V).forEach((k) => { const n = k2(k); if (n && V[n] === undefined) V[n] = Array.isArray(V[k]) ? V[k].map((d) => ({ ...d })) : V[k]; }); });
    });
    p.aVerifier = true; delete p.verifiePar; delete p.verifieLe;
    p.revendicationsAjoutees = [...(Array.isArray(p.revendicationsAjoutees) ? p.revendicationsAjoutees : []), { id: qualifId, copieDe: src.id, le, par: uid || '' }];
    p.maj = { par: uid || '', le }; out.push({ id: p.id, nom: p.nom, copieDe: src.id });
  });
  return okr({ plans: out });
}
// à l'ouverture : revendications créées par cette version (planCopieDe) absentes d'un plan plus ancien qui détaille les revendications
function plansVinifRevendicationsCompleter(db) {
  if (!Array.isArray(db.plansVinif) || !db.plansVinif.length) return okr({ n: 0 }); let n = 0;
  const Q = ((db.lists && db.lists.qualifs) || []).filter((q) => q && q.id && q.planCopieDe && q.planLe); if (!Q.length) return okr({ n: 0 });
  // 0.58.0-alpha.2 : plans copiés avant d'être complétés (normalizeDb ne modifie pas la base reçue)
  db.plansVinif = db.plansVinif.map((p) => (p && typeof p === 'object' ? { ...p, ...(Array.isArray(p.revendications) ? { revendications: p.revendications.slice() } : {}),
    ...(Array.isArray(p.lignes) ? { lignes: p.lignes.map((l) => (l && typeof l === 'object' ? { ...l, ...(l.valeurs && typeof l.valeurs === 'object' ? { valeurs: { ...l.valeurs } } : {}), ...(l.doses && typeof l.doses === 'object' ? { doses: { ...l.doses } } : {}) } : l)) } : {}) } : p));
  Q.forEach((q) => { const r = planVinifRevendicationAjouter(db, q.id, q.planCopieDe, '', { sansExemple: true, avant: isoOK(q.planJour) ? q.planJour : String(q.planLe).slice(0, 10), le: q.planLe }); if (r.ok) n += r.plans.length; });
  return okr({ n });
}
