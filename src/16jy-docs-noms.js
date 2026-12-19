/* ============ NOM DES DOCUMENTS (0.149.0-alpha.1) ============
   Demande de l'exploitation (19/12/2026, capture des documents d'un fournisseur) : « pouvoir nommer les documents — je me moque du nom du
   fichier téléchargé, je veux pouvoir modifier le nom dans l'application — pour tous les documents consultables ». Choix validés :
   « ✎ Renommer » partout où un document est listé et dans la visionneuse ; nom du fichier d'origine gardé et affiché discrètement ;
   nom proposé d'office pour les documents des fournisseurs (type, organisme, années), modifiable ; fichier téléchargé sous le nom choisi.
   Données : db.docs[].titre (nom choisi ; absent = nom du fichier `nom`, inchangé, lu par les versions antérieures), .titreLe, .titrePar.
   Le moteur ne dépend d'aucune fonction de l'interface. */
const DOC_TITRE_MAX = 200;
const docTitreNet = (t) => String(t == null ? '' : t).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
// nom affiché d'un document : le nom choisi, sinon le nom du fichier
const docNom = (d) => (d ? docTitreNet(d.titre) || String(d.nom || '') || 'Document' : 'Document');
// le document a-t-il un nom choisi différent du nom du fichier ?
const docRenomme = (d) => !!(d && docTitreNet(d.titre) && docTitreNet(d.titre) !== String(d.nom || ''));
// extension du fichier d'origine (« .pdf ») ; '' sans extension reconnue
const docExtension = (nom) => { const m = /(\.[A-Za-z0-9]{1,8})$/.exec(String(nom || '')); return m ? m[1].toLowerCase() : ''; };
// nom du fichier téléchargé : le nom choisi (caractères interdits remplacés) + l'extension d'origine
function docNomFichier(d) {
  if (!docRenomme(d)) return String((d && d.nom) || 'document');
  const ext = docExtension(d.nom); let base = docTitreNet(d.titre).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/^\.+/, '');
  if (ext && base.toLowerCase().endsWith(ext)) base = base.slice(0, -ext.length).trim();
  return `${(base || 'document').slice(0, 150)}${ext}`;
}
// renommer : titre vide ou égal au nom du fichier = nom d'origine rétabli
function docTitreSet(db, id, titre, uid, maintenant) {
  const d = (db.docs || []).find((x) => x && x.id === id); if (!d) return fail('Document introuvable.');
  const t = docTitreNet(titre); if (t.length > DOC_TITRE_MAX) return fail(`Nom trop long (${DOC_TITRE_MAX} caractères au plus).`, { champ: 'titre' });
  if (!t || t === String(d.nom || '')) { delete d.titre; delete d.titreLe; delete d.titrePar; return okr({ titre: '' }); }
  d.titre = t; d.titreLe = maintenant || new Date().toISOString(); if (uid) d.titrePar = uid; else delete d.titrePar;
  return okr({ titre: t });
}
// recherche : le nom choisi et le nom du fichier
const docCorrespond = (d, q) => { const n = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); const Q = n(q).trim(); return !Q || n(docNom(d)).includes(Q) || n(d && d.nom).includes(Q); };

/* ---------- nom proposé pour un document de fournisseur ---------- */
// « Certificat bio (UE 2018/848) — Ecocert — 2026-2028 » ; années de validité (une seule si égales ; « depuis 2025 » sans fin)
function fdDocNomPropose(db, x) {
  if (!x) return ''; const ty = typeof fdTypeNom === 'function' ? fdTypeNom(x.type) : ''; const a1 = String(x.debut || '').slice(0, 4); const a2 = String(x.fin || '').slice(0, 4);
  const per = a1 && a2 ? (a1 === a2 ? a1 : `${a1}-${a2}`) : a2 ? `jusqu’en ${a2}` : a1 ? `depuis ${a1}` : '';
  return [ty, String(x.organisme || '').trim(), per].filter(Boolean).join(' — ').slice(0, DOC_TITRE_MAX);
}
// fichiers d'un document de fournisseur encore sous leur nom d'origine → nom proposé (jamais un document déjà renommé)
function fdDocNommerFichiers(db, docId, uid, maintenant) {
  const x = typeof fdDoc === 'function' ? fdDoc(db, docId) : null; if (!x) return okr({ n: 0 }); const t = fdDocNomPropose(db, x); if (!t) return okr({ n: 0 });
  let n = 0; (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'fournisseurDoc' && d.cible.id === docId && !docTitreNet(d.titre)).forEach((d) => { if (docTitreSet(db, d.id, t, uid, maintenant).ok) n += 1; });
  return okr({ n });
}
