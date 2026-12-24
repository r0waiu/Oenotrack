/* Œnotrack 0.194.0-alpha.1 — partie financière des contrats d'achat masquée.
   Demande de l'exploitation (24/12/2026) : « l'application sert pour l'instant de traçabilité, pas d'outil financier » ; « masque les prix,
   montants et échéances ». Les quantités (engagé, reçu, avenants, hors contrat) restent.
   - un seul interrupteur, FINANCES_AFFICHEES, dans le code (jamais un réglage) : le passer à true remet tout à l'écran ;
   - rien n'est effacé : prix, prix par cru et par cépage, modes de paiement et échéances restent dans la base ; un contrat enregistré les garde
     sans les contrôler ;
   - le moteur garde ses calculs (caMontantDetail, caEcheancesEtat, rpPaye) ; seuls l'écran, les alertes, la pastille et l'export changent ;
   - réserve de propriété : elle se lève par un bouton (finReserveLever = rpContratPayer), sans parler de paiement ; une livraison déjà
     soldée reste levée ;
   - finEssai(true | false | null) : pour les tests seulement, en mémoire. */
const FINANCES_AFFICHEES = false;
let FIN_ESSAI = null;
const financesAffichees = () => (FIN_ESSAI == null ? FINANCES_AFFICHEES : FIN_ESSAI);
function finEssai(v) { FIN_ESSAI = v == null ? null : !!v; return financesAffichees(); }

// libellé d'un type de contrat (« prix plancher » n'est dit que si les prix sont montrés)
const finTypeLabel = (id) => (id === 'cadre' && !financesAffichees() ? 'Contrat-cadre' : caLabel(CA_TYPES, id));
// saisie envoyée par le formulaire : sans prix quand ils sont masqués (le contrat garde les siens)
function finSaisieContrat(f) { if (financesAffichees()) return f; const x = { ...(f || {}) }; delete x.prix; delete x.prixLignes; return x; }
// prix d'une saisie quand ils sont masqués : gardés s'ils sont lisibles, ignorés sinon ; jamais un refus
function finPrixSaisie(db, x) {
  const out = {}; if (x.prix === undefined) return out; const p = caPrixNorm(x.prix); if (p.msg) return out; out.prix = p.prix;
  if (x.prixLignes !== undefined) { const l = caPrixLignesNorm(db, x.prixLignes, p.prix); if (!l.msg) out.prixLignes = l.lignes; }
  return out;
}
const FIN_PRIX_VIDE = () => ({ mode: '', valeur: null, unite: '', texte: '', paiement: '' });

/* ---------- réserve de propriété, sans paiement ---------- */
const FIN_RP_MENTION = 'Calcul indicatif d’après les livraisons et la composition des lots : il ne remplace ni le contrat ni un avis juridique.';
const rpMention = () => (financesAffichees() ? RP_MENTION : FIN_RP_MENTION);
// messages du bouton « Lever la réserve » : [avec les paiements, sans]
const FIN_RP_TEXTES = {
  nom: ['Payé le', 'Levée le'],
  date: ['Indiquez la date du paiement.', 'Indiquez la date de la levée.'],
  futur: ['Le paiement ne peut pas être daté dans le futur.', 'La levée ne peut pas être datée dans le futur.'],
  deja: ['Cette campagne est déjà entièrement payée.', 'La réserve est déjà levée pour cette campagne.'],
  rien: ['Aucun règlement en un geste à annuler pour cette campagne.', 'Aucune levée à annuler pour cette campagne.'] };
const finRpTexte = (k) => FIN_RP_TEXTES[k][financesAffichees() ? 0 : 1];
