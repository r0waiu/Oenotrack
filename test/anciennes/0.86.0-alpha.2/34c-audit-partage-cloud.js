/* ============ MODE AUDIT › DOSSIER EN LIGNE DE L'AUDITEUR (0.84.0-alpha.1) ============
   Google Drive et OneDrive (connexion déjà donnée pour la synchronisation, mêmes autorisations « drive » et « Files.ReadWrite.All ») :
   dossier à part créé pour l'audit (jamais le dossier de synchronisation), partagé en lecture seule avec l'e-mail de l'auditeur — le
   service lui envoie le lien —, pages déposées et supprimées, accès retiré. Dropbox, dossier de l'ordinateur ou réseau : pas de lien
   (pages téléchargées). Mêmes adresses que la synchronisation : aucun hôte ajouté à la politique de sécurité. */
const auditCloudPossible = (fid) => AUDIT_PARTAGE_FOURNISSEURS.includes(fid);
const auditCloudIgnorerAbsent = async (p) => { try { return await p; } catch (e) { if (e && e.introuvable) return null; throw e; } };
async function auditCloudCreerDossier(fid, nom) {
  if (fid === 'google') { const d = await GD.creerDossier(null, nom); const j = await (await GD.api(`/drive/v3/files/${d.id}?fields=webViewLink&supportsAllDrives=true`)).json(); return { id: d.id, nom: d.nom, lien: j.webViewLink || `https://drive.google.com/drive/folders/${d.id}` }; }
  if (fid === 'onedrive') { const d = await MS.creerDossier(null, nom); const j = await (await MS.api(`${MS.item(d)}?$select=webUrl`)).json(); return { id: d.id, nom: d.nom, driveId: d.driveId, lien: j.webUrl || '' }; }
  throw { autre: true, message: 'Partage en ligne possible avec Google Drive ou OneDrive seulement.' };
}
// partage en lecture seule avec une adresse : identifiant de la permission (le service envoie lui-même le lien par e-mail)
async function auditCloudPartager(fid, dossier, email, message) {
  if (fid === 'google') {
    const r = await GD.api(`/drive/v3/files/${dossier.id}/permissions?${qs({ sendNotificationEmail: 'true', emailMessage: message || '', supportsAllDrives: 'true', fields: 'id' })}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'user', role: 'reader', emailAddress: email }) });
    return (await r.json()).id;
  }
  if (fid === 'onedrive') {
    const r = await MS.api(`${MS.item(dossier)}/invite`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ recipients: [{ email }], requireSignIn: true, sendInvitation: true, roles: ['read'], message: message || '' }) });
    const j = await r.json(); return ((j.value || [])[0] || {}).id || '';
  }
  throw { autre: true, message: 'Service de partage inconnu.' };
}
async function auditCloudRetirerAcces(fid, dossier, permId) {
  if (!permId) return null;
  if (fid === 'google') return auditCloudIgnorerAbsent(GD.api(`/drive/v3/files/${dossier.id}/permissions/${permId}?supportsAllDrives=true`, { method: 'DELETE' }));
  if (fid === 'onedrive') return auditCloudIgnorerAbsent(MS.api(`${MS.item(dossier)}/permissions/${permId}`, { method: 'DELETE' }));
  return null;
}
async function auditCloudEnvoyer(fid, dossier, nom, blob) {
  if (fid === 'google') return (await GD.envoyer(dossier.id, nom, blob, blob.type || 'text/html')).id;
  if (fid === 'onedrive') return (await MS.envoyer(dossier, nom, blob, blob.type || 'text/html', null, false)).id;
  throw { autre: true, message: 'Service de partage inconnu.' };
}
async function auditCloudSupprimer(fid, dossier, ref) {
  if (!ref) return null;
  if (fid === 'google') return auditCloudIgnorerAbsent(GD.api(`/drive/v3/files/${ref}?supportsAllDrives=true`, { method: 'DELETE' }));
  if (fid === 'onedrive') return auditCloudIgnorerAbsent(MS.api(MS.item({ ...dossier, id: ref }), { method: 'DELETE' }));
  return null;
}
