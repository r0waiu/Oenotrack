/* ============ STOCKAGE DRIVE : la base vit dans un dossier Google Drive / OneDrive / Dropbox / de l'ordinateur ============ */
// Local d'abord : chaque appareil garde sa copie (saisie instantanée, coupure de réseau sans perte) et la synchronise avec le
// dossier choisi. Contenu du dossier : oenotrack-base.json (base + en-tête de synchronisation), documents/ (un fichier par
// document joint), historique/ (une copie par jour d'utilisation). Plusieurs appareils et plusieurs personnes peuvent écrire
// dans le même dossier : chaque écriture est conditionnelle (révision) et, si le fichier a changé entre-temps, on relit,
// on réunit (fusion à trois voies de 32-sync.js) puis on réécrit.
//
// Fournisseur (adaptateur) :
//   infoBase(dossier) → null | { rev }                    lireBase(dossier) → null | { texte, rev }
//   ecrireBase(dossier, texte, revAttendue) → { rev }     (lève { conflit: true } si le fichier a changé depuis revAttendue)
//   listerDocs(dossier) → { nomFichier: ref }             lireDoc(dossier, ref) → Blob     ecrireDoc(dossier, nom, blob) → ref
//   ecrireHistorique(dossier, nom, texte) (facultatif)
//   0.125.0-alpha.1 (facultatifs) : corbeille(dossier, ref, sous), listerHistorique(dossier) → { nom: ref }, lireHistorique(dossier, ref) → texte,
//   remplacerHistorique(dossier, nom, texte, ref)
// Erreurs normalisées : { auth: true } (reconnexion), { reseau: true } (hors ligne), { conflit: true }.
const CLOUD_BASE = 'oenotrack-base.json';
const cloudErreur = (er) => (er && (er.auth || er.reseau || er.conflit || er.introuvable || er.plein) ? er : { autre: true, message: (er && er.message) || String(er) });
const docNomDistant = (d) => { const m = /\.[a-z0-9]{1,6}$/i.exec((d && d.nom) || ''); return `${d.id}${m ? m[0].toLowerCase() : ''}`; };
const docIdDistant = (nom) => String(nom || '').split('.')[0];

