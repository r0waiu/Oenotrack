/* ============ 0.144.0-alpha.1 — contenants à compartiments : dessin, plan, cartes, formulaire, fiche ============
   Le cadre (belon, citerne, cuve à étages) est dessiné avec ses compartiments dedans (côte à côte, ou en étages pour une cuve),
   chacun avec son niveau ; sur le plan chaque compartiment se touche, se choisit ou ouvre son menu à part. Moteur : 31d. */

// dessin d'un cadre et de ses compartiments (même dessin partout : plan, cartes, liste, fiche, plan imprimé)
function CadreSVG({ db, R, c, width }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const forme = formeOf(db, c); const G = VESSELS[forme] || VESSELS.cuve; const [vw, vh] = G.vb; const mat = matOf(db, c);
  const ink = { ink: 'var(--ink2)' }; const regs = compRegions(db, c);
  const encre = videEncre(mat.couleur); const over = regs.some((g) => R.capOver[g.c.id]);
  return (
    <svg viewBox={`0 0 ${vw} ${vh}`} width={width} height={Math.round((width * vh) / vw)} aria-hidden="true" style={{ display: 'block', overflow: 'visible' }} data-cadre-svg={c.id}>
      <defs>
        <clipPath id={`cc${id}`}><path d={G.d} /></clipPath>
        <linearGradient id={`cg${id}`} x1="0" x2="1" y1="0" y2="0"><stop offset="0" stopColor={shade(mat.couleur, 0.3)} /><stop offset="0.45" stopColor={mat.couleur} /><stop offset="1" stopColor={shade(mat.couleur, -0.28)} /></linearGradient>
      </defs>
      {G.back(ink)}
      <path d={G.d} fill={`url(#cg${id})`} opacity={mat.finition === 'verre' ? 0.55 : 1} />
      <g clipPath={`url(#cc${id})`}>
        {regs.map((g) => {
          const k = g.c; const bandes = bandesDe(db, R, k); let acc = 0;
          return bandes.filter((b) => b.frac > 0).map((b, i) => {
            const f = clamp(Math.min(b.frac, 1 - acc), 0, 1); const a = acc; acc += f;
            return g.sens === 'h'
              ? <rect key={`${k.id}${i}`} x={g.x} y={g.y + g.h - (a + f) * g.h} width={g.w} height={f * g.h} fill={b.color} opacity=".92" />
              : <rect key={`${k.id}${i}`} x="0" y={g.y + g.h - (a + f) * g.h} width={vw} height={f * g.h} fill={b.color} opacity=".92" />;
          });
        })}
        {regs.slice(1).map((g) => (g.sens === 'h' ? <line key={g.c.id} x1={g.x} x2={g.x} y1="0" y2={vh} stroke="var(--ink2)" strokeWidth="2.2" /> : <line key={g.c.id} x1="0" x2={vw} y1={g.y} y2={g.y} stroke="var(--ink2)" strokeWidth="2.2" />))}
      </g>
      {regs.map((g) => <text key={`n${g.c.id}`} x={g.x + Math.min(g.w, 14) / 2 + 1} y={g.y + 8} textAnchor="middle" fontSize="7" fontWeight="700" fill={encre}>{num(g.c.compRang) || ''}</text>)}
      <path d={G.d} fill="none" stroke="var(--ink2)" strokeWidth="1.4" strokeLinejoin="round" />
      {over ? <path d={`M${vw - 10} 1 L${vw - 2} 15 L${vw - 18} 15 Z`} fill="var(--bad)" /> : null}
    </svg>
  );
}

// zones à toucher posées sur le dessin du cadre (plan de cave) : un compartiment = un bouton
// suivi (0.181.0-alpha.1) : point de couleur de chaque compartiment, selon le thème de suivi choisi
function CadreZones({ db, R, c, width, onOpen, onMenu, sel, suivi }) {
  const G = VESSELS[formeOf(db, c)] || VESSELS.cuve; const [vw, vh] = G.vb; const regs = compRegions(db, c);
  const arret = (e) => e.stopPropagation();
  return (
    <div className="cadre-zones" style={{ position: 'absolute', left: 0, top: 0, width, height: Math.round((width * vh) / vw) }}>
      {regs.map((g) => {
        const k = g.c; const vol = R.contVol[k.id] || 0; const s = suivi && suivi.theme ? suivi.par[k.id] : null; const sc = s ? suivi.classes.find((q) => q.id === s.cls) || { label: s.cls } : null;
        return (
          <button key={k.id} type="button" className={cx('cadre-zone', sel && sel.includes(k.id) && 'is-sel')} data-plan-comp={k.id}
            style={{ left: `${(g.x / vw) * 100}%`, top: `${(g.y / vh) * 100}%`, width: `${(g.w / vw) * 100}%`, height: `${(g.h / vh) * 100}%` }}
            aria-pressed={sel ? sel.includes(k.id) : undefined} aria-label={`${compLibelle(db, k)}, ${fmtHL(vol)} hectolitres sur ${fmtHL(k.volMax)}. Touche Menu ou clic droit pour les opérations.`} title={`${compLibelle(db, k)} · ${fmtHL(vol)} / ${fmtL(k.volMax)}${s && s.texte ? ` · ${s.texte}` : ''}`}
            onPointerDown={arret} onPointerUp={arret}
            onClick={(e) => { e.stopPropagation(); onOpen(k.id); }}
            onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onMenu(k.id, e.clientX, e.clientY); }}
            onKeyDown={(e) => { if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); onMenu(k.id, r.left + r.width / 2, r.top + r.height / 2); } else if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); }}>
            {sc ? <span className="cadre-suivi" data-suivi-ton={sc.tone || 'neutre'} data-suivi={s.cls} role="img" aria-label={sc.label} /> : null}</button>
        );
      })}
    </div>
  );
}

