/* ============ LANGUE DE L'INTERFACE (0.24.0-alpha.1) : traduction à l'affichage, choix de la langue ============
   Un observateur traduit les textes de la page dès qu'ils s'affichent (texte des éléments, et attributs placeholder, title,
   aria-label, alt) d'après les dictionnaires (17b ; tables 17c à 17h) ; revenir au français remet les textes d'origine. Jamais traduits :
   champs de saisie, zones marquées translate="no" (données, noms des langues). La langue est un réglage de l'appareil (localStorage).
   0.24.0-alpha.2 : une phrase faite de plusieurs nœuds texte voisins est traduite d'un bloc (voir texte()).
   0.85.0-alpha.1 : une icône d'Œnotrack (span.oei, 40-icones.jsx) entre deux nœuds texte fait partie de la phrase : « 🖨 Imprimer »,
   « Pressurage → cuvée » sont traduits d'un bloc (caractère de l'icône compris), puis recoupés aux mêmes icônes (iconesRedecouper).
   0.94.0-alpha.1 : l'observateur ne tourne que pour une langue autre que le français (lancé au changement de langue, arrêté au retour
   au français une fois les textes d'origine remis) : en français, aucune mutation de la page n'est plus examinée. */
const TRAD_ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
const Traducteur = (() => {
  const orig = new WeakMap(); // nœud texte → { fr, tr } ; élément → { attr: { fr, tr } }
  let obs = null;
  // 0.104.0-alpha.1 : un libellé marqué translate="yes" dans une zone de données (translate="no") est traduit — la zone la plus proche décide
  const exclu = (el) => { if (!el) return true; if (!el.closest) return false; const z = el.closest('[translate="no"],[translate="yes"],.notranslate,textarea,[contenteditable="true"],script,style,.oei'); return !!z && !(z.getAttribute && z.getAttribute('translate') === 'yes'); };
  // Une phrase JSX « Texte {valeur} suite » donne plusieurs nœuds texte voisins : on la traduit d'un bloc (tables exactes ou
  // motifs précis) dans le premier nœud, les autres gardant une espace sans largeur (ZW, « vidé par nous ») ; sinon nœud par nœud.
  const ZW = '\u200b';
  const estIcone = (x) => !!(x && x.nodeType === 1 && x.classList && x.classList.contains('oei'));
  const lie = (x) => !!x && (x.nodeType === 3 || estIcone(x)); // nœud texte ou icône : même phrase
  const voisins = (n) => { let a = n; while (lie(a.previousSibling)) a = a.previousSibling; const L = []; for (let x = a; lie(x); x = x.nextSibling) L.push(x); return L; };
  const frDe = (x) => { const o = orig.get(x); const v = x.nodeValue; return o && o.tr === v ? o.fr : v; }; // texte français du nœud
  function texte1(n, fr) {
    const v = n.nodeValue; const o = orig.get(n);
    // 0.89.0-alpha.1 (audit E-C1) : un nombre seul (« 12,50 ») prend aussi le séparateur décimal de la langue
    if (!fr || !(/[A-Za-zÀ-ÿ]/.test(fr) || nombresALocaliser(fr, LANGUE))) { if (o) { orig.set(n, { fr, tr: fr }); if (v !== fr) n.nodeValue = fr; } return; }
    const s = fr.trim(); const tr = LANGUE === 'fr' ? s : traduireAffiche(s);
    const nv = tr === s ? fr : fr.replace(s, () => tr);
    orig.set(n, { fr, tr: nv }); if (nv !== v) n.nodeValue = nv;
  }
  // phrase coupée par des icônes : traduite d'un bloc puis recoupée aux mêmes icônes ; false si elle ne se recoupe pas
  function texteIcones(L) {
    const T = L.filter((x) => x.nodeType === 3); const frs = T.map(frDe);
    const icones = []; const segments = [[]]; let fr = '';
    for (const x of L) {
      if (x.nodeType === 3) { segments[segments.length - 1].push(x); fr += frs[T.indexOf(x)]; } else { const c = x.getAttribute('data-c') || ''; icones.push(c); segments.push([]); fr += c; }
    }
    const s = fr.trim(); if (!/[A-Za-zÀ-ÿ]/.test(s)) return false;
    const tr = traduire(s, LANGUE, 0, T.length > 1); if (tr === s) return false;
    const morceaux = iconesRedecouper(fr.replace(s, () => tr), icones, segments.map((g) => g.length)); if (!morceaux) return false;
    segments.forEach((g, k) => g.forEach((x, i) => { const v = i ? ZW : (morceaux[k] || ZW); orig.set(x, { fr: frs[T.indexOf(x)], tr: v }); if (x.nodeValue !== v) x.nodeValue = v; }));
    return true;
  }
  // 0.197.0-alpha.1 : donnée (translate="no") — jamais traduite, mais son nombre suivi d'une unité prend le séparateur décimal de la langue
  function donnee(n, p) {
    const o = orig.get(n); const v = n.nodeValue; if (!o && !nombresALocaliser(v, LANGUE)) return;
    if (p.closest && p.closest('textarea,[contenteditable="true"],script,style,.oei,[data-nombre-erreur]')) return;
    const fr = o && o.tr === v ? o.fr : v; const tr = nombresDonneesLocaliser(fr, LANGUE); if (o || tr !== v) orig.set(n, { fr, tr }); if (tr !== v) n.nodeValue = tr;
  }
  function texte(n) {
    const p = n.parentElement; if (!p) return; if (exclu(p)) { donnee(n, p); return; }
    let L = voisins(n); if (LANGUE === 'fr' && !L.some((x) => orig.has(x))) return; // en français : rien à faire pour un texte jamais traduit
    if (L.some(estIcone)) {
      if (LANGUE !== 'fr' && texteIcones(L)) return;
      // phrase sans traduction : comme avant les icônes, un seul nœud texte reste en français (jamais un mot traduit seul au milieu d'une
      // phrase française) ; plusieurs nœuds : chacun traduit seul
      const T = L.filter((x) => x.nodeType === 3);
      if (LANGUE !== 'fr' && T.length === 1) { const x = T[0]; const fr = frDe(x); const nv = nombresLocaliser(fr, LANGUE); if (orig.has(x) || x.nodeValue !== nv) { orig.set(x, { fr, tr: nv }); if (x.nodeValue !== nv) x.nodeValue = nv; } return; }
      T.forEach((x) => texte1(x, frDe(x))); return;
    }
    const frs = L.map(frDe);
    if (L.length > 1 && LANGUE !== 'fr') {
      const fr = frs.join(''); const s = fr.trim();
      const tr = /[A-Za-zÀ-ÿ]/.test(s) ? traduire(s, LANGUE, 0, true) : s;
      if (tr !== s) { const nv = fr.replace(s, () => tr); L.forEach((x, i) => { const v = i ? ZW : nv; orig.set(x, { fr: frs[i], tr: v }); if (x.nodeValue !== v) x.nodeValue = v; }); return; }
    }
    L.forEach((x, i) => texte1(x, frs[i]));
  }
  // nœuds retirés (React) : les phrases restantes de l'élément sont recalculées
  function retraduire(el) { if (!el || el.nodeType !== 1) return; for (const c of Array.from(el.childNodes)) if (c.nodeType === 3 && !lie(c.previousSibling)) texte(c); else if (estIcone(c) && !lie(c.previousSibling)) { const t = voisins(c).find((x) => x.nodeType === 3); if (t) texte(t); } }
  function attrs(el) {
    if (!el.getAttribute) return; let o = orig.get(el); if (LANGUE === 'fr' && !o) return;
    // 0.89.0-alpha.1 : l'indication et le nom d'une zone de texte sont de l'interface (seul son contenu est une donnée)
    if (el.tagName === 'TEXTAREA' ? exclu(el.parentElement) : exclu(el)) return;
    for (const a of TRAD_ATTRS) {
      const v = el.getAttribute(a); if (!v || !(/[A-Za-zÀ-ÿ]/.test(v) || (o && o[a]) || nombresALocaliser(v, LANGUE))) continue;
      const x = o && o[a]; const fr = x && x.tr === v ? x.fr : v; const tr = LANGUE === 'fr' ? fr : traduireAffiche(fr.trim());
      if (!o) { o = {}; orig.set(el, o); } o[a] = { fr, tr }; if (tr !== v) el.setAttribute(a, tr);
    }
  }
  function parcourir(racine) {
    if (!racine) return;
    if (racine.nodeType === 3) { texte(racine); return; }
    if (racine.nodeType !== 1 && racine.nodeType !== 11) return;
    if (racine.nodeType === 1) attrs(racine);
    const w = document.createTreeWalker(racine, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    let n = w.nextNode(); while (n) { if (n.nodeType === 3) texte(n); else attrs(n); n = w.nextNode(); }
  }
  function demarrer() {
    // 0.94.0-alpha.1 (audit, lot 9) : en français rien n'est à traduire — l'observateur n'est lancé que pour une autre langue
    if (obs || LANGUE === 'fr' || typeof MutationObserver === 'undefined' || !document.body) return;
    obs = new MutationObserver((ms) => { for (const m of ms) { if (m.type === 'characterData') texte(m.target); else if (m.type === 'attributes') attrs(m.target); else { m.addedNodes.forEach(parcourir); if (m.removedNodes.length || Array.from(m.addedNodes).some(estIcone)) retraduire(m.target); } } });
    obs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: TRAD_ATTRS });
  }
  // nouvelle langue : toute la page repasse par le français puis par la langue choisie
  // 0.94.0-alpha.1 : retour au français → textes d'origine remis, puis observateur arrêté (ses propres écritures en attente sont écartées)
  function arreter() { if (!obs) return; try { obs.takeRecords(); obs.disconnect(); } catch (e) { /* ignoré */ } obs = null; }
  function appliquer() { try { document.documentElement.lang = LANGUE; } catch (e) { /* ignoré */ } demarrer(); parcourir(document.body); if (LANGUE === 'fr') arreter(); }
  return { demarrer, appliquer, actif: () => !!obs };
})();
function langueChanger(id) {
  if (!langueConnue(id)) return; LANGUE = id;
  try { window.localStorage.setItem(LANGUE_KEY, id); } catch (e) { /* stockage indisponible : choix gardé pour la séance */ }
  Traducteur.appliquer(); try { window.dispatchEvent(new Event('oenotrack-langue')); } catch (e) { /* ignoré */ }
}
// au chargement : langue de l'appareil (ou du navigateur à la toute première ouverture), observateur lancé avant le premier affichage
(() => {
  let stockee = null; let base = false; let nav = ['fr'];
  try { stockee = window.localStorage.getItem(LANGUE_KEY); base = !!window.localStorage.getItem(STORAGE_KEY) || OLD_STORAGE_KEYS.some((k) => !!window.localStorage.getItem(k)); } catch (e) { /* ignoré */ }
  try { nav = navigator.languages && navigator.languages.length ? Array.from(navigator.languages) : [navigator.language]; } catch (e) { /* ignoré */ }
  LANGUE = langueInitiale({ stockee, base, navigateur: nav });
  try { if (!langueConnue(stockee)) window.localStorage.setItem(LANGUE_KEY, LANGUE); } catch (e) { /* ignoré */ }
  try { document.documentElement.lang = LANGUE; } catch (e) { /* ignoré */ }
  Traducteur.demarrer();
})();
// langue courante, pour un composant qui compose lui-même un texte d'une zone non traduite automatiquement (translate="no")
function useLangue() {
  const [lg, setLg] = useState(LANGUE);
  useEffect(() => { const f = () => setLg(LANGUE); window.addEventListener('oenotrack-langue', f); return () => window.removeEventListener('oenotrack-langue', f); }, []);
  return lg;
}
// choix de la langue : noms des langues jamais traduits
function LangueChoix({ compact, className }) {
  const [lg, setLg] = useState(LANGUE);
  useEffect(() => { const f = () => setLg(LANGUE); window.addEventListener('oenotrack-langue', f); return () => window.removeEventListener('oenotrack-langue', f); }, []);
  return (
    <label className={cx('langue-choix', compact && 'langue-compacte', className)} translate="no" title="Langue · Language · Idioma · Lingua · Sprache · Língua">
      <span aria-hidden="true">🌐</span>
      <ListeSelect className="inp" value={lg} onChange={(e) => langueChanger(e.target.value)} aria-label="Langue / Language" data-langue="">
        {LANGUES.map((l) => <option key={l.id} value={l.id}>{l.nom}</option>)}
      </ListeSelect>
    </label>
  );
}
