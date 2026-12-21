/* ============ LISTES DE CHOIX HOMOGÈNES (0.158.0-alpha.1)
   Demande de l'exploitation du 21/12/2026 : « homogénéiser l'esthétique des listes, dans tous les choix de liste ». Choix validés : menu
   Œnotrack partout (ordinateur et téléphone), même menu pour la saisie libre avec « Utiliser « … » », précision à droite quand elle aide.
   ListeSelect remplace <select> partout (mêmes attributs, mêmes <option> / <optgroup>) : la liste native reste dans la page, invisible et
   focalisable (clavier, lecteurs d'écran, tests), le champ et le menu visibles sont ceux d'Œnotrack (comme les listes à recherche, Combo). */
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
// valeur d'une liste native retenue par le navigateur (sans valeur connue : la première option, comme une liste native)
const listeChoisie = (O, v) => O.find((o) => o.value === v) || O.find((o) => !o.disabled && !o.hidden) || null;
function ListeSelect({ className, style, children, value, defaultValue, onChange, disabled, onKeyDown, ...rest }) {
  const sel = useRef(null); const champ = useRef(null); const menu = useRef(null); const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const [open, setOpen] = useState(false); const [hi, setHi] = useState(-1); const [pos, setPos] = useState(null); const [cur, setCur] = useState(defaultValue != null ? String(defaultValue) : null);
  const O = useMemo(() => listeOptionsDe(children), [children]);
  const v = value !== undefined ? (value == null ? '' : String(value)) : (cur != null ? cur : (O[0] ? O[0].value : ''));
  const choisie = listeChoisie(O, v); const vis = O.filter((o) => !o.hidden);
  // position du menu sous le champ (au-dessus s'il manque de place), en coordonnées de la fenêtre
  const placer = () => { const el = champ.current; if (!el) return; const r = el.getBoundingClientRect(); const H = Math.min(300, 8 + vis.length * 36); const bas = window.innerHeight - r.bottom;
    setPos({ left: r.left, width: Math.max(r.width, 160), top: bas < H + 8 && r.top > bas ? Math.max(4, r.top - H - 3) : r.bottom + 3 }); };
  const ouvrir = () => { if (disabled) return; placer(); setHi(Math.max(0, vis.findIndex((o) => o.value === (choisie && choisie.value)))); setOpen(true); };
  const fermer = () => { setOpen(false); setPos(null); };
  // choix : la liste native reçoit la valeur et l'événement « change » (l'onChange d'origine est appelé tel quel)
  const choisir = (o) => {
    if (!o || o.disabled) return; const el = sel.current; fermer(); if (!el) return;
    if (el.value !== o.value) { const set = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set; set.call(el, o.value); el.dispatchEvent(new Event('change', { bubbles: true })); }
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
  React.useLayoutEffect(() => { const m = menu.current; if (!open || !m || !pos) return; const r = m.getBoundingClientRect(); const dx = r.left - pos.left; const dy = r.top - pos.top; if (Math.abs(dx) > 1 || Math.abs(dy) > 1) { m.style.left = `${pos.left - dx}px`; m.style.top = `${pos.top - dy}px`; } }, [open, pos]);
  useEffect(() => { if (!open || !menu.current) return; const el = menu.current.querySelector(`[data-i="${hi}"]`); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); }, [hi, open]);
  const pas = (d) => setHi((h) => { let i = h; for (let k = 0; k < vis.length; k += 1) { i = Math.min(vis.length - 1, Math.max(0, i + d)); if (!vis[i].disabled) return i; if (i === 0 || i === vis.length - 1) break; } return h; });
  const touche = (e) => {
    if (onKeyDown) onKeyDown(e); if (e.defaultPrevented) return;
    if (!open) { if (['Enter', ' ', 'F4', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); ouvrir(); } return; }
    if (e.key === 'ArrowDown') { e.preventDefault(); pas(1); } else if (e.key === 'ArrowUp') { e.preventDefault(); pas(-1); }
    else if (e.key === 'Home') { e.preventDefault(); setHi(0); } else if (e.key === 'End') { e.preventDefault(); setHi(vis.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choisir(vis[hi]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fermer(); }
    else if (e.key === 'Tab') fermer();
    else if (e.key.length === 1) { const k = norm(e.key); const i = vis.findIndex((o, j) => j > hi && norm(o.label).startsWith(k)); const j = i >= 0 ? i : vis.findIndex((o) => norm(o.label).startsWith(k)); if (j >= 0) { e.preventDefault(); setHi(j); } }
  };
  const tailles = vis.length <= LISTE_TAILLE_MAX ? vis : [];
  return (
    <span ref={champ} className={cx(className, 'liste-champ', open && 'ouvert', disabled && 'dis')} style={style} data-liste=""
      onClick={(e) => e.preventDefault() /* dans une étiquette <label>, le clic ouvrirait aussi la liste native */}
      onMouseDown={(e) => { if (menu.current && menu.current.contains(e.target)) return; e.preventDefault(); if (open) fermer(); else { ouvrir(); if (e.nativeEvent && e.nativeEvent.pointerType !== 'touch') { try { sel.current.focus({ preventScroll: true }); } catch (err) { /* */ } } } }}>
      <select ref={sel} {...rest} className="liste-natif" value={value !== undefined ? v : undefined} defaultValue={value === undefined ? defaultValue : undefined} disabled={disabled}
        onChange={(e) => { setCur(e.target.value); if (onChange) onChange(e); }} onKeyDown={touche} aria-expanded={open} aria-controls={open ? `ls${uid}` : undefined}
        aria-activedescendant={open && vis[hi] ? `ls${uid}-${hi}` : undefined}>{children}</select>
      <span className="liste-texte" aria-hidden="true">
        {tailles.map((o) => <span key={o.value} className="liste-taille" translate={o.donnee ? 'no' : undefined}>{o.label}</span>)}
        <span className="liste-valeur" translate={choisie && choisie.donnee ? 'no' : undefined}>{choisie ? choisie.label : ''}</span>
      </span>
      {choisie && choisie.sub ? <span className="liste-sub" aria-hidden="true">{choisie.sub}</span> : null}
      <span className="liste-chevron" aria-hidden="true" />
      {open && pos ? (
        <ul id={`ls${uid}`} ref={menu} role="listbox" className="combo-list liste-menu" aria-label={rest['aria-label']} style={{ position: 'fixed', left: pos.left, top: pos.top, width: pos.width, right: 'auto' }} onMouseDown={(e) => e.preventDefault()}>
          {vis.length ? vis.map((o, i) => [
            o.group && (i === 0 || vis[i - 1].group !== o.group) ? <li key={`g${i}`} role="presentation" className="combo-g">{o.group}</li> : null,
            <li key={`o${i}`} id={`ls${uid}-${i}`} data-i={i} role="option" aria-selected={o.value === v} aria-disabled={o.disabled || undefined} data-liste-option={o.value}
              className={cx('combo-o', i === hi && 'hi', o.value === v && 'sel', o.disabled && 'dis')} onMouseEnter={() => setHi(i)} onClick={() => choisir(o)}>
              <span className="min-w-0 truncate" translate={o.donnee ? 'no' : undefined}>{o.label || ' '}</span>{o.sub ? <span className="combo-sub">{o.sub}</span> : null}</li>,
          ]) : <li className="combo-none">Aucun choix.</li>}
        </ul>) : null}
    </span>
  );
}