// carte d'un cadre : une ligne par compartiment (volume, lots, menu)
function CadreCarteLignes({ c, onOpen, onMenu, sel, suivi }) {
  const { db, R } = useApp(); const C = compDe(db, c.id);
  return (
    <div className="space-y-1" data-carte-comps={C.length}>
      {C.map((k) => {
        const ps = lotsOfCont(R, k.id); const vol = R.contVol[k.id] || 0;
        return (
          <div key={k.id} role="button" tabIndex={0} className={cx('cadre-ligne', sel && sel.includes(k.id) && 'is-sel', k.statut === 'archive' && 'estompe')} data-carte-comp={k.id} aria-pressed={sel ? sel.includes(k.id) : undefined}
            onClick={(e) => { e.stopPropagation(); onOpen(k.id); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onOpen(k.id); } }}
            onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onMenu(k.id, e.clientX, e.clientY); }} onPointerDown={(e) => e.stopPropagation()}>
            <div className="flex min-w-0 items-center gap-2"><span className="cadre-rang num">{num(k.compRang) || '·'}</span><span className="min-w-0 flex-1 truncate text-sm font-medium" title={k.nom}>{compCourt(db, k)}</span>
              <button type="button" className="btn btn-sm btn-ghost" aria-label={`Opérations sur ${compLibelle(db, k)}`} data-carte-comp-menu={k.id} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); onMenu(k.id, r.right - 8, r.bottom + 4); }}>⋯</button></div>
            <div className="flex flex-wrap items-center gap-1"><span className="num whitespace-nowrap text-xs text-ink2">{fmtL(vol)} / {fmtL(k.volMax)}</span>{ps.map((p) => { const l = R.lots[p.lotId] || {}; return <span key={p.portionId} className={`chip chip-c q-${qDef(l.qualif).id}`} style={qStyle(l.qualif)}>{l.code} · {fmtL(p.vol)}</span>; })}{R.capOver[k.id] ? <Chip tone="bad">⚠ capacité</Chip> : null}<SuiviPastille suivi={suivi} contId={k.id} /></div>
          </div>
        );
      })}
    </div>
  );
}

