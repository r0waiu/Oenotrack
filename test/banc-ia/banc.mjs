// Banc d'essai des prompts IA (0.67.0-alpha.1, audit des prompts) — appels RÉELS à un service d'IA, hors de la suite automatique.
// Chaque cas (cas-*.mjs) prépare la demande avec les fonctions de l'application (moteur chargé comme dans engine.test.js),
// l'envoie comme iaUsage (consigne du schéma, format demandé au service, iaDemander), puis relit la réponse avec la lecture de
// l'application (iaJson, iaSchemaValider, *Lire) et la compare à la réponse attendue. Données fictives uniquement.
//
// Lancement :
//   NODE_USE_ENV_PROXY=1 node test/banc-ia/banc.mjs --service gemini --modele gemini-flash-latest --rep 3 [--cas nettoyage] [--sortie f.json]
//   service gemini : adresse compatible OpenAI de Google (clé injectée par le proxy, ou GEMINI_API_KEY) ; service anthropic : ANTHROPIC_API_KEY.
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ICI = path.dirname(fileURLToPath(import.meta.url)); const SRC = path.join(ICI, '..', '..', 'src');
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d; };
const SERVICE = arg('service', 'gemini'); const MODELE = arg('modele', SERVICE === 'anthropic' ? 'claude-sonnet-5-5' : 'gemini-flash-latest');
const REP = Math.max(1, Number(arg('rep', 1))); const FILTRE = arg('cas', ''); const SORTIE = arg('sortie', '');
// --simule : aucun appel ; la réponse attendue du cas (cas.attendu) tient lieu de réponse — contrôle des cas eux-mêmes (doit donner 100 %)
// --sans-format : consigne seule, sans format imposé au service (0.68.0-alpha.2 : comparaison avec le format imposé)
// Usage sans schéma (préparation sans « schema ») : le cas définit lireTexte(L, db, objet, o), appelé sur L.iaJson(texte de la réponse) ;
// en simulation, le texte est JSON.stringify(cas.attendu).
const SIMULE = process.argv.includes('--simule');

// ---- moteur de l'application
const files = fs.readdirSync(SRC).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(SRC, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
const memoire = {}; globalThis.window = { localStorage: { getItem: (k) => (k in memoire ? memoire[k] : null), setItem: (k, v) => { memoire[k] = String(v); }, removeItem: (k) => { delete memoire[k]; } } };
globalThis.localStorage = globalThis.window.localStorage;
const L = new Function('React', `${src}\n;return { sampleDb, normalizeDb, syncConfig, clone, getR, todayISO, iaRequete, iaReponse, iaDemander, iaJson, iaSchemaValider, iaSchemaConsigne, iaFormatReponse, iaImagesNorm, iaUsageEnvoyer, APP_VERSION, ${(await import(path.join(ICI, 'exports.mjs'))).EXPORTS.join(', ')} };`)({});
export const MOTEUR = L;

// ---- service
function config() {
  if (SIMULE) return { fournisseur: 'perso', nom: 'Simulation (réponses attendues)', modele: '—', pret: true };
  if (SERVICE === 'anthropic') { const cle = process.env.ANTHROPIC_API_KEY; if (!cle) throw new Error('ANTHROPIC_API_KEY absente : ajoutez-la dans les réglages de l’environnement (nouvelle session).'); return { fournisseur: 'anthropic', nom: 'Claude', modele: MODELE, cle, pret: true }; }
  if (SERVICE === 'gemini') return { fournisseur: 'perso', nom: 'Gemini (compatible OpenAI)', url: 'https://generativelanguage.googleapis.com/v1beta/openai', modele: MODELE, cle: process.env.GEMINI_API_KEY || 'proxy-injected', pret: true };
  throw new Error(`Service inconnu : ${SERVICE}`);
}
// 0.68.0-alpha.1 : envoi par la fonction de l'application (iaUsageEnvoyer : longueur et réflexion de l'usage, réponse coupée, une relance,
// validation souple) ; --reflexion auto | rapide | precis (réglage « Réflexion du modèle » de l'appareil)
const REFLEXION = arg('reflexion', 'auto');
const SANS_FORMAT = process.argv.includes('--sans-format'); // 0.68.0-alpha.2 : consigne seule (comparaison avec le format imposé)
async function envoyer(c, usage, o) {
  const t0 = Date.now(); const r = await L.iaUsageEnvoyer(c, usage, SANS_FORMAT ? { ...o, sansFormat: true } : o, { reflexion: REFLEXION }); const ms = Date.now() - t0;
  let obj = null; if (o.schema) { try { obj = L.iaJson(r.texte); } catch (e) { obj = null; } }
  return { ...r, ms, obj, json: !o.schema || !!obj || r.fin === 'coupee' ? (o.schema ? !!obj : true) : false };
}

// ---- cas
const CAS = [];
for (const f of fs.readdirSync(ICI).filter((x) => /^cas-.*\.mjs$/.test(x)).sort()) CAS.push(...(await import(path.join(ICI, f))).default);
const base = () => { const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d); return d; };

