// Base de test 0.89.0-alpha.1 (données fictives) : la base 0.88.0-alpha.1 « volumes » ouverte par cette version, avec le lot 3 de l'audit
// complet — un transfert dont le volume a été tapé « 13.5 » dans l'interface en anglais et une analyse tapée « 1.012 » : la base garde des
// nombres (1 350 L, 1,012), jamais le texte tapé ni la langue de la saisie. → test/fixtures/base-0.89.0-alpha.1-nombres.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opSave, replay, clone, nombreLire, num, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.88.0-alpha.1-volumes.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const camp = d.campagnes.filter((c) => !c.figee).sort((a, b) => (a.debut < b.debut ? 1 : -1))[0]; const an = camp.debut.slice(0, 4);
const J = (n) => { const x = new Date(`${camp.debut}T00:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const c0 = d.contenants.find((c) => c.id === 'c88-1');
[1, 2].forEach((i) => d.contenants.push({ ...L.clone(c0), id: `c89-${i}`, nom: `Cuve F89-${i}`, volMax: 5000, statut: 'actif' }));
const S = (x) => { const r = L.opSave(d, x); if (!r.ok) throw new Error(`${x.type} : ${r.msg}`); return r; };
const P = (cid) => Object.values(L.replay(d).portions).find((p) => p.contenantId === cid && p.vol > 0.5);
S({ type: 'reprise', date: J(100), contenantId: 'c89-1', volL: 2000, couleur: 'blanc', lotSpec: { code: 'VB89', designation: 'VB89', millesime: an, type: 'vin_clair', qualifId: 'conv', cepages: {}, crus: {} } });
// « 13.5 » tapé en anglais : 13,5 hectolitres → 1 350 L
const hl = L.nombreLire('13.5', 'en'); if (!hl.ok || hl.valeur !== 13.5 || L.num(hl.canon) !== 13.5) throw new Error('lecture du nombre');
S({ type: 'transfert', date: J(101), portionId: P('c89-1').id, volL: L.num(hl.canon) * 100, destId: 'c89-2', pertes: [], lignes: [], notes: 'Volume tapé « 13.5 » (interface en anglais).' });
const dens = L.nombreLire('1.012', 'en'); if (!dens.ok || dens.valeur !== 1.012) throw new Error('lecture de la densité');
S({ type: 'suivi', date: J(102), portionId: P('c89-2').id, densite: L.num(dens.canon), temperature: 18, notes: 'Densité tapée « 1.012 » (interface en anglais).' });
d.meta.modifLe = `${J(102)}T10:00:00Z`;
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.89.0-alpha.1-nombres.json'), JSON.stringify(d));
console.log('base-0.89.0-alpha.1-nombres.json :', L.APP_VERSION, '· campagne', camp.nom, '· opérations', d.ops.length);
