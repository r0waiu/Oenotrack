/* ============ COPIES EN CLAIR RETIRÉES DU DOSSIER RELIÉ APRÈS L'ACTIVATION DU CHIFFREMENT (0.125.0-alpha.1) ============
   Constat de 0.124.0-alpha.1 (« non fait ») : quand on active le chiffrement de l'équipe, les documents déjà envoyés en clair (« <id>.pdf »)
   et les copies quotidiennes de la base dans historique/ (« oenotrack-base-AAAA-MM-JJ.json ») restaient lisibles dans le dossier.
   Choix validés : « automatiquement », « corbeille du service », « documents joints et copies de la base dans historique/ ».
   À la synchronisation (33-cloud, étape « 1 ter »), un appareil qui a la clé de l'équipe :
   - documents : pour chaque fichier en clair d'un document de la base, la version chiffrée « <id>.chiffre » est envoyée si elle manque
     (depuis la copie de l'appareil, sinon depuis la copie en clair du dossier), puis la copie en clair est mise à la corbeille ; la copie
     en clair d'un document supprimé (marque meta.supprimes) est mise à la corbeille ; un fichier que la base ne cite pas est laissé ;
   - historique/ : chaque copie de la base en clair est rechiffrée et réécrite sous le même nom (l'ancienne mise à la corbeille, sauf
     dossier de l'ordinateur ou du réseau, où la réécriture la remplace).
   Corbeille du service (Google Drive, OneDrive, Dropbox : récupérable environ 30 jours) ; dossier de l'ordinateur ou du réseau : supprimé.
   Rien dans la base : état de l'appareil (oenotrack-cloud) clairRetire = clé pour laquelle le dossier a été nettoyé, clairBilan.
   Adaptateur : corbeille(dossier, ref, sous), listerHistorique(dossier) → { nom: ref }, lireHistorique(dossier, ref) → texte,
   remplacerHistorique(dossier, nom, texte, ref). */
const CLAIR_HISTORIQUE_RE = /^oenotrack-base-.+\.json$/i;
const CLAIR_LOT_MAX = 2000; // fichiers traités au plus par synchronisation (le reste à la suivante)
// fichiers en clair de documents/ → { aChiffrer [{ id, nom, ref, chiffre (version chiffrée déjà là) }], aJeter [{ id, nom, ref }] }
function clairDocsPlan(noms, db) {
  const N = noms && typeof noms === 'object' ? noms : {}; const presents = new Set(((db && db.docs) || []).filter((d) => d && d.id).map((d) => String(d.id)));
  const supprimes = (db && db.meta && db.meta.supprimes && typeof db.meta.supprimes === 'object') ? db.meta.supprimes : {};
  const aChiffrer = []; const aJeter = [];
  Object.keys(N).sort().forEach((nom) => {
    // version chiffrée (ou fichier qui en dérive) : jamais touchée
    if (/\.chiffre(\.|$)/i.test(nom)) return; const id = docIdDistant(nom); if (!id) return;
    if (presents.has(id)) aChiffrer.push({ id, nom, ref: N[nom], chiffre: !!N[`${id}.chiffre`] });
    else if (supprimes[`docs|${id}`]) aJeter.push({ id, nom, ref: N[nom] });
  });
  return { aChiffrer, aJeter, n: aChiffrer.length + aJeter.length };
}
// copies de la base dans historique/ (noms triés)
function clairHistoriqueNoms(noms) { return Object.keys(noms && typeof noms === 'object' ? noms : {}).filter((n) => CLAIR_HISTORIQUE_RE.test(n)).sort(); }
// phrases du bilan (Sauvegarde & Drive), une par phrase traduite : b = { docs, historique, echecs }
function clairBilanPhrases(b) {
  if (!b) return []; const docs = num(b.docs); const histo = num(b.historique); const ech = num(b.echecs); const out = [];
  if (docs) out.push(docs === 1 ? 'Un document en clair mis à la corbeille du service.' : `${docs} documents en clair mis à la corbeille du service.`);
  if (histo) out.push(histo === 1 ? 'Une copie de la base rechiffrée dans historique/.' : `${histo} copies de la base rechiffrées dans historique/.`);
  if (!docs && !histo && !ech) out.push('Le dossier ne contient plus aucune copie en clair.');
  if (ech) out.push(ech === 1 ? 'Un fichier n’a pas pu être retiré : retirez-le à la main dans le dossier.' : `${ech} fichiers n’ont pas pu être retirés : retirez-les à la main dans le dossier.`);
  return out;
}
const clairBilanTexte = (b) => clairBilanPhrases(b).join(' ');
/**
 * Étape « 1 ter » de cloudSynchroniser : copies en clair retirées du dossier. f : adaptateur ; e : état de l'appareil (modifié en place) ;
 * h : hôte (cleActuelle, docLire, docEnvoi, lireLocale, interrompu, texteChiffre(texte), chiffrerTexte(texte), clairProgres(p | null)) ;
 * docsR : liste déjà lue de documents/ (ou null) ; res : résultat de la synchronisation (clairDocs, clairHistorique, clairEchecs).
 * Le dossier n'est parcouru en entier qu'une fois par clé (e.clairRetire) ; ensuite seulement quand la liste des documents est déjà lue.
 * → liste des documents (à jour)
 */
