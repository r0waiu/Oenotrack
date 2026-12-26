/* ============ LISTES DE CHOIX HOMOGÈNES (0.158.0-alpha.1)
   Demande de l'exploitation du 21/12/2026 : « homogénéiser l'esthétique des listes, dans tous les choix de liste ». Choix validés : menu
   Œnotrack partout (ordinateur et téléphone), même menu pour la saisie libre avec « Utiliser « … » », précision à droite quand elle aide.
   ListeSelect remplace <select> partout (mêmes attributs, mêmes <option> / <optgroup>) : la liste native reste dans la page, invisible et
   focalisable (clavier, lecteurs d'écran, tests), le champ et le menu visibles sont ceux d'Œnotrack (comme les listes à recherche, Combo). */
/* 0.197.0-alpha.1 : recherche dans le menu d'une longue liste (plus de LISTE_LONGUE choix) — au clavier, taper cherche aussitôt ; menu posé
   hors de la fiche quand un parent transformé le couperait. */
const LISTE_LONGUE = 12;
// choix qui contiennent tous les mots tapés (libellé, précision ou titre du groupe ; aussi dans la langue affichée)
function listeFiltrer(L, q, traduire) {
  const M = norm(q || '').split(/\s+/).filter(Boolean); if (!M.length) return L;
  return L.filter((o) => { const t = norm([o.label, o.sub, o.group, !o.donnee && traduire ? traduire(o.label) : ''].join(' ')); return M.every((m) => t.includes(m)); });
}
// un parent transformé (il devient la référence du menu) qui coupe son contenu : le menu, s'il en sort, serait rogné
function listeCoupee(el, r) {
  const boite = (n) => { const s = getComputedStyle(n); return s.transform !== 'none' || s.perspective !== 'none' || s.filter !== 'none' || (s.backdropFilter && s.backdropFilter !== 'none') || /paint|layout|strict|content/.test(s.contain || ''); };
  let n = el && el.parentElement; while (n && n !== document.body && !boite(n)) n = n.parentElement;
  for (; n && n !== document.body; n = n.parentElement) { if (getComputedStyle(n).overflow === 'visible') continue; const b = n.getBoundingClientRect(); if (r.top < b.top - 1 || r.bas > b.bottom + 1 || r.left < b.left - 1 || r.droite > b.right + 1) return true; }
  return false;
}
const LISTE_TAILLE_MAX = 60; // libellés gardés pour la largeur du champ (comme une liste native : largeur du plus long)
// texte d'un élément React (libellé d'une option)
function listeTexte(x) {
  if (x == null || x === false || x === true) return ''; if (typeof x === 'string' || typeof x === 'number') return String(x);
  if (Array.isArray(x)) return x.map(listeTexte).join(''); if (x.props) return listeTexte(x.props.children); return '';
}
// options d'une liste écrite en <option> / <optgroup> (fragments et tableaux compris)
function listeOptionsDe(children) {
  const out = []; const voir = (ch, group) => React.Children.forEach(ch, (c) => {
    if (!c || typeof c !== 'object') return;
    if (c.type === React.Fragment) { voir(c.props.children, group); return; }
    if (c.type === 'optgroup') { voir(c.props.children, c.props.label || group); return; }
    if (c.type !== 'option') return; const p = c.props || {}; const label = listeTexte(p.children);
    out.push({ value: String(p.value != null ? p.value : label), label, disabled: !!p.disabled, group: group || p['data-group'] || '', sub: p['data-sub'] || '', donnee: p.translate === 'no', hidden: !!p.hidden });
  }); voir(children, ''); return out;
}
/* 0.203.0-alpha.1 (audit L6c-01) : une liste dont le formulaire ne connaît pas la valeur (vide, ou choix qui n'existe plus) affiche
   « Choisir… », jamais la première option ; la liste native porte la même indication, donc choisir n'importe quelle option prévient
   toujours le formulaire. Repère : data-liste-vide. Une liste sans valeur du tout (non reliée à un formulaire) garde la première option. */
