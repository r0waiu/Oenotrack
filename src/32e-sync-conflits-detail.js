/* ============ JOURNAL DES CONFLITS DÉTAILLÉ (0.156.0-alpha.1)
   Demande de l'exploitation du 21/12/2026 : « le journal des conflits ne donne pas assez d'information afin de gérer les conflits ».
   Choix validés : différences champ par champ, élément identifié précisément (cuve, lot, volume, n° de bon) avec un lien pour l'ouvrir,
   tri et actions en lot, appareil et heure de chaque version (notés à partir de cette version).
   Une entrée du journal : { cle, id, libelle, garde: 'appareil' | 'drive', nature, autre (version écartée), champs?, date, fichier,
   appareil? (appareil de l'autre version), ici? (cet appareil), leGarde?, leAutre? (heure de chaque version) }. */

// élément tel qu'il est maintenant dans la base (version gardée, ou reprise depuis)
function syncConflitActuel(db, c) {
  // 0.203.0-alpha.1 (audit L1-05) : champ d'un réglage réuni champ par champ (« settings.drm » › « evv »)
  if (c && db && SYNC_SOUS_OBJETS.includes(c.cle)) { let o = db; for (const p of String(c.cle).split('.')) o = o && typeof o === 'object' ? o[p] : null; return o && typeof o === 'object' && !Array.isArray(o) && o[c.id] !== undefined ? o[c.id] : null; }
  if (!c || !db) return null; const [k, sk] = String(c.cle).split('.');
  if (!sk && db[k] && typeof db[k] === 'object' && !Array.isArray(db[k])) return db[k][c.id] !== undefined ? db[k][c.id] : null;
  const arr = sk ? (db[k] || {})[sk] : db[k]; if (!Array.isArray(arr)) return k === c.id ? (db[k] === undefined ? null : db[k]) : null;
  const key = SYNC_CLES[c.cle] || ((x) => x.id); return arr.find((x) => x && String(key(x)) === String(c.id)) || null;
}
// champs sans intérêt pour la personne (horodatages, auteurs, marques internes)
const SYNC_CHAMPS_IGNORES = ['maj', 'majPar', 'le', 'par', 'modifLe', 'modifieLe', 'modifiePar', 'creeLe', 'av', 'seq', 'sig', 'fabricantId', 'outPortionId']; // liens recalculés à l'ouverture : jamais montrés
const SYNC_CHAMPS_LIBELLES = {
  date: 'Date', heure: 'Heure', volL: 'Volume', volMesureL: 'Volume mesuré', kg: 'Poids (kg)', nb: 'Nombre', nbBouteilles: 'Flacons',
  contenantId: 'Contenant', destId: 'Contenant de destination', portionId: 'Cuve source', sourcePortionId: 'Cuve source', sources: 'Cuves sources',
  lotId: 'Lot', sourceLotId: 'Lot source', parentLotId: 'Lot d’origine', lots: 'Lots', fractions: 'Fractions', entrees: 'Moûts reçus',
  lignes: 'Intrants', pertes: 'Pertes', prepUses: 'Préparations', notes: 'Notes', operateurs: 'Opérateurs', champs: 'Champs du formulaire',
  ref: 'N° de bon', apporteurId: 'Partenaire', partenaires: 'Partenaires', fournisseurId: 'Fournisseur', produitId: 'Produit', arrivageId: 'Lot fournisseur',
  nom: 'Nom', code: 'Code', label: 'Libellé', fabricant: 'Fabricant', fabricantId: 'Fiche du fabricant', marques: 'Marques revendues', contact: 'Contact',
  unite: 'Unité', categorie: 'Catégorie', famille: 'Famille', seuil: 'Seuil', actif: 'Actif', masque: 'Masqué', stade: 'Stade', qualif: 'Revendication', qualifId: 'Revendication',
  couleur: 'Couleur', millesime: 'Millésime', cepageId: 'Cépage', cruId: 'Cru', parcelleId: 'Parcelle', tap: 'TAP', sucres: 'Sucres', temp: 'Température',
  densite: 'Densité', valeurs: 'Valeurs', type: 'Type', sousType: 'Opération', statut: 'Statut', volMax: 'Capacité', siteId: 'Site', zoneId: 'Zone',
};
// 0.203.0-alpha.1 (audit L1-05) : noms des réglages réunis champ par champ
const SYNC_SOUS_LIBELLES = { drm: 'DRM', rendementsEncuvage: 'Rendements à l’encuvage', pressoir: 'Pressoir', tirageProfil: 'Profil de tirage', declarationTirage: 'Déclarations de tirage', contratsAchat: 'Contrats d’achat', recolte: 'Déclaration de récolte', qr: 'Étiquettes QR', lotsCuveAuto: 'Lots de cuve automatiques', fermentation: 'Fermentation', partenairesNum: 'Numéros des partenaires', caisses: 'Suivi des caisses' };
const syncConflitChampNom = (c) => { const p = String((c && c.cle) || '').split('.'); return p[0] === 'settings' && p[1] && SYNC_SOUS_LIBELLES[p[1]] && c.id ? `${SYNC_SOUS_LIBELLES[p[1]]} : ${c.id}` : syncChampLibelle(c.cle); };
const syncChampLibelle = (k) => { const base = String(k).split('.')[0]; const l = SYNC_CHAMPS_LIBELLES[base] || base; return String(k).includes('.') ? `${l} (${String(k).split('.').slice(1).join(' › ')})` : l; };
// valeur d'un champ en clair : identifiants traduits en noms, dates, volumes, listes résumées
function syncValeurTexte(db, k, v) {
  if (v === undefined || v === null || v === '') return '—';
  const base = String(k).split('.').pop(); const de = (coll, id, champ) => { const x = ((db && db[coll]) || []).find((y) => y && y.id === id); return x ? (x[champ] || x.nom || x.code || id) : id; };
  if (typeof v === 'boolean') return v ? 'oui' : 'non';
  if (typeof v === 'number') return /volL|vol$|L$/.test(base) ? (typeof fmtL === 'function' ? fmtL(v) : `${v} L`) : (typeof fmt === 'function' ? fmt(v) : String(v));
  if (typeof v === 'string') {
    if (/^(contenantId|destId|sourceContenantId)$/.test(base)) return typeof contName === 'function' ? contName(db, v) : v;
    if (/^(lotId|sourceLotId|parentLotId)$/.test(base)) return de('lots', v, 'code');
    if (base === 'produitId') return de('produits', v, 'nom');
    if (base === 'fournisseurId' || base === 'fabricantId') return de('fournisseurs', v, 'nom');
    if (base === 'apporteurId') return de('apporteurs', v, 'nom');
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return typeof fmtDate === 'function' ? fmtDate(v) : v;
    if (/^\d{4}-\d{2}-\d{2}T/.test(v) && typeof fmtQuand === 'function') return fmtQuand(v);
    return v.length > 160 ? `${v.slice(0, 157)}…` : v;
  }
  if (Array.isArray(v)) {
    if (!v.length) return 'aucun';
    if (v.every((x) => typeof x === 'string' || typeof x === 'number')) return v.map((x) => syncValeurTexte(db, base, x)).join(', ');
    const parts = v.slice(0, 4).map((x) => (x && typeof x === 'object' ? [x.nom || x.label || (x.produitId ? de('produits', x.produitId, 'nom') : '') || (x.contenantId ? syncValeurTexte(db, 'contenantId', x.contenantId) : ''), x.qty != null ? `${fmt(num(x.qty))} ${x.unite || (x.produitId ? (((db && db.produits) || []).find((y) => y && y.id === x.produitId) || {}).unite || '' : '')}`.trim() : x.volL != null ? syncValeurTexte(db, 'volL', num(x.volL)) : ''].filter(Boolean).join(' ') : String(x))).filter(Boolean); // 0.156.0-alpha.2 : .filter sur la liste (avant : sur le texte d'un élément)
    return `${v.length} élément(s)${parts.length ? ` : ${parts.join(' ; ')}${v.length > 4 ? ' ; …' : ''}` : ''}`;
  }
  if (typeof v === 'object') { const e = Object.entries(v).filter(([, x]) => x !== undefined && x !== null && x !== ''); return e.length ? e.slice(0, 4).map(([a, b]) => `${syncChampLibelle(a)} : ${typeof b === 'object' ? '…' : syncValeurTexte(db, a, b)}`).join(' ; ') + (e.length > 4 ? ' ; …' : '') : '—'; }
  return String(v);
}
const syncValeurChemin = (o, k) => String(k).split('.').reduce((x, p) => (x && typeof x === 'object' ? x[p] : undefined), o);
// différences entre la version gardée et l'autre : champs du conflit s'ils ont été notés, sinon champs de premier niveau qui diffèrent
function syncConflitDifferences(db, c, actuel) {
  const a = actuel === undefined ? syncConflitActuel(db, c) : actuel; const b = c && c.autre;
  if (!b || typeof b !== 'object' || !a || typeof a !== 'object') {
    if (a === null || a === undefined || typeof a !== 'object') return b === null || b === undefined || typeof b === 'object' ? [] : [{ cle: c.cle, libelle: syncConflitChampNom(c), garde: syncValeurTexte(db, c.cle, a), autre: syncValeurTexte(db, c.cle, b) }];
    return [];
  }
  const J = (x) => JSON.stringify(x === undefined ? null : x);
  let cles = Array.isArray(c.champs) && c.champs.length ? c.champs.slice() : [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => J(a[k]) !== J(b[k]));
  cles = cles.filter((k) => !SYNC_CHAMPS_IGNORES.includes(String(k).split('.').pop()));
  return cles.map((k) => ({ cle: k, libelle: syncChampLibelle(k), garde: syncValeurTexte(db, k, syncValeurChemin(a, k)), autre: syncValeurTexte(db, k, syncValeurChemin(b, k)), egal: J(syncValeurChemin(a, k)) === J(syncValeurChemin(b, k)) }))
    .filter((x) => !x.egal).slice(0, 30);
}
// précisions pour reconnaître l'élément : cuves, lots, volume, n° de bon, partenaire (opérations) ; code, contact… (autres listes)
function syncConflitPrecisions(db, c, actuel) {
  const x = actuel || (c && c.autre); if (!x || typeof x !== 'object') return [];
  const out = []; const k = String(c.cle).split('.')[0];
  if (k === 'ops') {
    let R = null; try { R = typeof getR === 'function' ? getR(db) : null; } catch (e) { R = null; }
    const conts = R && typeof opConts === 'function' ? opConts(x, R).map((id) => contName(db, id)).filter((n) => n && n !== '—') : [];
    const lots = R && typeof opLots === 'function' ? opLots(x, R).map((id) => { const l = (db.lots || []).find((y) => y && y.id === id); return l ? l.code : ''; }).filter(Boolean) : [];
    if (conts.length) out.push(`cuve : ${conts.slice(0, 4).join(', ')}${conts.length > 4 ? '…' : ''}`);
    if (lots.length) out.push(`lot : ${lots.slice(0, 4).join(', ')}${lots.length > 4 ? '…' : ''}`);
    if (num(x.volL) > 0) out.push(syncValeurTexte(db, 'volL', num(x.volL)));
    if (num(x.kg) > 0) out.push(`${fmt(num(x.kg))} kg`);
    if (x.ref) out.push(`bon ${x.ref}`);
    if (x.apporteurId) out.push(syncValeurTexte(db, 'apporteurId', x.apporteurId));
    if (x.heure) out.push(x.heure);
  } else {
    if (x.code && x.code !== c.libelle) out.push(String(x.code));
    if (x.contact) out.push(String(x.contact).slice(0, 60));
    if (x.date && k !== 'ops') out.push(syncValeurTexte(db, 'date', x.date));
    if (x.lotId) out.push(`lot : ${syncValeurTexte(db, 'lotId', x.lotId)}`);
    if (x.contenantId) out.push(syncValeurTexte(db, 'contenantId', x.contenantId));
  }
  return out;
}
// où ouvrir l'élément : opération (formulaire), lot, contenant, lot fini ; sinon le module de la collection
const SYNC_CONFLIT_MODULES = { produits: ['intrants', 'produits'], arrivages: ['intrants', 'stocks'], fournisseurs: ['intrants', 'fourn'], analyses: ['analyses'], hygiene: ['hygiene'], apporteurs: ['params', 'partenaires'], degustations: ['degustation'], previsions: ['previsions'], parcelles: ['params', 'profil'], crus: ['params', 'profil'] };
function syncConflitOuvrir(db, c) {
  const k = String(c && c.cle).split('.')[0]; const x = c ? syncConflitActuel(db, c) : null;
  if (k === 'ops' && x) return { kind: 'op', type: x.type, id: x.id };
  if (k === 'lots' && x) return { kind: 'lot', id: x.id };
  if (k === 'contenants' && x) return { kind: 'cont', id: x.id };
  if (k === 'lotsFinis' && x) return { kind: 'fini', id: x.id };
  const m = SYNC_CONFLIT_MODULES[k]; return m ? { kind: 'module', tab: m[0], sub: m[1] || null } : null;
}
// détail complet d'une entrée
function syncConflitDetail(db, c) {
  try { return syncConflitDetailBrut(db, c); } catch (e) {
    // 0.156.0-alpha.2 : une entrée de forme inattendue ne bloque jamais le journal (titre gardé, sans détail)
    return { type: syncConflitType(c) || 'élément', titre: String((c && (c.libelle || c.id)) || '—'), precisions: [], differences: [], ouvrir: null, present: false, erreur: true };
  }
}
function syncConflitDetailBrut(db, c) {
  const actuel = syncConflitActuel(db, c);
  return { type: (typeof SYNC_NOMS !== 'undefined' && SYNC_NOMS[String(c.cle).split('.')[0]] || ['élément'])[0], titre: c.libelle || c.id, precisions: syncConflitPrecisions(db, c, actuel), differences: syncConflitDifferences(db, c, actuel), ouvrir: syncConflitOuvrir(db, c), present: actuel !== null };
}
// ---------- tri et actions en lot ----------
const syncConflitType = (c) => String((c && c.cle) || '').split('.')[0];
function syncConflitsTypes(L) { const n = {}; (L || []).forEach((c) => { const t = syncConflitType(c); n[t] = (n[t] || 0) + 1; }); return Object.entries(n).map(([id, nb]) => ({ id, nb, label: (typeof SYNC_NOMS !== 'undefined' && SYNC_NOMS[id] || [id])[0] })).sort((a, b) => b.nb - a.nb); }
// entrées retenues avec leur rang dans le journal (gardé pour les actions) ; filtre par type, par jour du conflit et texte
function syncConflitsFiltrer(L, { type, du, au, q } = {}) {
  const Q = typeof fdCleRech === 'function' ? fdCleRech(q) : String(q || '').toLowerCase();
  return (L || []).map((c, i) => ({ c, i })).filter(({ c }) => {
    if (type && syncConflitType(c) !== type) return false; const j = String(c.date || '').slice(0, 10);
    if (du && (!j || j < du)) return false; if (au && (!j || j > au)) return false;
    if (Q) { const t = typeof fdCleRech === 'function' ? fdCleRech(`${c.libelle || ''} ${c.id || ''} ${c.appareil || ''}`) : `${c.libelle || ''} ${c.id || ''}`.toLowerCase(); if (!t.includes(Q)) return false; }
    return true;
  });
}
// même élément noté plusieurs fois : nombre d'entrées par élément (la plus récente est montrée en premier dans le journal)
function syncConflitsRepetes(L) { const n = {}; (L || []).forEach((c) => { const k = `${c.cle}|${c.id}`; n[k] = (n[k] || 0) + 1; }); return n; }
// garder tel quel : les entrées choisies sont retirées du journal (rien d'autre ne change)
function syncConflitsGarderLot(db, rangs) {
  const S = new Set(rangs || []); if (!S.size) return fail('Aucun conflit choisi.');
  const L = (db.meta && db.meta.syncConflits) || []; const n = L.filter((_, i) => S.has(i)).length; db.meta.syncConflits = L.filter((_, i) => !S.has(i)); return okr({ n });
}
// reprendre l'autre version pour les entrées choisies : une seule fois par élément (l'entrée la plus récente, en tête du journal) ;
// les entrées sans autre version (doublon, restauration) sont laissées dans le journal
function syncConflitsReprendreLot(db, rangs) {
  const S = new Set(rangs || []); if (!S.size) return fail('Aucun conflit choisi.');
  const L = (db.meta && db.meta.syncConflits) || []; const faits = new Set(); const retirer = new Set(); let n = 0; let sans = 0;
  L.forEach((c, i) => {
    if (!S.has(i)) return; if (c.autre === null || c.autre === undefined) { sans += 1; return; }
    const k = `${c.cle}|${c.id}`; if (!faits.has(k)) { const r = conflitReprendre(db, c); if (!r.ok) return; faits.add(k); n += 1; }
    retirer.add(i);
  });
  db.meta.syncConflits = L.filter((_, i) => !retirer.has(i)); return okr({ n, sans });
}
// version gardée en clair, avec l'appareil et l'heure quand ils sont connus
function syncConflitVersionTexte(c) {
  const ici = c.garde !== 'drive'; const app = c.appareil ? `« ${c.appareil} »` : 'l’autre appareil';
  const quand = (iso) => (iso && typeof fmtQuand === 'function' ? fmtQuand(iso) : '');
  return { garde: ici ? `version de cet appareil${c.ici ? ` (« ${c.ici} »)` : ''}` : `version de ${app}`, leGarde: quand(c.leGarde), autre: ici ? `version de ${app}` : `version de cet appareil${c.ici ? ` (« ${c.ici} »)` : ''}`, leAutre: quand(c.leAutre) };
}