const c = config(); const resultats = [];
console.log(`Banc d'essai IA — Œnotrack ${L.APP_VERSION} — ${c.nom} · ${c.modele} — ${REP} essai(s) par cas — réflexion ${REFLEXION}`);
for (const cas of CAS.filter((x) => !FILTRE || FILTRE.split(',').some((f) => x.id.includes(f) || x.usage === f))) {
  for (let k = 0; k < REP; k += 1) {
    const db = base(); let r; let criteres = [];
    try {
      const o = await cas.preparer(L, db);
      if (SIMULE && cas.attendu === undefined) throw new Error('cas sans réponse attendue (attendu)');
      if (SIMULE) { const v = o.schema ? L.iaSchemaValider(o.schema, L.clone(cas.attendu)) : { ok: true, valeur: null, erreurs: [] }; r = { ms: 0, json: true, ok: v.ok, valeur: v.valeur, erreurs: v.erreurs, texte: JSON.stringify(cas.attendu) }; }
      else r = await envoyer(c, cas.usage, o);
      // usages sans schéma (anciens appels directs d'iaDemander) : réponse lue comme l'application (iaJson), puis cas.lireTexte
      let lu;
      if (!o.schema && cas.lireTexte) {
        let obj = null; try { obj = L.iaJson(r.texte); } catch (e) { obj = null; }
        if (!obj || typeof obj !== 'object') { r.ok = false; r.json = false; r.erreurs = ['réponse non JSON']; } else { r.obj = obj; lu = cas.lireTexte(L, db, obj, o); }
      } else lu = r.ok && cas.lire ? cas.lire(L, db, r.valeur, o) : r.valeur;
      criteres = r.ok ? cas.verifier(lu, r, L, db) : [[r.json === false ? 'réponse JSON lisible' : 'réponse conforme au schéma', false]];
    } catch (e) { r = { erreur: (e && e.message) || String(e) }; criteres = [['appel réussi', false]]; }
    const n = criteres.filter((x) => x[1]).length; const score = criteres.length ? n / criteres.length : 0;
    resultats.push({ cas: cas.id, usage: cas.usage, essai: k + 1, score, criteres: criteres.map(([l, ok]) => ({ l, ok: !!ok })), ms: r.ms, json: r.json !== false, schema: !!r.ok, erreurs: (r.erreurs || []).slice(0, 5), ecartes: (r.ecartes || []).slice(0, 5), relance: r.relance || '', fin: r.fin || '', erreur: r.erreur, texte: String(r.texte || '').slice(0, 4000) });
    console.log(`${score === 1 ? '✓' : '✗'} ${cas.id} #${k + 1} : ${n}/${criteres.length}${r.erreur ? ` — ${r.erreur}` : r.ok ? '' : ` — ${(r.erreurs || []).slice(0, 2).join(' ; ')}`}${r.ms ? ` (${(r.ms / 1000).toFixed(1)} s)` : ''}${r.relance ? ` [relance : ${r.relance}]` : ''}${(r.ecartes || []).length ? ` [${r.ecartes.length} écarté(s)]` : ''}`);
    criteres.filter((x) => !x[1]).forEach(([l]) => console.log(`    ✗ ${l}`));
  }
}
const parUsage = {}; resultats.forEach((x) => { (parUsage[x.usage] = parUsage[x.usage] || []).push(x.score); });
console.log('\nScore moyen par usage :'); Object.keys(parUsage).forEach((u) => { const s = parUsage[u]; console.log(`  ${u} : ${Math.round((100 * s.reduce((a, b) => a + b, 0)) / s.length)} % (${s.length} essai(s))`); });
const total = resultats.length ? resultats.reduce((a, b) => a + b.score, 0) / resultats.length : 0; console.log(`Score global : ${Math.round(total * 100)} %`);
if (SORTIE) fs.writeFileSync(SORTIE, JSON.stringify({ version: L.APP_VERSION, service: c.nom, modele: c.modele, rep: REP, le: new Date().toISOString(), reflexion: REFLEXION, resultats }, null, 1));
