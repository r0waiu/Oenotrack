/* ============ ENREGISTREUR DE STABILITÉ (0.84.0-alpha.1) ============
   Demande de l'exploitation : l'application installée se ferme parfois toute seule (« Aïe aïe aïe », STATUS_BREAKPOINT) au bout d'un
   moment, avec Google Drive relié. Choix validé « Oui » : toutes les 30 s, Œnotrack note **sur cet appareil** la mémoire utilisée, l'écran
   ouvert et l'état de la synchronisation — jamais les données de l'exploitation. Une session qui n'a pas été fermée normalement (pas de
   « pagehide ») est une fermeture inattendue : au démarrage suivant, son relevé est gardé et montré, à copier pour le transmettre.
   localStorage « oenotrack-stabilite » = { session: { id, debut, version, ua, fin? }, releves [{ t, heap, tot, lim, noeuds, onglet, sous,
   synchro, synchros, syncMs, syncEnCours, visible, ops, docs, baseKo }], erreurs [{ t, msg }], incidents [{ session, releves, erreurs,
   detecteLe, vu?, arret? }] } ; « oenotrack-stabilite-actif » = « non » pour l'arrêter (absent = actif). Fonctions pures (testables en Node). */
const STAB_CLE = 'oenotrack-stabilite';
const STAB_ACTIF_CLE = 'oenotrack-stabilite-actif';
const STAB_INTERVALLE_MS = 30000;
const STAB_RELEVES_MAX = 240; // 2 heures de relevés
const STAB_RELEVES_INCIDENT = 120; // relevés gardés avec une fermeture inattendue (la dernière heure)
const STAB_ERREURS_MAX = 30;
const STAB_INCIDENTS_MAX = 5;
// compteurs de la synchronisation avec le dossier en ligne (tenus par 68g, lus par le relevé)
const STAB_SYNCHRO = { n: 0, enCours: 0, debut: 0, derniereMs: 0 };
function stabSynchroDebut(now) { STAB_SYNCHRO.n += 1; STAB_SYNCHRO.enCours += 1; STAB_SYNCHRO.debut = now || Date.now(); }
function stabSynchroFin(now) { STAB_SYNCHRO.enCours = Math.max(0, STAB_SYNCHRO.enCours - 1); STAB_SYNCHRO.derniereMs = Math.max(0, (now || Date.now()) - STAB_SYNCHRO.debut); }

const stabVide = () => ({ session: null, releves: [], erreurs: [], incidents: [] });
function stabNorm(o) {
  const x = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  return { ...x, session: x.session && typeof x.session === 'object' ? x.session : null, releves: Array.isArray(x.releves) ? x.releves.filter((r) => r && typeof r === 'object') : [],
    erreurs: Array.isArray(x.erreurs) ? x.erreurs.filter((r) => r && typeof r === 'object') : [], incidents: Array.isArray(x.incidents) ? x.incidents.filter((r) => r && typeof r === 'object' && r.session) : [] };
}
const stabStockage = (st) => st || (typeof window !== 'undefined' && window.localStorage) || null;
function stabLire(st) { const s = stabStockage(st); if (!s) return stabVide(); try { return stabNorm(JSON.parse(s.getItem(STAB_CLE) || 'null')); } catch (e) { return stabVide(); } }
function stabEcrire(o, st) { const s = stabStockage(st); if (!s) return false; try { s.setItem(STAB_CLE, JSON.stringify(o)); return true; } catch (e) { return false; } }
function stabActif(st) { const s = stabStockage(st); try { return !s || s.getItem(STAB_ACTIF_CLE) !== 'non'; } catch (e) { return true; } }
function stabActifSet(on, st) { const s = stabStockage(st); if (!s) return; try { if (on) s.removeItem(STAB_ACTIF_CLE); else s.setItem(STAB_ACTIF_CLE, 'non'); } catch (e) { /* ignoré */ } }

