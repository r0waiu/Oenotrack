/* ============ ASSISTANT IA — MODÈLE INSTALLÉ SUR L'ORDINATEUR (0.58.0-alpha.1) ============
   Guide pas à pas pour un utilisateur non informaticien : Ollama ou LM Studio (logiciels gratuits qui font tourner un modèle d'IA sur
   l'ordinateur), installation, modèle conseillé, autorisation d'Œnotrack (origine de la page), détection du service et de ses modèles,
   puis réglage « Autre service compatible OpenAI » à l'adresse locale. Rien ne sort alors de l'ordinateur.
   - IA_LOCAUX : outils pris en charge (adresse par défaut, site de téléchargement, modèles conseillés) ;
   - iaLocalOs, iaLocalOrigine, iaLocalEtapes : étapes selon l'outil, le système et l'adresse de la page (commande à copier) ;
   - iaLocalDetecter(fetch) : service trouvé (modèles), démarré mais Œnotrack non autorisé (réponse opaque sans CORS), ou absent ;
   - iaLocalAppliquer(c, …) : réglage de cet appareil (c.local = { outil, url, modele, le }, plus fournisseur « perso » et son adresse) ;
   - assistant commun : db.settings.ia.localPoste = true → chaque poste utilise le modèle installé sur son propre ordinateur
     (adresse et modèle de c.local s'ils sont réglés sur l'appareil, sinon ceux du réglage commun) ; une version antérieure garde le champ
     et utilise l'adresse commune (http://localhost… désigne de toute façon l'ordinateur de chaque poste). */