async function cloudClairRetirer(f, dossier, e, h, docsR, res) {
  if (!h.cleActuelle || !f.corbeille || (h.interrompu && h.interrompu())) return docsR;
  const cle = await h.cleActuelle(); if (!cle) return docsR;
  const complet = e.clairRetire !== cle; if (!complet && !docsR) return docsR;
  if (!docsR) docsR = await f.listerDocs(dossier);
  const plan = clairDocsPlan(docsR, h.lireLocale());
  let histo = []; let H = {}; if (complet && f.listerHistorique) { try { H = await f.listerHistorique(dossier); } catch (er) { if (er && (er.auth || er.reseau)) throw er; H = {}; } histo = clairHistoriqueNoms(H); }
  const total = plan.n + histo.length; let k = 0; let coupe = false; const prog = () => { k += 1; if (h.clairProgres) h.clairProgres({ k, total }); };
  const echec = (er) => { if (er && (er.auth || er.reseau)) throw er; res.clairEchecs += 1; };
  const stop = () => { if ((h.interrompu && h.interrompu()) || k >= CLAIR_LOT_MAX) { coupe = true; return true; } return false; };
  try {
    for (const x of plan.aChiffrer) {
      if (stop()) break; prog();
      try {
        if (!x.chiffre) {
          let b = (e.docsLiberes && e.docsLiberes[x.id]) ? null : await h.docLire(x.id);
          if (!b) b = await f.lireDoc(dossier, x.ref); if (!b) { res.clairEchecs += 1; continue; }
          const deja = h.octetsChiffres ? await h.octetsChiffres(b) : false; // copie déjà chiffrée sous un nom en clair : gardée telle quelle
          const nomC = `${x.id}.chiffre`; const ref = await f.ecrireDoc(dossier, nomC, deja ? b : await h.docEnvoi(b));
          docsR[nomC] = ref; e.docsDistants[x.id] = ref;
        }
        await f.corbeille(dossier, x.ref, 'documents'); delete docsR[x.nom]; res.clairDocs += 1;
        if (e.docsDistants[x.id] === x.ref) e.docsDistants[x.id] = docsR[`${x.id}.chiffre`];
      } catch (er) { echec(er); }
    }
    for (const x of plan.aJeter) {
      if (stop()) break; prog();
      try { await f.corbeille(dossier, x.ref, 'documents'); delete docsR[x.nom]; res.clairDocs += 1; } catch (er) { echec(er); }
    }
    for (const nom of histo) {
      if (stop()) break; prog();
      try {
        const texte = await f.lireHistorique(dossier, H[nom]); if (h.texteChiffre(texte)) continue;
        const t2 = await h.chiffrerTexte(texte); await f.remplacerHistorique(dossier, nom, t2, H[nom]); res.clairHistorique += 1;
      } catch (er) { echec(er); }
    }
  } finally { if (h.clairProgres) h.clairProgres(null); }
  if (!coupe && complet) { e.clairRetire = cle; e.clairBilan = { docs: res.clairDocs, historique: res.clairHistorique, echecs: res.clairEchecs, le: h.maintenant ? h.maintenant() : '' }; }
  else if (!coupe && (res.clairDocs || res.clairEchecs)) { const b0 = e.clairBilan || {}; e.clairBilan = { docs: num(b0.docs) + res.clairDocs, historique: num(b0.historique), echecs: num(b0.echecs) + res.clairEchecs, le: h.maintenant ? h.maintenant() : '' }; }
  return docsR;
}