// 0.168.0-alpha.2 — une fermeture ordinaire n'est plus signalée : au téléphone, quitter l'application ou la balayer l'arrête en arrière-plan
// sans que la page soit prévenue (pas de « pagehide »). Dernier relevé pris application cachée, mémoire stable → « arriereplan » : fermeture
// ordinaire, rien de gardé ; application encore visible au dernier relevé d'un téléphone ou d'une tablette, mémoire stable → « telephone » :
// arrêt par le système, gardé pour information sans bandeau ; mémoire qui grimpe ou proche de la limite → toujours une fermeture inattendue
const STAB_MOBILE_RE = /Android|iPhone|iPad|iPod|Mobile/i;
function stabArret(session, releves) {
  const R = (releves || []).filter((r) => r && typeof r === 'object'); const T = stabTendance(R);
  if (!R.length || (T && (T.hausse || T.proche))) return '';
  if (R[R.length - 1].visible === false) return 'arriereplan';
  return STAB_MOBILE_RE.test(String((session && session.ua) || '')) ? 'telephone' : '';
}
// démarrage : la session précédente non fermée devient une fermeture inattendue ; nouvelle session
function stabDemarrer(o0, { now, version, ua, id } = {}) {
  const o = stabNorm(o0); const t = now || new Date().toISOString(); let incident = null;
  // fermetures déjà gardées par une version antérieure et jamais vues : relues avec la même règle
  o.incidents = o.incidents.filter((x) => x.vu || stabArret(x.session, x.releves) !== 'arriereplan').map((x) => (!x.vu && stabArret(x.session, x.releves) === 'telephone' ? { ...x, arret: 'telephone', vu: true } : x));
  const arret = o.session && !o.session.fin ? stabArret(o.session, o.releves) : '';
  if (o.session && !o.session.fin && (o.releves.length || o.erreurs.length) && arret !== 'arriereplan') {
    incident = { session: o.session, releves: o.releves.slice(-STAB_RELEVES_INCIDENT), erreurs: o.erreurs.slice(-STAB_ERREURS_MAX), detecteLe: t, ...(arret ? { arret, vu: true } : {}) };
    o.incidents = [...o.incidents, incident].slice(-STAB_INCIDENTS_MAX);
  }
  o.session = { id: id || `s${Date.parse(t) || 0}`, debut: t, version: String(version || ''), ua: String(ua || '').slice(0, 300) };
  o.releves = []; o.erreurs = [];
  return { o, incident };
}
// fermeture normale de la page (pagehide) : la session n'est pas une fermeture inattendue
function stabFin(o0, now) { const o = stabNorm(o0); if (o.session) o.session = { ...o.session, fin: now || new Date().toISOString() }; return o; }
// reprise après une fermeture normale suivie d'un retour (page gardée en mémoire par le navigateur : pageshow persisté)
function stabReprendre(o0) { const o = stabNorm(o0); if (o.session && o.session.fin) { const s = { ...o.session }; delete s.fin; o.session = s; } return o; }
const stabArrondi = (v) => (typeof v === 'number' && isFinite(v) ? Math.round(v * 10) / 10 : null);
function stabReleve(o0, r) {
  const o = stabNorm(o0); const x = { ...r };
  ['heap', 'tot', 'lim', 'baseKo'].forEach((k) => { if (x[k] != null) x[k] = stabArrondi(x[k]); });
  o.releves = [...o.releves, x].slice(-STAB_RELEVES_MAX); return o;
}
// 0.87.0-alpha.1 (audit S-m16) : message filtré avant d'être gardé — adresses électroniques, paramètres des adresses web, jetons et
// longues suites de caractères (réponses des services cloud) remplacés ; le relevé ne garde jamais une donnée de l'exploitation
function stabMessageFiltre(msg) {
  const urls = []; // adresses web gardées (origine et chemin), sans leurs paramètres
  let m = String(msg || '').replace(/\s+/g, ' ').replace(/https?:\/\/[^\s?#"'<>]+([?#][^\s"'<>]*)?/gi, (u, q) => { urls.push(q ? `${u.slice(0, u.length - q.length)}?…` : u); return `\u0001${urls.length - 1}\u0001`; });
  m = m.replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[adresse]')
    .replace(/\b(?:bearer|token|jeton|key|cle|clé|secret|code|access_token|refresh_token)\s*[:=]\s*\S+/gi, (x) => `${x.split(/[:=]/)[0]}=[masqué]`)
    .replace(/\b(bearer)\s+\S+/gi, '$1 [masqué]')
    .replace(/[A-Za-z0-9_\-+/=.]{24,}/g, '[…]');
  return m.replace(/\u0001(\d+)\u0001/g, (x, k) => urls[Number(k)] || '').trim();
}
function stabErreur(o0, msg, now) {
  const o = stabNorm(o0); const m = stabMessageFiltre(msg).slice(0, 300); if (!m) return o;
  const der = o.erreurs[o.erreurs.length - 1]; if (der && der.msg === m) { o.erreurs = [...o.erreurs.slice(0, -1), { ...der, n: (der.n || 1) + 1, t: now || new Date().toISOString() }]; return o; }
  o.erreurs = [...o.erreurs, { t: now || new Date().toISOString(), msg: m }].slice(-STAB_ERREURS_MAX); return o;
}
const stabIncidentsNonVus = (o) => stabNorm(o).incidents.filter((x) => !x.vu);
function stabIncidentsVus(o0) { const o = stabNorm(o0); o.incidents = o.incidents.map((x) => ({ ...x, vu: true })); return o; }
function stabEffacer(o0) { const o = stabNorm(o0); return { ...o, releves: [], erreurs: [], incidents: [] }; }

// tendance de la mémoire : { debut, fin, max, lim, parHeure (Mo / h), duree (min), hausse, proche (près de la limite) }
function stabTendance(releves) {
  const R = (releves || []).filter((r) => r && typeof r.heap === 'number' && r.t);
  if (R.length < 2) return R.length ? { debut: R[0].heap, fin: R[0].heap, max: R[0].heap, lim: R[0].lim || null, parHeure: 0, duree: 0, hausse: false, proche: false } : null;
  const t0 = Date.parse(R[0].t); const t1 = Date.parse(R[R.length - 1].t); const h = Math.max(1 / 60, (t1 - t0) / 3600000);
  const debut = R[0].heap; const fin = R[R.length - 1].heap; const max = Math.max(...R.map((r) => r.heap)); const lim = R[R.length - 1].lim || null;
  const parHeure = Math.round(((fin - debut) / h) * 10) / 10;
  return { debut, fin, max, lim, parHeure, duree: Math.round((t1 - t0) / 60000), hausse: parHeure > 50 && fin > debut * 1.5, proche: !!(lim && max > lim * 0.8) };
}
const stabHeure = (iso) => { const d = new Date(iso); if (isNaN(d)) return String(iso || ''); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
const stabJour = (iso) => { const d = new Date(iso); if (isNaN(d)) return String(iso || ''); const p = (n) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`; };
// relevé en texte (à copier et transmettre) : aucune donnée de l'exploitation, seulement des nombres et des noms d'écran
function stabRapportTexte(session, releves, erreurs) {
  const s = session || {}; const T = stabTendance(releves);
  const L = [`Œnotrack — relevé de stabilité`, `Version : ${s.version || '?'}`, `Navigateur : ${s.ua || '?'}`, `Session ouverte le ${stabJour(s.debut)}${s.fin ? `, fermée le ${stabJour(s.fin)}` : ', non fermée normalement'}`];
  if (T) L.push(`Mémoire JavaScript : ${T.debut} → ${T.fin} Mo (max ${T.max} Mo${T.lim ? ` sur ${T.lim} Mo` : ''}) en ${T.duree} min, ${T.parHeure} Mo/h`);
  L.push('', 'heure · mémoire (Mo) · éléments · écran · synchro (état, n, durée ms, en cours) · visible · opérations · documents · base (Ko)');
  (releves || []).forEach((r) => L.push([stabHeure(r.t), `${r.heap ?? '?'}/${r.lim ?? '?'}`, r.noeuds ?? '', [r.onglet, r.sous].filter(Boolean).join('/'), `${r.synchro || '-'} ${r.synchros ?? ''} ${r.syncMs ?? ''} ${r.syncEnCours ? 'oui' : ''}`.trim(), r.visible === false ? 'cachée' : 'visible', r.ops ?? '', r.docs ?? '', r.baseKo ?? ''].join(' · ')));
  if ((erreurs || []).length) { L.push('', 'Erreurs :'); erreurs.forEach((e) => L.push(`${stabHeure(e.t)} ${e.n > 1 ? `(×${e.n}) ` : ''}${e.msg}`)); }
  return L.join('\n');
}