const IA_LOCAUX = [
  { id: 'ollama', nom: 'Ollama', url: 'http://localhost:11434/v1', base: 'http://localhost:11434/', site: 'https://ollama.com/download',
    modeles: [{ id: 'gemma3:4b', label: 'gemma3:4b', taille: '3,3 Go', pour: 'ordinateur courant (8 Go de mémoire), lit aussi les photos' }, { id: 'gemma3:12b', label: 'gemma3:12b', taille: '8,1 Go', pour: 'ordinateur récent (16 Go de mémoire ou plus), meilleures réponses' }] },
  { id: 'lmstudio', nom: 'LM Studio', url: 'http://localhost:1234/v1', base: 'http://localhost:1234/', site: 'https://lmstudio.ai/download',
    modeles: [{ id: 'gemma-3-4b', label: 'Gemma 3 4B', taille: '3 Go environ', pour: 'ordinateur courant (8 Go de mémoire), lit aussi les photos' }, { id: 'gemma-3-12b', label: 'Gemma 3 12B', taille: '8 Go environ', pour: 'ordinateur récent (16 Go de mémoire ou plus), meilleures réponses' }] },
];
const iaLocalDef = (id) => IA_LOCAUX.find((x) => x.id === id) || null;
// système de l'ordinateur d'après le navigateur (Windows, macOS, Linux) ; inconnu → Windows (le plus courant)
function iaLocalOs(ua) { const s = String(ua || '').toLowerCase(); if (/mac os|macintosh|iphone|ipad/.test(s)) return 'mac'; if (/linux|x11|cros/.test(s) && !/android/.test(s)) return 'linux'; return 'windows'; }
const IA_LOCAL_OS = [['windows', 'Windows'], ['mac', 'macOS'], ['linux', 'Linux']];
// origine à autoriser : celle de la page (https://oenotrack.pages.dev…). 0.58.0-alpha.2 (audit A8) : plus jamais « * » (toutes les pages web
// pourraient alors parler au modèle) — fichier ouvert depuis l'ordinateur (origine « null ») : le site officiel, que le guide invite à utiliser
const iaLocalFichierSeul = (o) => { const s = String(o || '').trim(); return !s || s === 'null' || /^file:/i.test(s); };
function iaLocalOrigine(o) { const s = String(o || '').trim(); return iaLocalFichierSeul(s) ? OENOTRACK_SITE : s.replace(/\/+$/, ''); }
// commande qui autorise Œnotrack à appeler Ollama (variable OLLAMA_ORIGINS), selon le système
// 0.68.0-alpha.2 (audit des prompts, lot 3, P1-7) : et allonge le contexte (OLLAMA_CONTEXT_LENGTH) : Ollama ne garde par défaut que 4 096
// jetons et coupe le DÉBUT d'une demande plus longue (consignes comprises) — la seule demande de codification en compte environ 4 000
const IA_LOCAL_CONTEXTE = 16384; const IA_LOCAL_CONTEXTE_DEFAUT = 4096;
function iaLocalCommandeOllama(os, origine) {
  const o = iaLocalOrigine(origine); const n = IA_LOCAL_CONTEXTE;
  if (os === 'mac') return `launchctl setenv OLLAMA_ORIGINS "${o}"\nlaunchctl setenv OLLAMA_CONTEXT_LENGTH ${n}`;
  if (os === 'linux') return `sudo systemctl edit ollama.service\n# ajoutez sous [Service] :\nEnvironment="OLLAMA_ORIGINS=${o}"\nEnvironment="OLLAMA_CONTEXT_LENGTH=${n}"\nsudo systemctl restart ollama`;
  return `setx OLLAMA_ORIGINS "${o}"\nsetx OLLAMA_CONTEXT_LENGTH ${n}`;
}
// étapes du guide : { id, titre, texte, commande?, lien?, modeles? }
function iaLocalEtapes(outilId, os, origine) {
  const T = iaLocalDef(outilId) || IA_LOCAUX[0]; const o = iaLocalOrigine(origine); const osNom = (IA_LOCAL_OS.find((x) => x[0] === os) || IA_LOCAL_OS[0])[1];
  // 0.58.0-alpha.2 : fichier seul (cuverie.html ouvert depuis l'ordinateur) → site officiel ou adresse http://localhost ; n'autoriser que l'adresse d'Œnotrack
  const fichier = iaLocalFichierSeul(origine) ? `Œnotrack est ouvert ici comme un fichier de l’ordinateur : un fichier ne peut pas être autorisé seul. Ouvrez Œnotrack sur le site officiel (${OENOTRACK_SITE}, déjà rempli ci-dessous) ou servez-le à une adresse http://localhost, puis reprenez cette étape depuis cette adresse. ` : '';
  if (T.id === 'lmstudio') return [
    { id: 'installer', titre: 'Installer LM Studio', texte: `Téléchargez LM Studio pour ${osNom} sur son site officiel, puis installez-le comme un logiciel ordinaire (gratuit).`, lien: T.site },
    { id: 'modele', titre: 'Télécharger un modèle', texte: 'Ouvrez LM Studio, cliquez sur la loupe (« Discover »), cherchez le modèle conseillé ci-dessous et cliquez sur « Download ». Le téléchargement est long (plusieurs Go) : une seule fois.', modeles: T.modeles },
    { id: 'autoriser', titre: 'Démarrer le serveur et autoriser Œnotrack', texte: 'Dans LM Studio, ouvrez l’onglet « Developer », chargez le modèle en réglant « Context Length » sur 16384 (assez pour lire un document), puis activez « Start server » (adresse http://localhost:1234). Dans les réglages du serveur, cochez « Enable CORS » : c’est ce qui autorise Œnotrack, ouvert dans votre navigateur, à lui parler.', avert: `${fichier}Attention : « Enable CORS » autorise toutes les pages web ouvertes dans ce navigateur à utiliser le modèle, pas seulement Œnotrack. N’ouvrez pas d’autres sites pendant que le serveur tourne, et arrêtez le serveur (« Stop server ») après usage.` },
    { id: 'relier', titre: 'Relier à Œnotrack', texte: 'Laissez LM Studio ouvert, puis cliquez sur « 🔎 Détecter » : Œnotrack trouve le serveur et ses modèles. Choisissez le modèle et cliquez sur « Utiliser ce modèle ». Si le navigateur demande l’autorisation d’accéder aux appareils du réseau local, acceptez.' },
  ];
  return [
    { id: 'installer', titre: 'Installer Ollama', texte: `Téléchargez Ollama pour ${osNom} sur son site officiel, puis installez-le comme un logiciel ordinaire (gratuit). Il démarre tout seul avec l’ordinateur (icône près de l’horloge).`, lien: T.site },
    { id: 'modele', titre: 'Télécharger un modèle', texte: 'Ouvrez l’application Ollama, choisissez le modèle conseillé dans la liste des modèles et envoyez-lui un premier message : il se télécharge (plusieurs Go, une seule fois). Ou tapez la commande ci-dessous dans un terminal.', modeles: T.modeles, commande: `ollama pull ${T.modeles[0].id}` },
    { id: 'autoriser', titre: 'Autoriser Œnotrack', texte: os === 'linux' ? 'Ollama n’accepte que les pages qu’on lui autorise. Dans un terminal, tapez les lignes ci-dessous (adresse de cette page déjà remplie ; la ligne OLLAMA_CONTEXT_LENGTH donne au modèle assez de mémoire pour lire un document) :' : `Ollama n’accepte que les pages qu’on lui autorise. Ouvrez un terminal (${os === 'mac' ? 'application « Terminal »' : 'menu Démarrer › « Invite de commandes »'}), collez les deux lignes ci-dessous (adresse de cette page déjà remplie ; la seconde donne au modèle assez de mémoire pour lire un document) et validez. Puis quittez Ollama (clic droit sur son icône › « Quit ») et rouvrez-le.`, commande: iaLocalCommandeOllama(os, o), avert: `${fichier}N’autorisez que l’adresse d’Œnotrack (${o}) : jamais « * », qui laisserait toutes les pages web utiliser le modèle de cet ordinateur.` },
    { id: 'relier', titre: 'Relier à Œnotrack', texte: 'Cliquez sur « 🔎 Détecter » : Œnotrack trouve Ollama et vos modèles. Choisissez le modèle et cliquez sur « Utiliser ce modèle ». Si le navigateur demande l’autorisation d’accéder aux appareils du réseau local, acceptez.' },
  ];
}
// détection : pour chaque outil, liste des modèles (/v1/models) ; sinon appel sans lecture (mode no-cors) pour savoir s'il est démarré
// → [{ outil, url, etat: 'ok' | 'bloque' | 'absent', modeles: [ids] }] ; fetchFn injecté (tests), délai court
async function iaLocalDetecter(fetchFn, o) {
  const F = fetchFn || (typeof fetch === 'function' ? fetch : null); const delai = (o && o.delai) || 2500; const out = [];
  const avecDelai = (p) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('délai')), delai))]);
  for (const T of IA_LOCAUX) {
    const r = { outil: T.id, nom: T.nom, url: T.url, etat: 'absent', modeles: [] };
    if (!F) { out.push(r); continue; }
    try {
      const rep = await avecDelai(F(`${T.url}/models`, { method: 'GET' }));
      if (rep && rep.ok) { const j = await rep.json().catch(() => ({})); r.etat = 'ok'; r.modeles = (Array.isArray(j && j.data) ? j.data : Array.isArray(j && j.models) ? j.models : []).map((m) => String((m && (m.id || m.name || m.model)) || '')).filter(Boolean); }
    } catch (e) {
      try { await avecDelai(F(T.base, { method: 'GET', mode: 'no-cors' })); r.etat = 'bloque'; } catch (e2) { r.etat = 'absent'; }
    }
    out.push(r);
  }
  return out;
}
// réglage de cet appareil : service « perso » à l'adresse locale, modèle choisi, et souvenir du modèle local (c.local)
function iaLocalAppliquer(c, outilId, url, modele, le) {
  const T = iaLocalDef(outilId); const u = String(url || (T && T.url) || '').trim().replace(/\/+$/, ''); const m = String(modele || '').trim();
  if (!T) return fail('Outil inconnu (Ollama ou LM Studio).'); if (!iaAdresseLocale(u)) return fail('Adresse locale attendue (http://localhost…).'); if (!m) return fail('Choisissez un modèle.');
  const c0 = c || {}; const local = { outil: T.id, url: u, modele: m.slice(0, 120), le: le || new Date().toISOString() };
  // 0.169.0-alpha.1 : le modèle local prend la place « s-perso » (une version antérieure le retrouve), sans clé, et devient l'assistant par défaut ;
  // un service en ligne compatible qui l'occupait reste dans la liste des assistants (17aj), avec sa clé
  const L = iaAssistants(c0); const s = iaAssistantPlace('perso'); const la = L.find((a) => a.id === s); const enLigne = !!la && la.pret && !iaAdresseLocale(la.url); const n = iaAssistantIdLibre(L);
  const a = { id: s, nom: la && !enLigne && la.pret ? la.nom : iaAssistantNomLibre(c0, T.nom), fournisseur: 'perso', modele: local.modele, modeleSaisi: local.modele, url: u, cle: '', pret: true };
  const choix = {}; Object.keys(c0.choixUsages || {}).forEach((k) => { choix[k] = enLigne && c0.choixUsages[k] === s ? n : c0.choixUsages[k]; });
  const R = iaAssistantsPoser({ ...c0, choixUsages: choix }, [...L.filter((x) => x !== la), ...(enLigne ? [{ ...la, id: n }] : []), a], { defaut: s });
  return okr({ config: { ...R.config, local, ...(c0.source === 'espace' ? { source: 'auto' } : {}) } });
}
// modèle local de cet appareil (réglé par le guide) ou null
function iaLocalDeConfig(c) { const l = c && c.local; if (!l || typeof l !== 'object' || !iaAdresseLocale(l.url) || !String(l.modele || '').trim()) return null; return { outil: iaLocalDef(l.outil) ? l.outil : '', url: String(l.url).replace(/\/+$/, ''), modele: String(l.modele).trim(), le: l.le || '' }; }
// assistant commun « modèle de chaque poste » : réglage proposé à l'administrateur (aucune clé)
function iaEspaceLocalPoste(db, outilId, modele, uid) {
  const T = iaLocalDef(outilId) || IA_LOCAUX[0];
  return iaEspaceRegler(db, { fournisseur: 'perso', url: T.url, modele: String(modele || T.modeles[0].id), localPoste: true, cle: '' }, uid);
}