/**
 * Une synchronisation complète : recevoir (si le fichier a changé), puis envoyer (si cet appareil a du nouveau).
 * h (hôte) : { lireLocale(), appliquer(db), vide(db), snapLire(id), snapEcrire(id, db), construire(db, sync) → texte (ou Promise),
 *              lire(texte) → { db, sync } (ou Promise), docLocal(id) → Promise<bool>, docLire(id) → Promise<Blob|null>, docEcrire(id, blob),
 *              facultatifs (chiffrement, 0.29.0-alpha.1) : docNom(doc) → nom distant, docEnvoi(blob) → Promise<Blob>, docRecu(blob) → Promise<Blob>,
 *              appareil: { tag, nom }, nouvelId(), maintenant() → ISO, aujourdhui() → 'AAAA-MM-JJ' }
 *   0.58.0-alpha.2 (audit A1 à A4, A23) : lire(texte) refuse un fichier en clair quand le chiffrement de l'équipe est actif (erreur
 *   { chiffre, clair }) ; opts.ecraserClair : le fichier en clair n'est pas lu et la version chiffrée de cet appareil le remplace ;
 *   docRecu(blob, doc) → Blob | { blob, garde } | null (document refusé : en clair alors que le chiffrement est actif, ou par la garde des
 *   importations — res.docsRefuses, res.docsGardes = verdicts calculés ici) ; adopter(L, R) → base adoptée (sécurité de l'appareil gardée
 *   pour un non-administrateur) ; conflitsArchiver(liste) : entrées du journal des conflits au-delà de la limite, rangées sur l'appareil ;
 *   changements de sécurité reçus mis en attente (syncQuarantaine, res.quarantaine) et jamais renvoyés (syncSortie) ; construire(base
 *   envoyée, sync, base de l'appareil)
 * e (état de cet appareil, modifié en place) : { rev, syncId, lignee, empreinteDistante, docsDistants, historiqueJour,
 *   docsLiberes { [id]: date } (0.100.0-alpha.1 : copies locales libérées — jamais retéléchargées par la synchronisation, relues à la demande) }
 * 0.124.0-alpha.1 : opts.remplacer (contenu du dossier remplacé par la base de cet appareil, copie de l'ancien dans historique/ →
 *   res.copie, res.remplace) ; h.cleActuelle() → identifiant de la clé de l'équipe sur cet appareil, h.progres({ n, total } | null),
 *   h.uid : documents du dossier rechiffrés (res.rechiffres, res.rechiffreAbsents) ; document reçu chiffré avec une autre clé : sauté
 *   (res.docsAutreCle), la synchronisation continue ; adaptateur : remplacerDoc(dossier, nom, blob, ref) facultatif (réécrit le fichier)
 * 0.125.0-alpha.1 : copies en clair retirées du dossier (33g, res.clairDocs, res.clairHistorique, res.clairEchecs ; e.clairRetire, e.clairBilan) ;
 *   hôte : texteChiffre(texte), chiffrerTexte(texte), octetsChiffres(blob), clairProgres({ k, total } | null) ; adaptateur : corbeille,
 *   listerHistorique, lireHistorique, remplacerHistorique
 * 0.126.0-alpha.2 : le jeu d'exemple ne se réunit jamais et ne va jamais dans un dossier — res.attente.motif = « exempleDossier » (le dossier
 *   le porte, pas cet appareil : rien reçu) ou « exempleSeul » (cet appareil le porte, dossier vide ou d'exemple : rien envoyé)
 * 0.82.0-alpha.1 : vide(db) = baseVierge (30b) ; adoption au premier contact même avec une version commune connue
 * 0.184.0-alpha.1 : copies désarmées renvoyées à la place de l'original (res.desarmes) — hôte : docsDesarmes, docsDesarmesFaits
 * → { recu: fusion|null, adopte: bool, envoye: bool, docsRecus, docsEnvoyes, essais }
 */