const LISTE_INDICATION = 'Choisir…';
const listeChoisie = (O, v, reliee) => O.find((o) => o.value === v) || (reliee ? null : O.find((o) => !o.disabled && !o.hidden)) || null;
function ListeSelect(props) {
  const { className, style, children, value: valeurRecue, defaultValue, onChange, disabled, onKeyDown, ...rest } = props;
  // « value » donné mais indéfini : le champ du formulaire est vide (React le prendrait pour une liste libre qui montre sa première option)
  const reliee = 'value' in props; const value = reliee && valeurRecue == null ? '' : valeurRecue;
  const sel = useRef(null); const champ = useRef(null); const menu = useRef(null); const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [open, setOpen] = useState(false); const [hi, setHi] = useState(-1); const [pos, setPos] = useState(null); const [cur, setCur] = useState(defaultValue != null ? String(defaultValue) : null);
  const [q, setQ] = useState(''); const [dehorsParent, setDehorsParent] = useState(false);
  const O = useMemo(() => listeOptionsDe(children), [children]);
  const v = reliee ? String(value) : (cur != null ? cur : (O[0] ? O[0].value : ''));
  const choisie = listeChoisie(O, v, reliee); const vide = reliee && !choisie; const tous = O.filter((o) => !o.hidden); const longue = tous.length > LISTE_LONGUE;
  const vis = longue && open ? listeFiltrer(tous, q, (t) => traduireAffiche(t, LANGUE)) : tous;
  const chercher = (x) => { setQ(x); const L = listeFiltrer(tous, x, (t) => traduireAffiche(t, LANGUE)); setHi(x ? L.findIndex((o) => !o.disabled) : Math.max(0, L.findIndex((o) => o.value === (choisie && choisie.value)))); };
  // position du menu sous le champ (au-dessus s'il manque de place), en coordonnées de la fenêtre
  const placer = () => { const el = champ.current; if (!el) return; const r = el.getBoundingClientRect(); const H = Math.min(300, 8 + tous.length * 36); const bas = window.innerHeight - r.bottom;
    const haut = bas < H + 8 && r.top > bas; const width = Math.max(r.width, longue ? 200 : 160); const left = Math.max(4, Math.min(r.left, window.innerWidth - width - 4)); const top = haut ? Math.max(4, r.top - H - 3) : r.bottom + 3;
    setDehorsParent(listeCoupee(el, { left, droite: left + width, top, bas: top + H }));
    setPos({ left, width, top, bas: haut ? window.innerHeight - r.top + 3 : null }); };
  const ouvrir = () => { if (disabled) return; setQ(''); placer(); setHi(Math.max(0, tous.findIndex((o) => o.value === (choisie && choisie.value)))); setOpen(true); };
  const fermer = () => { setOpen(false); setPos(null); setQ(''); };
  // choix : la liste native reçoit la valeur et l'événement « change » (l'onChange d'origine est appelé tel quel)
  const choisir = (o) => {
    if (!o || o.disabled) return; const el = sel.current; fermer(); if (!el) return;
    // liste non reliée jamais touchée : l'option montrée n'a pas encore été transmise
    if (el.value !== o.value || (!reliee && cur == null)) { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(el, o.value); el.dispatchEvent(new Event('change', { bubbles: true })); }
    try { el.focus({ preventScroll: true }); } catch (e) { /* champ retiré */ }
  };
  useEffect(() => {
    if (!open) return undefined;
    const dehors = (e) => { if (champ.current && champ.current.contains(e.target)) return; if (menu.current && menu.current.contains(e.target)) return; fermer(); };
    const bouge = (e) => { if (menu.current && menu.current.contains(e.target)) return; placer(); };
    document.addEventListener('pointerdown', dehors, true); window.addEventListener('scroll', bouge, true); window.addEventListener('resize', placer);
    return () => { document.removeEventListener('pointerdown', dehors, true); window.removeEventListener('scroll', bouge, true); window.removeEventListener('resize', placer); };
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  // un parent transformé (fiche qui s'ouvre) décale un élément « fixed » : le menu est recalé sur la position voulue
  React.useLayoutEffect(() => { const m = menu.current; if (!open || !m || !pos) return; const r = m.getBoundingClientRect(); const dx = r.left - pos.left; const dy = pos.bas != null ? r.bottom - (window.innerHeight - pos.bas) : r.top - pos.top;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) { m.style.left = `${pos.left - dx}px`; if (pos.bas != null) m.style.bottom = `${pos.bas + dy}px`; else m.style.top = `${pos.top - dy}px`; } }, [open, pos, dehorsParent]);
  useEffect(() => { if (!open || !menu.current) return; const el = menu.current.querySelector(`[data-i="${hi}"]`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }, [hi, open]);
  const pas = (d) => setHi((h) => { let i = h; if (!vis.length) return -1; for (let k = 0; k < vis.length; k += 1) { i = Math.min(vis.length - 1, Math.max(0, i + d)); if (!vis[i].disabled) return i; if (i === 0 || i === vis.length - 1) break; } return h; });
  const touche = (e) => {
    if (onKeyDown) onKeyDown(e); if (e.defaultPrevented) return;
    if (!open) { if (['Enter', ' ', 'F4', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); ouvrir(); } return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); pas(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); pas(-1); }
    else if (e.key === 'Home') { e.preventDefault(); setHi(0); } else if (e.key === 'End') { e.preventDefault(); setHi(vis.length - 1); }
    else if (e.key === 'Enter' || (e.key === ' ' && !q)) { e.preventDefault(); choisir(vis[hi]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); }
    else if (e.key === 'Tab') fermer();
    else if (longue && e.key === 'Backspace') { e.preventDefault(); chercher(q.slice(0, -1)); }
    else if (longue && e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); chercher(q + e.key); }
    else if (e.key.length === 1) { const k = norm(e.key); const i = vis.findIndex((o, j) => j > hi && norm(o.label).startsWith(k)); const j = i >= 0 ? i : vis.findIndex((o) => norm(o.label).startsWith(k)); if (j >= 0) { e.preventDefault(); setHi(j); } }
  };
  // champ de recherche : ses propres touches (flèches, Entrée, Échap comme dans la liste)
  const toucheQ = (e) => { if (['ArrowDown', 'ArrowUp', 'Enter', 'Escape', 'Tab'].includes(e.key)) touche(e); };
  const tailles = tous.length <= LISTE_TAILLE_MAX ? tous : [];
  const porter = (x) => (dehorsParent && typeof ReactDOM !== 'undefined' && ReactDOM.createPortal ? ReactDOM.createPortal(x, document.body) : x);
  return (
    <span ref={champ} className={cx(className, 'liste-champ', open && 'ouvert', disabled && 'dis')} style={style} data-liste="" data-liste-vide={vide ? '' : undefined}
      onClick={(e) => e.preventDefault() /* dans une étiquette <label>, le clic ouvrirait aussi la liste native */}
      onMouseDown={(e) => { if (menu.current && menu.current.contains(e.target)) return; e.preventDefault(); if (open) fermer(); else { ouvrir(); if (e.nativeEvent && e.nativeEvent.pointerType !== 'touch') { try { sel.current.focus({ preventScroll: true }); } catch (err) { /* */ } } } }}>
      <select ref={sel} {...rest} className="liste-natif" value={reliee ? v : undefined} defaultValue={reliee ? undefined : defaultValue} disabled={disabled}
        onChange={(e) => { setCur(e.target.value); if (onChange) onChange(e); }} onKeyDown={touche} aria-expanded={open} aria-controls={open ? `ls${uid}` : undefined}
        aria-activedescendant={open && vis[hi] ? `ls${uid}-${hi}` : undefined}>{vide ? <option value={v} hidden data-liste-indication="">{LISTE_INDICATION}</option> : null}{children}</select>
      <span className="liste-texte" aria-hidden="true">
        {tailles.map((o) => <span key={o.value} className="liste-taille" translate={o.donnee ? 'no' : undefined}>{o.label}</span>)}
        {vide ? <span className="liste-taille">{LISTE_INDICATION}</span> : null}
        <span className={cx('liste-valeur', vide && 'liste-indication')} translate={choisie && choisie.donnee ? 'no' : undefined}>{choisie ? choisie.label : LISTE_INDICATION}</span>
      </span>
      {choisie && choisie.sub ? <span className="liste-sub" aria-hidden="true">{choisie.sub}</span> : null}
      <span className="liste-chevron" aria-hidden="true" />
      {open && pos ? porter(
        <ul id={`ls${uid}`} ref={menu} role="listbox" className={cx('combo-list liste-menu', longue && 'longue')} aria-label={rest['aria-label']} data-liste-longue={longue ? (dehorsParent ? 'hors' : 'oui') : undefined} style={{ position: 'fixed', left: pos.left, top: pos.bas != null ? 'auto' : pos.top, bottom: pos.bas != null ? pos.bas : 'auto', minWidth: pos.width, maxWidth: `min(420px, calc(100vw - ${Math.round(pos.left) + 8}px))`, width: 'max-content', right: 'auto' }} onClick={(e) => e.stopPropagation()} onMouseDown={(e) => { e.stopPropagation(); if (e.target.tagName !== 'INPUT') e.preventDefault(); }}>
          {longue ? <li role="presentation" className="liste-cherche"><input className="inp" type="text" value={q} onChange={(e) => chercher(e.target.value)} onKeyDown={toucheQ} placeholder="Rechercher…" aria-label="Rechercher dans la liste" autoComplete="off" data-liste-recherche="" /></li> : null}
          {vis.length ? vis.map((o, i) => [
            o.group && (i === 0 || vis[i - 1].group !== o.group) ? <li key={`g${i}`} role="presentation" className="combo-g">{o.group}</li> : null,
            <li key={`o${i}`} id={`ls${uid}-${i}`} data-i={i} role="option" aria-selected={o.value === v} aria-disabled={o.disabled || undefined} data-liste-option={o.value}
              className={cx('combo-o', i === hi && 'hi', o.value === v && 'sel', o.disabled && 'dis')} onMouseEnter={() => setHi(i)} onClick={() => choisir(o)}>
              <span className="min-w-0 liste-option" translate={o.donnee ? 'no' : undefined}>{o.label || ' '}</span>{o.sub ? <span className="combo-sub">{o.sub}</span> : null}</li>,
          ]) : <li className="combo-none">{q ? 'Aucun choix ne correspond.' : 'Aucun choix.'}</li>}
        </ul>) : null}
    </span>
  );
}
// 0.203.0-alpha.1 (audit L6c-01) : un seul choix raisonnable (seul = sa valeur, '' sinon) → posé dans l'état du formulaire, et dit sous la liste ;
// il suit la date tant que la personne n'a rien choisi elle-même. actif = faux pour une saisie corrigée. → vrai si le choix est celui posé d'office
function useChoixSeul(valeur, set, seul, actif) {
  const pose = useRef('');
  useEffect(() => {
    if (!actif) return;
    if (!valeur) { if (seul) { pose.current = seul; set(seul); } return; }
    if (pose.current && valeur === pose.current && seul !== valeur) { pose.current = ''; set(''); }
  }, [valeur, seul, actif]); // eslint-disable-line react-hooks/exhaustive-deps
  return !!valeur && valeur === pose.current;
}
const ChoixSeulNote = ({ on, texte }) => (on ? <span className="help block" data-choix-seul="">{texte}</span> : null);
