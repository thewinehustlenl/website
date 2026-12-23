// Makes the file that moves the old app "Stock de vinos" to the stock page. Run from the repository, with the app's data OUTSIDE it:
//   node scripts/traspaso.mjs vinos.jsonl clientes.jsonl movimientos.jsonl traspaso.json
// Add --a-cero to start clean: every wine at 0 bottles and no movements, keeping wines, costs and clients.
// Each .jsonl holds one {"id", "data"} per line, as the app's database gives them. The result has costs and clients: never commit it.
import fs from 'node:fs';
import path from 'node:path';

const clean = process.argv.includes('--a-cero');
const [vinosFile, clientesFile, movimientosFile, out] = process.argv.slice(2).filter(a => a !== '--a-cero');
if (!out) throw new Error('Usage: node scripts/traspaso.mjs vinos.jsonl clientes.jsonl movimientos.jsonl traspaso.json');
if (!path.relative(process.cwd(), path.resolve(out)).startsWith('..')) throw new Error('Write the result outside the repository: it holds private data.');
const rows = f => fs.readFileSync(f, 'utf8').split('\n').filter(l => l.trim().startsWith('{')).map(l => JSON.parse(l)).map(r => ({ ...r.data, id: r.id }));
const json = f => JSON.parse(fs.readFileSync(f));
const links = json('data/stock-links.json'), products = json('data/products.json'), producers = json('data/producers.json');

const vinos = rows(vinosFile).map(v => ({ ...v, ...(clean && { botellas: 0 }), web: links[v.id] || null }));
const unlinked = vinos.filter(v => !v.web), linked = new Set(vinos.map(v => v.web));
// Products of the web that the app never had: they start at 0 bottles.
const added = products.filter(p => !linked.has(p.handle)).map((p, i) => ({
  id: `web--${p.handle}`, nombre: p.name, bodega: producers.find(x => x.handle === p.producer).name, denominacion: p.region, zona: producers.find(x => x.handle === p.producer).zone || '',
  formato: p.size.replace('ml', ' ml').replace('L', ' L'), porCaja: p.kind === 'oil' ? 1 : 6, botellas: 0, coste: null, compra: null, alerta: false, minCajas: 5,
  orden: Math.max(0, ...vinos.map(v => v.orden || 0)) + (i + 1) * 10, web: p.handle,
}));
// A wine from a winery the app already has goes next to its siblings, under the same name.
for (const a of added) {
  const producer = products.find(p => p.handle === a.web).producer;
  const siblings = vinos.filter(v => products.find(p => p.handle === v.web)?.producer === producer);
  if (siblings.length) Object.assign(a, { bodega: siblings[0].bodega, zona: siblings[0].zona, orden: Math.max(...siblings.map(v => v.orden || 0)) + 1 });
}
const result = { fecha: new Date().toISOString(), vinos: [...vinos, ...added], clientes: rows(clientesFile), movimientos: clean ? [] : rows(movimientosFile) };
fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`${vinos.length} wines, ${added.length} added from the web (${added.map(a => a.nombre).join(', ')}), ${result.clientes.length} clients, ${result.movimientos.length} movements.`);
if (unlinked.length) console.log(`Not on the web, link them in the page if they are: ${unlinked.map(v => v.nombre).join(', ')}`);