// 0.184.0-alpha.1 : h.docsDesarmes() → [ids] notés par la garde des importations ; h.docsDesarmesFaits(ids) : à oublier
async function cloudDocsDesarmes(f, dossier, e, h, docsR, res) {
  if (!h.docsDesarmes || !f.remplacerDoc || (h.interrompu && h.interrompu())) return docsR;
  const L = h.lireLocale(); if (L && L.meta && L.meta.exemple) return docsR; const parId = new Map((L.docs || []).filter((d) => d && d.id).map((d) => [String(d.id), d]));
  const faits = []; res.desarmes = 0;
  for (const id of h.docsDesarmes()) {
    if (h.interrompu && h.interrompu()) break;
    const d = parId.get(String(id)); if (!d) { faits.push(id); continue; }
    if (e.docsLiberes && e.docsLiberes[id]) continue;
    const b = await h.docLire(id); if (!b) continue; if (!docsR) docsR = await f.listerDocs(dossier);
    const nom = h.docNom ? h.docNom(d) : docNomDistant(d); if (!docsR[nom]) { faits.push(id); continue; }
    try { const ref = await f.remplacerDoc(dossier, nom, h.docEnvoi ? await h.docEnvoi(b) : b, docsR[nom]); docsR[nom] = ref; e.docsDistants[id] = ref; res.desarmes += 1; faits.push(id); } catch (er) { if (er && (er.auth || er.reseau || er.chiffre)) { if (faits.length) h.docsDesarmesFaits(faits); throw er; } /* refus du service : nouvel essai à la synchronisation suivante */ }
  }
  if (faits.length) h.docsDesarmesFaits(faits); return docsR;
}
async function cloudSynchroniser(f, dossier, e, h, opts) {
  opts = opts || {}; const res = { recu: null, adopte: false, envoye: false, docsRecus: 0, docsEnvoyes: 0, essais: 0, premier: false, quarantaine: null, docsRefuses: [], docsGardes: {}, clairEcrase: false, docsAutreCle: [], rechiffres: 0, rechiffreAbsents: 0, clairDocs: 0, clairHistorique: 0, clairEchecs: 0 };
  let souchePosee = false; let conflitsEcriture = 0; let reprises = 0; const autres = []; // 0.203.0-alpha.1 : versions recouvertes par notre envoi, à réunir
  e.docsDistants = e.docsDistants || {}; e.lignee = e.lignee || []; e.docsRefuses = e.docsRefuses || {};
  // 0.203.0-alpha.1 (audit L2-01) : contrôle du dernier envoi resté en attente (réseau coupé, page fermée)
  if (e.averifier && !opts.remplacer) autres.push(...(await cloudEnvoiControler(f, dossier, e)).textes);
  for (let essai = 0; essai < 8 && conflitsEcriture < 4; essai += 1) {
    res.essais = essai + 1;
    // 1. recevoir
    let info = await f.infoBase(dossier);
    let docsR = null;
    // 0.124.0-alpha.1 — « Remplacer le contenu du dossier par les données de cet appareil » (opts.remplacer, administrateurs : contrôlé
    // par l'interface) : rien n'est reçu ; l'ancien contenu est d'abord copié dans historique/ (sinon rien n'est remplacé) ; la base de
    // l'appareil ouvre une nouvelle souche, puis est écrite avec un nouveau fil et sans ancêtres : les autres appareils, sans version
    // commune, le voient (syncRemplacementInfo) et choisissent. Jamais le jeu d'exemple.
    if (opts.remplacer) {
      const L0 = h.lireLocale(); if (L0 && L0.meta && L0.meta.exemple) throw { autre: true, message: 'Cet appareil contient le jeu d’exemple : il ne peut pas remplacer le contenu du dossier.' };
      if (info) {
        const r0 = await f.lireBase(dossier);
        if (r0) {
          if (!f.ecrireHistorique) throw { autre: true, message: 'Copie de l’ancien contenu impossible dans ce dossier : rien n’a été remplacé.' };
          const nomCopie = cloudCopieNom(h.maintenant(), essai); try { await f.ecrireHistorique(dossier, nomCopie, r0.texte); } catch (er) { throw er && (er.auth || er.reseau) ? er : { autre: true, message: 'Copie de l’ancien contenu impossible dans le dossier : rien n’a été remplacé.' }; }
          res.copie = `historique/${nomCopie}`; info = { ...info, rev: r0.rev };
        }
      }
      if (!souchePosee) { h.appliquer(baseDossierRemplace(h.lireLocale(), { maintenant: h.maintenant(), appareil: (h.appareil && h.appareil.nom) || '', uid: h.uid || '', dossier: (dossier && dossier.nom) || '' })); souchePosee = true; }
      e.rev = info ? info.rev : null; e.syncId = null; e.lignee = []; e.fil = ''; e.empreinteDistante = ''; cloudSuiviOublier(e); res.remplace = true;
    } else if (info && info.rev !== e.rev) {
      const r = await f.lireBase(dossier);
      let lu = null; // 0.58.0-alpha.2 : fichier en clair refusé (chiffrement de l'équipe actif) ; remplacé seulement sur demande (ecraserClair)
      if (r) { try { lu = await h.lire(r.texte); } catch (er) { if (er && er.clair && opts.ecraserClair) { e.rev = r.rev; res.clairEcrase = true; } else throw er; } }
      if (r && lu) {
        const { db: R, sync } = lu; const idR = (sync && sync.id) || `r${hash36(String(r.rev))}`;
        const chaine = cloudChaine(idR, sync);
        // 0.103.0-alpha.2 : même fil (sync.fil === e.fil) → la dernière version vue sert de version commune, même sortie de la liste des ancêtres ;
        // 0.203.0-alpha.1 (audit L2-01) : seulement si c'est prouvé (33h) — « incertaine » : rien n'est retiré sans marque de suppression
        const com = await cloudBaseCommune(h, e, sync, chaine); const base = com.base; if (com.fil) res.fil = true; if (com.incertaine) res.incertaine = true; if (com.fourche) res.fourche = true;
        if (h.interrompu && h.interrompu()) { res.interrompu = true; return res; } // mis en pause entre-temps (base restaurée…)
        const L = h.lireLocale();
        // 0.82.0-alpha.1 : premier contact (dossier relié ou synchronisation reprise : aucun syncId) d'un appareil vierge (jeu d'exemple, même
        // retouché, ou aucune donnée de l'exploitation — baseVierge) ou « utiliser seulement les données du dossier » : la base du dossier est
        // reprise telle quelle, même quand l'appareil garde un instantané d'une synchronisation d'avant (avant : réunie avec le jeu d'exemple)
        // 0.87.0-alpha.1 (audit F-M3) : point de restauration de la base de l'appareil avant toute reprise du dossier et avant une
        // réunion sans version commune (h.pointRetour : rien n'est perdu, même un jeu d'exemple retouché)
        // 0.126.0-alpha.2 (choix validé « jamais réunir ») : le dossier porte le jeu d'exemple et pas cet appareil — rien n'est reçu, repris
        // ni réuni, quels que soient le choix fait et la version commune ; la personne remplace le contenu du dossier ou en choisit un autre
        if (syncExempleDossier(L, R)) { res.attente = { motif: 'exempleDossier', par: (sync && sync.appareilNom) || '' }; return res; }
        // 0.203.0-alpha.1 : le fichier du dossier est une version déjà contenue dans la nôtre (ancienne version remise à la main) : rien à recevoir
        const ancienne = !!e.syncId && idR !== e.syncId && !opts.adopter && (e.lignee || []).includes(idR); const mien = e.syncId; const maLignee = e.lignee;
        // 0.203.0-alpha.1 (audit L1-01) : appareil sans donnée de cave mais déjà réglé (société, sites, listes, comptes…) — la personne choisit
        const vierge = h.vide(L); const regle = !e.syncId && vierge && !opts.adopter ? baseReglages(L) : [];
        if (regle.length && !opts.reunir) { res.attente = { motif: 'regle', quoi: regle, par: (sync && sync.appareilNom) || '' }; return res; }
        if (ancienne) res.ancienne = true;
        else if (!e.syncId && ((vierge && !regle.length) || opts.adopter)) { if (h.pointRetour) { try { await h.pointRetour(L, 'Avant reprise des données du dossier'); } catch (er) { /* reprise quand même */ } } const A = normalizeDb(clone(R)); h.appliquer(h.adopter ? h.adopter(L, A) : securiteRestaurer(L, A, { admin: false })); res.adopte = true; cloudSuiviOublier(e); }
        else {
          // 0.103.0-alpha.2 : dossier remplacé depuis un autre appareil (remise à zéro, import) ou jeu d'exemple sur cet appareil — jamais
          // réunis d'office : rien n'est reçu ni envoyé, la personne choisit (reprendre les données du dossier, ou réunir exprès)
          { const att = syncRemplacementInfo({ L, R, base, syncId: e.syncId, reunir: opts.reunir, adopter: opts.adopter }); if (att) { res.attente = { ...att, par: (sync && sync.appareilNom) || '' }; return res; } }
          if (!(await cloudReunir(h, e, res, { R, sync, idR, com, chaine }))) { res.interrompu = true; return res; }
        }
        if (!ancienne) {
          e.lignee = res.adopte ? cloudUniques(chaine) : cloudUniques([idR, mien, ...chaine, ...(maLignee || [])]); e.syncId = idR;
          await h.snapEcrire(idR, R, cloudSnapsGardes(e, idR)); cloudChaineNoter(e, idR, chaine); cloudSolideSuivre(e, chaine, h.maintenant());
        }
        e.rev = r.rev; e.empreinteDistante = syncEmpreinte(R); e.fil = (sync && sync.fil) || '';
        e.ecritPar = (sync && sync.appareilNom) || ''; e.ecritLe = (sync && sync.ecritLe) || '';
        // documents cités par la base et absents de cet appareil
        const D = h.lireLocale().docs || []; const manquants = [];
        for (const d of D) if (!(e.docsLiberes && e.docsLiberes[d.id]) && !(await h.docLocal(d.id))) manquants.push(d); // 0.100.0-alpha.1 : copie locale libérée exprès (document « à la demande »)
        if (manquants.length) {
          docsR = await f.listerDocs(dossier); const parId = {}; Object.keys(docsR).forEach((n) => { const id = docIdDistant(n); if (!parId[id] || /\.chiffre$/i.test(n)) parId[id] = docsR[n]; }); // copie chiffrée d'abord (0.29.0-alpha.1)
          for (const d of manquants) {
            const ref = parId[d.id]; if (!ref || e.docsRefuses[d.id] === ref) continue; const b = await f.lireDoc(dossier, ref); if (!b) continue;
            let x; try { x = h.docRecu ? await h.docRecu(b, d) : b; } catch (er) { if (er && er.autreCle) { res.docsAutreCle.push(d.id); continue; } throw er; } // 0.124.0-alpha.1 : pas encore rechiffré avec le nouveau mot de passe — repris plus tard
            const blob = x && typeof x === 'object' && 'blob' in x ? x.blob : x; if (x && x.garde) res.docsGardes[d.id] = x.garde;
            if (!blob) { e.docsRefuses[d.id] = ref; res.docsRefuses.push(d.id); continue; } // 0.58.0-alpha.2 (audit A1, A4) : document refusé, jamais écrit
            await h.docEcrire(d.id, blob); e.docsDistants[d.id] = ref; delete e.docsRefuses[d.id]; if (e.docsLiberes) delete e.docsLiberes[d.id]; res.docsRecus += 1;
          }
        }
      }
    } else if (!info) { e.rev = null; } // dossier vide (ou fichier supprimé) : on (ré)écrit tout
    else if (e.syncId) cloudSolideSuivre(e, [e.syncId, ...(e.lignee || [])], h.maintenant()); // 0.203.0-alpha.1 : notre version est toujours celle du dossier
    // 0.203.0-alpha.1 (audit L2-01, L2-12) : versions recouvertes par notre envoi et fichiers en double réunis avant d'envoyer
    if (!opts.remplacer) {
      if (autres.length) await cloudAutresReunir(h, e, res, autres.splice(0).map((texte) => ({ texte })));
      await cloudDoubles(f, dossier, e, h, res, info, essai === 0 && !!info && info.rev === e.rev && !res.recu);
    }
    // 1 bis. 0.124.0-alpha.1 : documents du dossier rechiffrés après un changement du mot de passe de l'équipe (33f) — tout appareil qui a la
    // nouvelle clé renvoie, depuis sa copie, les documents qui restent (fichier « <id>.chiffre » réécrit à la même place) ; notés par lots
    if (h.cleActuelle && !(h.interrompu && h.interrompu())) {
      const rc = docsRechiffrementEtat(h.lireLocale());
      if (rc && !rc.fini && (await h.cleActuelle()) === rc.cleId) {
        let lot = []; let k = 0; const total = rc.reste.length; const noter = () => { if (lot.length) { h.appliquer(docsRechiffrementNoter(clone(h.lireLocale()), lot)); lot = []; } };
        for (const id of rc.reste) {
          if (h.interrompu && h.interrompu()) break;
          k += 1; if (h.progres) h.progres({ n: rc.n + k - 1, total: rc.total, k, de: total });
          if (e.docsLiberes && e.docsLiberes[id]) { res.rechiffreAbsents += 1; continue; }
          const b = await h.docLire(id); if (!b) { res.rechiffreAbsents += 1; continue; }
          if (!docsR) docsR = await f.listerDocs(dossier);
          const nom = `${id}.chiffre`; const blob = await h.docEnvoi(b);
          const ref = f.remplacerDoc ? await f.remplacerDoc(dossier, nom, blob, docsR[nom] || null) : await f.ecrireDoc(dossier, nom, blob);
          docsR[nom] = ref; e.docsDistants[id] = ref; lot.push(id); res.rechiffres += 1;
          if (lot.length >= DOCS_RECHIFFRE_LOT) noter();
        }
        noter(); if (h.progres) h.progres(null);
      }
    }
    // 1 quater. 0.184.0-alpha.1 : documents désarmés sur cet appareil (contenu actif retiré) dont le dossier garde encore la copie d'origine →
    // la copie propre la remplace, au même nom ; jamais un document libéré, absent ou que le dossier n'a pas (il partira normalement)
    docsR = await cloudDocsDesarmes(f, dossier, e, h, docsR, res);
    // 1 ter. 0.125.0-alpha.1 : copies en clair retirées du dossier une fois le chiffrement de l'équipe actif (33g) — documents (version chiffrée
    // envoyée d'abord, copie en clair à la corbeille du service) et copies de la base dans historique/ (rechiffrées)
    docsR = await cloudClairRetirer(f, dossier, e, h, docsR, res);
    // 2. envoyer (0.38.0-alpha.3 : jamais après une mise en pause — la base restaurée n'écrase pas le dossier partagé)
    if (h.interrompu && h.interrompu()) { res.interrompu = true; return res; }
    const L2 = h.lireLocale(); let S2 = syncSortie(L2); // 0.58.0-alpha.2 : sans la liste d'attente ni les changements de sécurité refusés d'office
    let prev = null; if (e.syncId) { try { prev = await h.snapLire(e.syncId); } catch (er) { prev = null; } S2 = syncMarquesSortie(prev, S2, Date.parse(h.maintenant()) || Date.now()); } // 0.87.0-alpha.1 (audit F-C2)
    if (info && syncEmpreinte(S2) === e.empreinteDistante && !opts.forcer && !res.clairEcrase) return res;
    // 0.103.0-alpha.2 : cet appareil, déjà synchronisé, porte maintenant le jeu d'exemple (base de l'appareil perdue puis exemple rechargé…)
    // et s'apprête à l'envoyer : rien n'est envoyé, la personne choisit.
    // 0.126.0-alpha.2 (choix validé « ne jamais l'envoyer ») : le jeu d'exemple ne va jamais dans un dossier — ni dans un dossier vide, ni à
    // la place d'un fichier supprimé, ni sur un choix exprès. Dernière version vue du dossier = de vraies données → « exemple » (reprendre
    // les données du dossier) ; dossier vide ou jeu d'exemple lui aussi → « exempleSeul ». Sans instantané pour le savoir (stockage vidé),
    // le fichier du dossier est relu et sert de comparaison.
    if (!opts.remplacer && L2.meta && L2.meta.exemple) {
      let vu = null;
      if (info) { vu = prev; if (!vu) { const r0 = await f.lireBase(dossier); const lu0 = r0 ? await h.lire(r0.texte) : null; vu = lu0 ? lu0.db : null; } }
      res.attente = { motif: vu && !(vu.meta && vu.meta.exemple) ? 'exemple' : 'exempleSeul', par: e.ecritPar || '' }; return res;
    }
    for (const d of (L2.docs || [])) {
      if (e.docsDistants[d.id]) continue;
      if (!docsR) { docsR = await f.listerDocs(dossier); }
      const nom = h.docNom ? h.docNom(d) : docNomDistant(d); if (docsR[nom]) { e.docsDistants[d.id] = docsR[nom]; continue; }
      const b = await h.docLire(d.id); if (!b) continue;
      e.docsDistants[d.id] = await f.ecrireDoc(dossier, nom, h.docEnvoi ? await h.docEnvoi(b) : b); res.docsEnvoyes += 1; // chiffré si le chiffrement est actif
    }
    const id = h.nouvelId(); const histoire = cloudUniques([e.syncId, ...e.lignee]); const anc = histoire.slice(0, 20); // 0.203.0-alpha.1 : histoire plus longue à côté des vingt ancêtres (lus par les versions antérieures)
    // 0.103.0-alpha.2 : fil du fichier — repris de la version lue ; nouveau quand le fichier est écrit sans version lue (dossier vide,
    // fichier supprimé) ou quand la version lue n'en avait pas (écrite par une version antérieure)
    const fil = (info && e.fil) || `f${id}`;
    const sync = { id, ancetres: anc, fil, appareil: h.appareil.tag, appareilNom: h.appareil.nom, ecritLe: cloudServiceMaintenant(h), documentsSepares: true, ...(histoire.length > 20 ? { histoire } : {}), ...(cloudEcartDe(h) ? { ecart: cloudEcartDe(h) } : {}), ...(cloudModifService(L2, e, h) ? { modifService: cloudModifService(L2, e, h) } : {}) };
    const texte = await h.construire(S2, sync, L2); // chiffré si le chiffrement est actif (0.29.0-alpha.1) — d'après le réglage de cet appareil
    if (h.interrompu && h.interrompu()) { res.interrompu = true; return res; }
    try {
      // 0.203.0-alpha.1 (audit L2-01) : instantané écrit avant l'envoi — l'envoi peut aboutir sans que la réponse revienne (réseau coupé, page fermée)
      await h.snapEcrire(id, normalizeDb(clone(S2)), cloudSnapsGardes(e, id)); cloudChaineNoter(e, id, [id, ...histoire]);
      // et sa version notée dans notre histoire, gardée aussitôt sur l'appareil (h.suivre) ; oubliée si le service a refusé l'écriture
      const ligneeAvant = e.lignee; e.lignee = cloudUniques([id, ...e.lignee]); if (h.suivre) h.suivre(e);
      let w = null; try { w = await f.ecrireBase(dossier, texte, e.rev || null); } catch (er) { if (er && er.conflit) e.lignee = ligneeAvant; if (er && er.plein) await cloudHistoriqueElaguer(f, dossier, e, h, res); throw er; }
      e.rev = w.rev; e.syncId = id; e.lignee = histoire; e.fil = fil; e.empreinteDistante = syncEmpreinte(S2); e.ecritPar = h.appareil.nom; e.ecritLe = sync.ecritLe; res.envoye = true;
      const jour = h.aujourdhui();
      if (f.ecrireHistorique && e.historiqueJour !== jour) { try { await f.ecrireHistorique(dossier, `oenotrack-base-${jour}.json`, texte); e.historiqueJour = jour; await cloudHistoriqueElaguer(f, dossier, e, h, res); /* 0.203.0-alpha.1 (audit L2-04) */ } catch (er) { /* l'historique ne bloque pas la synchronisation */ } }
      // 0.203.0-alpha.1 (audit L2-01) : un autre envoi est passé au même moment ? relire, réunir et renvoyer (trois fois au plus de suite)
      const v = await cloudEnvoiVerifier(f, dossier, e, h, w); if (!v.relire && !v.textes.length) return res;
      if (opts.remplacer) opts = { ...opts, remplacer: false };
      if (h.interrompu && h.interrompu()) { res.interrompu = true; return res; }
      if (reprises >= 3) { await cloudAutresReunir(h, e, res, v.textes.map((x) => ({ texte: x }))); return res; }
      reprises += 1; res.reprises = reprises; autres.push(...v.textes); continue;
    } catch (er) {
      if (er && er.conflit) { conflitsEcriture += 1; e.rev = CLOUD_A_RELIRE; continue; } // écrit ailleurs entre-temps : relire, réunir, réécrire
      throw er;
    }
  }
  throw { autre: true, message: 'Le fichier du Drive change sans arrêt : nouvel essai dans un instant.' };
}
