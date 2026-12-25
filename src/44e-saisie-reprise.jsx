/* ============ SAISIE FERMÉE, À REPRENDRE (0.198.0-alpha.1, audit E-M4) ============
   Choix validés : une saisie d'opération se ferme sans question, et aucun brouillon n'est gardé sur l'appareil. Si quelque chose avait été
   saisi, le message « Saisie fermée · Reprendre » rouvre le même formulaire tel quel pendant dix secondes (durée d'un message avec action).
   `fermer = useSaisieReprise(Formulaire, props, { f, … }, onClose, { reprise, actif, garder, abandon })` remplace `onClose` là où la personne
   ferme (Échap, retour, « Annuler ») — jamais après un enregistrement. Le formulaire rouvert reçoit `reprise` = l'état rendu.
   garder() : appelé avant la fermeture quand la saisie peut être reprise ; abandon(état) : la saisie n'a pas été reprise à temps. */
const SAISIE_ABANDON_MS = 10500;
function useSaisieReprise(C, props, etat, onClose, o) {
  const { toast, rouvrirSaisie } = useApp(); const { reprise = null, actif = true, garder, abandon } = o || {};
  // état de départ : suit les valeurs proposées d'office tant que la personne n'a touché à rien
  const depart = useRef(etat); const touche = useRef(false); if (!touche.current) depart.current = etat;
  useEffect(() => { const t = () => { touche.current = true; }; const E = ['pointerdown', 'keydown', 'input']; E.forEach((e) => window.addEventListener(e, t, true)); return () => E.forEach((e) => window.removeEventListener(e, t, true)); }, []);
  return () => {
    const saisi = actif && !!rouvrirSaisie && (!!reprise || canon(etat) !== canon(depart.current)); if (saisi && garder) garder();
    onClose(); if (!saisi) return;
    let repris = false; toast('Saisie fermée.', null, { label: '↺ Reprendre', fn: () => { repris = true; rouvrirSaisie(C, { ...props, reprise: etat }); } });
    if (abandon) setTimeout(() => { if (!repris) abandon(etat); }, SAISIE_ABANDON_MS);
  };
}