// formulaire du contenant : ses compartiments (nom, capacité) ; le barème de chacun se règle dans sa propre fiche
const compDraft = (db, c) => (c ? compDe(db, c.id).map((k) => ({ cle: k.id, id: k.id, nom: k.nom, volMax: String(k.volMax), statut: k.statut })) : []);
function CompartimentsChamps({ f, setF, c }) {
  const { db, R } = useApp();
  const L = f.compartiments || []; const avec = L.length > 0;
  const vide = !c || !c.id || compVolCadre(db, R, c) <= VOL_TOLERANCE_L;
  const nomsPris = (liste) => liste.map((x) => x.nom);
  const ligne = (n, liste) => ({ cle: `n${Date.now()}${n}`, id: '', nom: compNomPropose(db, f.nom, n, nomsPris(liste)), volMax: '' });
  const set = (i, p) => setF((x) => ({ ...x, compartiments: x.compartiments.map((y, j) => (j === i ? { ...y, ...p } : y)) }));
  const activer = (on) => setF((x) => { if (!on) return { ...x, compartiments: [] }; const a = ligne(1, []); return { ...x, compartiments: [a, ligne(2, [a])] }; });
  const ajouter = () => setF((x) => ({ ...x, compartiments: [...x.compartiments, ligne(x.compartiments.length + 1, x.compartiments)] }));
  const retirer = (i) => setF((x) => ({ ...x, compartiments: x.compartiments.filter((_, j) => j !== i) }));
  const bouger = (i, d) => setF((x) => { const a = x.compartiments.slice(); const j = i + d; if (j < 0 || j >= a.length) return x; [a[i], a[j]] = [a[j], a[i]]; return { ...x, compartiments: a }; });
  const total = sum(L, (x) => (num(x.volMax) > 0 ? num(x.volMax) : 0));
  const deja = !!(c && c.id && compDe(db, c.id).length);
  return (
    <div data-compartiments={L.length}><Group label="Compartiments" champ="comps">
      {!deja && !vide ? <Notice tone="info">Ce contenant contient du vin : videz-le d’abord par un transfert, puis ajoutez ses compartiments.</Notice> : (
        <div data-comp-case=""><Check checked={avec} onChange={activer} label="Plusieurs compartiments (étages d’une cuve, cases d’un belon, compartiments d’une citerne)" /></div>
      )}
      {avec ? (<>
        <p className="help mb-2">Chaque compartiment est un contenant à part entière : il reçoit ses lots, ses opérations et son propre barème de jaugeage (dans sa fiche). Le contenant lui-même ne reçoit jamais de vin ; sa capacité est la somme des compartiments.</p>
        <div className="space-y-2">
          {L.map((x, i) => (
            <div key={x.cle} className="flex flex-wrap items-end gap-2" data-comp-ligne={i} data-champ={`comps.${i}`}>
              <span className="num w-6 pb-2 text-sm text-ink2">{i + 1}</span>
              <div className="min-w-[12rem] flex-1" data-champ={`comps.${i}.nom`}><TI value={x.nom} onChange={(v) => set(i, { nom: v })} aria-label={`Nom du compartiment ${i + 1}`} data-comp-nom={i} /></div>
              <div className="w-32" data-champ={`comps.${i}.volMax`}><VI value={x.volMax} onChange={(v) => set(i, { volMax: v })} placeholder="hL" aria-label={`Capacité du compartiment ${i + 1} (hL)`} data-comp-vol={i} /></div>
              {x.statut === 'archive' ? <Chip>Archivé</Chip> : null}
              <Btn size="sm" onClick={() => bouger(i, -1)} disabled={!i} aria-label={`Monter le compartiment ${i + 1}`}>↑</Btn>
              <Btn size="sm" onClick={() => bouger(i, 1)} disabled={i === L.length - 1} aria-label={`Descendre le compartiment ${i + 1}`}>↓</Btn>
              <Btn size="sm" onClick={() => retirer(i)} aria-label={`Retirer le compartiment ${i + 1}`} data-comp-retirer={i}>✕</Btn>
            </div>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Btn size="sm" onClick={ajouter} disabled={L.length >= COMP_MAX} data-comp-ajouter="">＋ Compartiment</Btn>
          <span className="text-sm text-ink2" data-comp-total="">{`Capacité totale : ${fmtHL(total)} hL`}</span>
        </div>
      </>) : null}
    </Group></div>
  );
}

// fiche d'un contenant : compartiments d'un cadre, ou cadre d'un compartiment
function CadreFicheBloc({ c }) {
  const { db, R, showCont, openMenu } = useApp(); const p = compParent(db, c); const C = compDe(db, c.id);
  if (p) return <div className="mb-4" data-cont-cadre={p.id}><Notice tone="info"><span>{`Compartiment ${num(c.compRang) || ''} de « ${p.nom} » : son barème de jaugeage, ses lots et ses opérations lui sont propres.`}</span>{' '}<button type="button" className="linkish" onClick={() => showCont(p.id)} data-cont-cadre-ouvrir="">Ouvrir le contenant</button></Notice></div>;
  if (!C.length) return null;
  return (
    <Sec title={`Compartiments (${C.length})`} className="mb-5" data-cont-comps={C.length}>
      <Tbl rows={C} onRow={(k) => showCont(k.id)} cartes={false} perso={false} cols={[
        { h: 'N°', r: (k) => <span className="num">{num(k.compRang) || ''}</span> }, { h: 'Compartiment', r: (k) => <b translate="no">{k.nom}</b> },
        { h: 'Contenu', r: (k) => lotsOfCont(R, k.id).map((q) => (R.lots[q.lotId] || {}).code).join(', ') || '—' },
        { h: 'Volume', cls: 'r', r: (k) => <span className={cx('num', R.capOver[k.id] && 'text-bad font-semibold')}>{fmtL(R.contVol[k.id] || 0)} / {fmtL(k.volMax)}</span> },
        { h: 'Barème', cls: 'hm', r: (k) => ((db.baremes || []).some((b) => b.contenantId === k.id && !b.archive) ? <Chip tone="ok">Oui</Chip> : '—') },
        { h: '', r: (k) => <button type="button" className="btn btn-sm" aria-label={`Opérations sur ${compLibelle(db, k)}`} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenu(k.id, r.right - 8, r.bottom + 4); }}>⋯</button> },
      ]} />
      {(R.contVol[c.id] || 0) > VOL_TOLERANCE_L ? <div className="mt-2"><Notice tone="warn">{`Du vin (${fmtL(R.contVol[c.id])}) est enregistré dans le contenant lui-même (saisi par une version antérieure) : transférez-le dans un compartiment.`}</Notice></div> : null}
    </Sec>
  );
}