// 0.68.0-alpha.2 (lot 3, P1-7) : demande longue pour un modèle installé sur l'ordinateur → avertissement (une fois par session) ; estimation
// grossière : 3,5 caractères par jeton, 800 jetons par image ; seuil : contexte par défaut d'Ollama moins la place de la réponse
let _iaLocalAvertDit = false;
function iaLocalContexteAvert(c, o, dejaDit) {
  if (!c || c.fournisseur !== 'perso' || !(typeof iaAdresseLocale === 'function' && iaAdresseLocale(c.url))) return '';
  const O = o || {}; const jetons = Math.round((String(O.system || '').length + String(O.texte || '').length) / 3.5 + (Array.isArray(O.images) ? O.images.length : 0) * 800);
  if (jetons <= IA_LOCAL_CONTEXTE_DEFAUT - 600) return '';
  if (dejaDit === undefined ? _iaLocalAvertDit : dejaDit) return ''; if (dejaDit === undefined) _iaLocalAvertDit = true;
  return `Demande longue (environ ${fmt(Math.round(jetons / 100) * 100)} jetons) pour le modèle installé sur cet ordinateur : si son contexte n’a pas été allongé (Ollama garde ${fmt(IA_LOCAL_CONTEXTE_DEFAUT)} jetons par défaut), le début de la demande est perdu et la réponse peut être fausse. Voir Paramètres › 🤖 Assistant IA › « Modèle d’IA installé sur cet ordinateur », étape « Autoriser Œnotrack ».`;
}
