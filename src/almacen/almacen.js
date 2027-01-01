// The private stock page. Everything it shows comes from /api/almacen; every change is a named action there.
const $ = id => document.getElementById(id), all = s => document.querySelectorAll(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const eur = (n, d = 0) => (+n || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR', minimumFractionDigits: d, maximumFractionDigits: d });
const num = n => (Math.round(n * 10) / 10).toLocaleString('es-ES');
const norm = s => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const when = d => new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const press = (list, on) => list.forEach(x => x.setAttribute('aria-pressed', on(x)));
const int = id => Math.max(0, parseInt($(id).value) || 0);
const BELL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>';

let data = { activo: false, vinos: [], clientes: [], ultimos: [], periodo: [], web: [], tareas: [] };
let filter = 'all', view = 'stock', editing = null, tipo = 'entrada', client = '', mode = 'mes', day = new Date(), only = '', turn = 0;

const cajas = w => Math.floor(w.botellas / w.porCaja), sueltas = w => w.botellas % w.porCaja;
const low = w => w.alerta && w.botellas / w.porCaja < w.minCajas;
const amount = (b, p) => { const c = Math.floor(b / p), s = b % p; return [c && `${c} caja${c === 1 ? '' : 's'}`, (s || !c) && `${s} bot.`].filter(Boolean).join(' y '); };
const wine = id => data.vinos.find(w => w.id === id);

function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), 4000); }

// ---- Talking to the server ----
function range() { const y = day.getFullYear(), m = day.getMonth(); return mode === 'mes' ? [new Date(y, m, 1), new Date(y, m + 1, 1)] : [new Date(y, 0, 1), new Date(y + 1, 0, 1)]; }
const address = () => `/api/almacen?${new URLSearchParams({ desde: range()[0].toISOString(), hasta: range()[1].toISOString() })}`;
async function ask(url, body) {
  let r;
  try { r = await fetch(url, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error('No hay conexión. Inténtalo de nuevo.'); }
  const answer = await r.json().catch(() => ({}));
  if (r.status === 401 && url !== '/api/almacen/entrar') { door(true); throw new Error(answer.error); }
  if (!r.ok) throw new Error(answer.error || (r.status === 429 ? 'Demasiados intentos. Espera un minuto.' : 'Algo ha fallado. Inténtalo de nuevo.'));
  return answer;
}
function door(closed) { $('login').hidden = !closed; $('app').hidden = closed; if (closed) { all('dialog[open]').forEach(d => d.close()); $('lClave').focus(); } }
// Answers can arrive out of order: an older one never replaces a newer one.
async function load() {
  const mine = ++turn;
  try { const d = await ask(address()); if (mine === turn) { data = d; door(false); $('status').textContent = ''; render(); } }
  catch (e) { if ($('login').hidden) { $('app').hidden = false; $('status').textContent = `${e.message} Puede que lo que ves no esté al día.`; } }
}
/** Runs a change on the server and shows the result. True when it worked. */
async function run(accion, more, done) {
  const mine = ++turn;
  try { const d = await ask(address(), { accion, ...more }); if (mine === turn) { data = d; render(); } if (done) toast(done); return true; }
  catch (e) { toast(e.message); load(); return false; }
}

// ---- Stock ----
function render() {
  const w = data.vinos, noCost = w.filter(x => x.coste === null).length, bad = w.filter(low);
  $('kCajas').textContent = num(w.reduce((n, x) => n + x.botellas / x.porCaja, 0));
  $('kCoste').textContent = eur(w.reduce((n, x) => n + x.botellas * (x.coste || 0), 0));
  $('kCosteL').textContent = noCost ? `valor del stock (${noCost} vino${noCost === 1 ? '' : 's'} sin coste)` : 'valor del stock (lo que pagamos)';
  $('kAl').textContent = bad.length;
  $('alerts').innerHTML = bad.map(x => `<div class="mv"><b>${esc(x.nombre)}</b> · ${esc(x.bodega)}<small>${amount(x.botellas, x.porCaja)} · mínimo ${x.minCajas} cajas</small></div>`).join('') || '<p class="empty">Ningún vino bajo mínimo.</p>';
  $('bodegas').innerHTML = [...new Set(w.map(x => x.bodega))].map(b => `<option value="${esc(b)}">`).join('');
  $('moves').innerHTML = data.ultimos.map(m => `<div class="mv"><span class="${m.delta >= 0 ? 'in' : 'out'}">${m.delta >= 0 ? '+' : '−'}${amount(Math.abs(m.delta), m.porCaja)}</span> <b>${esc(m.vino)}</b><small>${[m.bodega, m.tipo + (m.cliente ? ` → ${m.cliente}` : ''), m.nota, when(m.fecha)].filter(Boolean).map(esc).join(' · ')}</small></div>`).join('') || '<p class="empty">Aún no hay movimientos.</p>';
  drawList(); drawStats(); drawShop(); drawPick(); drawTasks();
}
function drawList() {
  const q = norm($('q').value), groups = new Map();
  for (const w of data.vinos) {
    if (q && !norm(`${w.nombre} ${w.bodega} ${w.denominacion} ${w.zona}`).includes(q)) continue;
    if ((filter === 'stock' && !w.botellas) || (filter === 'alert' && !low(w)) || (filter === 'watch' && !w.alerta)) continue;
    groups.set(w.bodega, [...(groups.get(w.bodega) || []), w]);
  }
  $('list').innerHTML = [...groups].map(([b, ws]) => `<div class="bod"><h2>${esc(b)}</h2><p>${[ws[0].zona, ws[0].denominacion].filter(Boolean).map(esc).join(' · ')}</p>${ws.map(w => `<div class="row${low(w) ? ' low' : ''}" data-id="${esc(w.id)}">
<button class="nm" data-a="edit">${esc(w.nombre)}<small>${esc(w.formato)} · ${w.coste === null ? 'sin coste' : `${eur(w.coste, 2)}/bot.`}${w.coste !== null && w.botellas ? ` · valor ${eur(w.coste * w.botellas, 2)}` : ''}</small></button>
<button class="qty" data-a="move" title="Entrada o salida"><b>${cajas(w)}</b> caja${cajas(w) === 1 ? '' : 's'}<small>${sueltas(w) ? `+ ${sueltas(w)} bot. · ` : ''}${w.porCaja} bot./caja</small>${w.reservadas ? `<small>${w.reservadas} bot. pagándose en la web</small>` : ''}</button>
<div class="ctl"><button class="ic" data-a="dec" aria-label="Restar una caja de ${esc(w.nombre)}">−</button><button class="ic" data-a="inc" aria-label="Sumar una caja de ${esc(w.nombre)}">+</button><button class="ic${w.alerta ? ' on' : ''}" data-a="bell" aria-pressed="${w.alerta}" aria-label="Alerta de mínimo para ${esc(w.nombre)}">${BELL}</button></div></div>`).join('')}</div>`).join('')
    || `<p class="empty">${data.vinos.length ? 'Ningún vino coincide con la búsqueda.' : 'Todavía no hay vinos. Tráelos desde la pestaña Tienda online.'}</p>`;
}
$('list').addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b) return;
  const w = wine(b.closest('.row').dataset.id), a = b.dataset.a;
  if (a === 'edit') return openWine(w);
  if (a === 'move') return openMove(w);
  b.disabled = true;
  if (a === 'bell') await run('alerta', { vinoId: w.id, alerta: !w.alerta });
  else {
    const n = a === 'inc' ? w.porCaja : -Math.min(w.porCaja, w.botellas - w.reservadas);
    if (n) await run('mover', { vinoId: w.id, delta: n, tipo: n > 0 ? 'entrada' : 'salida' }); else toast(`No queda stock libre de ${w.nombre}.`);
  }
  b.disabled = false;
});
$('q').addEventListener('input', drawList);
all('[data-f]').forEach(c => c.onclick = () => { filter = c.dataset.f; press(all('[data-f]'), x => x === c); drawList(); });
all('.tab').forEach(t => t.onclick = () => {
  view = t.dataset.v; press(all('.tab'), x => x === t);
  for (const v of ['stock', 'clientes', 'tareas', 'tienda']) $(`${v}View`).hidden = v !== view;
  document.querySelector('.bar').hidden = view !== 'stock';
});

// ---- One wine ----
let sure = false;
function openWine(w) {
  editing = w; sure = false; $('fDel').textContent = 'Eliminar'; $('fDel').classList.remove('danger'); $('fDel').hidden = !w;
  const v = w || { formato: '75 cl', porCaja: 6, botellas: 0, minCajas: 5 };
  $('fT').textContent = w ? 'Editar vino' : 'Añadir vino';
  for (const [id, value] of Object.entries({ fNombre: v.nombre, fBodega: v.bodega, fDO: v.denominacion, fFormato: v.formato, fPorCaja: v.porCaja, fCoste: v.coste, fCompra: v.compra, fCajas: cajas(v), fSueltas: sueltas(v), fMin: v.minCajas, fNota: '' })) $(id).value = value ?? '';
  $('fAlerta').checked = Boolean(v.alerta);
  const taken = new Set(data.vinos.filter(x => x !== w && x.web).map(x => x.web));
  $('fWeb').innerHTML = `<option value="">No se vende en la web</option>${data.web.filter(p => !taken.has(p.id)).map(p => `<option value="${esc(p.id)}">${esc(p.nombre)}</option>`).join('')}`;
  $('fWeb').value = v.web || '';
  $('dlg').showModal();
}
$('add').onclick = () => openWine(null);
$('fCancel').onclick = () => $('dlg').close();
$('fDel').onclick = async () => {
  if (!sure) { sure = true; $('fDel').textContent = 'Pulsa otra vez para eliminar'; $('fDel').classList.add('danger'); return; }
  if (await run('borrar', { vinoId: editing.id }, 'Vino eliminado')) $('dlg').close();
};
// Suggests the cost by adding what most of the other wines add to their purchase price. The amount itself stays out of this public file.
function usualExtra() {
  const seen = new Map();
  for (const w of data.vinos) if (w.coste !== null && w.compra !== null) { const d = (w.coste - w.compra).toFixed(2); seen.set(d, (seen.get(d) || 0) + 1); }
  return [...seen].sort((a, b) => b[1] - a[1])[0]?.[0];
}
$('fCompra').addEventListener('change', () => { const extra = usualExtra(); if (extra && $('fCompra').value !== '' && $('fCoste').value === '') $('fCoste').value = (+$('fCompra').value + +extra).toFixed(2); });
$('f').addEventListener('submit', async e => {
  e.preventDefault();
  const porCaja = Math.max(1, int('fPorCaja'));
  $('fSave').disabled = true;
  const ok = await run('guardar', { antes: editing?.botellas ?? 0, nota: $('fNota').value, vino: { id: editing?.id, nombre: $('fNombre').value, bodega: $('fBodega').value, denominacion: $('fDO').value, formato: $('fFormato').value,
    porCaja, coste: $('fCoste').value, compra: $('fCompra').value, alerta: $('fAlerta').checked, minCajas: int('fMin'), web: $('fWeb').value, botellas: int('fCajas') * porCaja + int('fSueltas') } }, 'Guardado');
  $('fSave').disabled = false; if (ok) $('dlg').close();
});

// ---- In and out ----
let hits = [], act = 0;
function setTipo(t) { tipo = t; press(all('[data-t]'), x => x.dataset.t === t); $('mCliW').hidden = t !== 'salida'; summary(); }
all('[data-t]').forEach(c => c.onclick = () => setTipo(c.dataset.t));
function drawPick() {
  $('mCli').innerHTML = [...data.clientes.filter(c => c.id !== 'web').map(c => [c.id, c.nombre]), ['', 'Sin cliente']].map(([id, n]) => `<button type="button" class="chip" data-c="${esc(id)}" aria-pressed="${id === client}">${esc(n)}</button>`).join('') + '<button type="button" class="chip" data-new>+ Cliente nuevo</button>';
}
$('mCli').addEventListener('click', e => {
  if (e.target.closest('[data-new]')) { $('mNewW').hidden = false; $('mNew').focus(); return; }
  const b = e.target.closest('[data-c]'); if (b) { client = b.dataset.c; drawPick(); }
});
async function newClient() {
  const n = $('mNew').value.trim(), known = () => data.clientes.find(c => norm(c.nombre) === norm(n)); if (!n) return;
  if (!known() && !await run('cliente', { nombre: n })) return;
  client = known()?.id || ''; $('mNew').value = ''; $('mNewW').hidden = true; drawPick(); toast(`Cliente elegido: ${n}`);
}
$('mNewOk').onclick = newClient;
$('mNew').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); newClient(); } });
const bottles = w => int('mCajas') * w.porCaja + int('mBot');
function summary() {
  const w = wine($('mVino').value); if (!w) { $('mRes').textContent = ''; return; }
  $('mRes').textContent = `Ahora: ${amount(w.botellas, w.porCaja)}. Quedarán: ${amount(Math.max(0, w.botellas + (tipo === 'entrada' ? 1 : -1) * bottles(w)), w.porCaja)} (${w.porCaja} bot./caja).`;
}
['mCajas', 'mBot'].forEach(i => $(i).addEventListener('input', summary));
function search() {
  const words = norm($('mBusca').value).split(/\s+/).filter(Boolean);
  $('mVino').value = ''; $('mBusca').classList.remove('ok'); summary();
  const score = w => {
    const f = [w.nombre, w.bodega, w.zona, w.denominacion].map(norm), text = f.join(' ');
    return words.every(k => text.includes(k)) ? words.reduce((s, k) => s + (text.split(/[\s,()/.-]+/).some(x => x.startsWith(k)) ? 2 : 0) + (f[0].startsWith(k) ? 3 : 0) + (f[1].startsWith(k) ? 2 : 0), 0) : -1;
  };
  hits = words.length ? data.vinos.map(w => [w, score(w)]).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1]).slice(0, 30).map(x => x[0]) : [];
  act = 0; drawHits(words.length > 0);
}
function drawHits(open) {
  $('mList').hidden = !open; $('mBusca').setAttribute('aria-expanded', open);
  $('mList').innerHTML = hits.map((w, i) => `<li role="option" id="h${i}" data-i="${i}" aria-selected="${i === act}">${esc(w.nombre)}<small>${esc(w.bodega)} · ${esc(w.denominacion || w.zona)} · ${amount(w.botellas, w.porCaja)}</small></li>`).join('') || '<li class="none">Ningún vino coincide</li>';
  $('mBusca').setAttribute('aria-activedescendant', open && hits.length ? `h${act}` : '');
  $(`h${act}`)?.scrollIntoView({ block: 'nearest' });
}
function choose(w) { $('mVino').value = w.id; $('mBusca').value = `${w.nombre} · ${w.bodega}`; $('mBusca').classList.add('ok'); drawHits(false); summary(); $('mCajas').focus(); $('mCajas').select(); }
$('mBusca').addEventListener('input', search);
$('mBusca').addEventListener('keydown', e => {
  const open = !$('mList').hidden;
  if (e.key === 'Enter') { e.preventDefault(); if (open && hits[act]) choose(hits[act]); return; }
  if (!open || !['ArrowDown', 'ArrowUp', 'Escape'].includes(e.key)) return;
  e.preventDefault();
  if (e.key === 'Escape') return drawHits(false);
  act = Math.max(0, Math.min(hits.length - 1, act + (e.key === 'ArrowDown' ? 1 : -1))); drawHits(true);
});
$('mList').addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) choose(hits[+li.dataset.i]); });
function openMove(w) {
  $('mCajas').value = $('mBot').value = 0; $('mNota').value = $('mBusca').value = $('mVino').value = $('mNew').value = ''; client = ''; $('mNewW').hidden = true;
  $('mBusca').classList.remove('ok'); drawHits(false); drawPick(); setTipo('entrada'); $('mdlg').showModal();
  if (w) choose(w); else $('mBusca').focus();
}
$('mov').onclick = () => openMove(null);
$('mCancel').onclick = () => $('mdlg').close();
$('mf').addEventListener('submit', async e => {
  e.preventDefault();
  const w = wine($('mVino').value); if (!w) { toast('Elige un vino de la lista.'); $('mBusca').focus(); return; }
  const n = bottles(w); if (!n) { toast('Pon cajas o botellas.'); return; }
  $('mSave').disabled = true;
  const ok = await run('mover', { vinoId: w.id, delta: tipo === 'entrada' ? n : -n, tipo, nota: $('mNota').value, clienteId: client }, 'Movimiento guardado');
  $('mSave').disabled = false; if (ok) $('mdlg').close();
});

// ---- Clients ----
function bars(id, rows, words) { const max = Math.max(1, ...rows.map(r => r[1])); $(id).innerHTML = rows.map(([l, v, p]) => `<div class="br"><span title="${esc(l)}">${esc(l)}</span><div class="tr"><i style="width:${(v / max * 100).toFixed(1)}%"></i></div><b>${words(v, p)}</b></div>`).join('') || '<p class="empty">Sin entregas en este periodo.</p>'; }
function drawStats() {
  $('pLbl').textContent = mode === 'mes' ? day.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }) : day.getFullYear();
  $('cFil').innerHTML = [['', 'Todos los clientes'], ...data.clientes.map(c => [c.id, c.nombre])].map(([id, n]) => `<button class="chip" data-cf="${esc(id)}" aria-pressed="${id === only}">${esc(n)}</button>`).join('');
  const out = data.periodo.filter(m => m.tipo === 'salida' && m.delta < 0 && (!only || m.clienteId === only));
  const byClient = new Map(data.clientes.map(c => [c.nombre, 0])), byWine = new Map(), byMonth = Array(12).fill(0);
  let bot = 0, caj = 0, val = 0;
  for (const m of out) {
    const b = -m.delta, c = m.cliente || 'Sin cliente', w = `${m.vino} · ${m.bodega}`;
    bot += b; caj += b / m.porCaja; val += b * (m.coste || 0);
    byClient.set(c, (byClient.get(c) || 0) + b); byWine.set(w, [(byWine.get(w)?.[0] || 0) + b, m.porCaja]); byMonth[new Date(m.fecha).getMonth()] += b;
  }
  $('sBot').textContent = num(bot); $('sCaj').textContent = num(caj); $('sVal').textContent = eur(val); $('sN').textContent = out.length;
  $('h1').hidden = $('bCli').hidden = Boolean(only); $('hMes').hidden = $('bMes').hidden = mode !== 'ano';
  bars('bCli', [...byClient].sort((a, b) => b[1] - a[1]), v => `${v} bot.`);
  bars('bVin', [...byWine].map(([k, [v, p]]) => [k, v, p]).sort((a, b) => b[1] - a[1]).slice(0, 12), amount);
  bars('bMes', byMonth.map((v, i) => [new Date(2000, i).toLocaleDateString('es-ES', { month: 'short' }), v]), v => `${v} bot.`);
  $('sList').innerHTML = out.slice(-60).reverse().map(m => `<div class="mv"><span class="out">${amount(-m.delta, m.porCaja)}</span> <b>${esc(m.vino)}</b> → ${esc(m.cliente || 'sin cliente')}<small>${[m.bodega, m.nota, when(m.fecha)].filter(Boolean).map(esc).join(' · ')}</small></div>`).join('') || '<p class="empty">Sin entregas en este periodo.</p>';
}
$('cFil').addEventListener('click', e => { const b = e.target.closest('[data-cf]'); if (b) { only = b.dataset.cf; drawStats(); } });
const period = () => { data.periodo = []; drawStats(); load(); };
all('[data-p]').forEach(b => b.onclick = () => { mode = b.dataset.p; press(all('[data-p]'), x => x === b); period(); });
const step = by => { mode === 'mes' ? day.setMonth(day.getMonth() + by, 1) : day.setFullYear(day.getFullYear() + by); period(); };
$('pPrev').onclick = () => step(-1); $('pNext').onclick = () => step(1);
$('cAdd').addEventListener('submit', async e => { e.preventDefault(); if (await run('cliente', { nombre: $('cNew').value }, 'Cliente añadido')) $('cNew').value = ''; });

// ---- Tasks ----
const URGENCY = { 3: 'Urgente', 2: 'Normal', 1: 'Cuando se pueda' };
const stamp = d => new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
let urgency = 2;
function drawTasks() {
  const list = data.tareas || [], open = list.filter(t => !t.hecha).sort((a, b) => b.urgencia - a.urgencia || (a.creada < b.creada ? -1 : 1));
  const done = list.filter(t => t.hecha).sort((a, b) => a.hecha < b.hecha ? 1 : -1).slice(0, 200);
  const tag = t => `<span class="tag u${t.urgencia}">${URGENCY[t.urgencia] || ''}</span>`;
  $('kTareas').textContent = open.length || '';
  $('kList').innerHTML = open.map(t => `<div class="tk" data-id="${esc(t.id)}"><button class="tick" data-k="1" aria-label="Marcar como hecha: ${esc(t.texto)}"></button><p>${esc(t.texto)}<small>Añadida el ${stamp(t.creada)}</small></p>${tag(t)}</div>`).join('') || '<p class="empty">No hay nada pendiente.</p>';
  let month = '';
  $('kHist').innerHTML = done.map(t => {
    const m = new Date(t.hecha).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), head = m !== month ? `<p class="tgrp">${m}</p>` : ''; month = m;
    return `${head}<div class="tk done" data-id="${esc(t.id)}"><button class="tick" data-k="0" aria-label="Volver a pendiente: ${esc(t.texto)}">✓</button><p><span>${esc(t.texto)}</span><small>Hecha el ${stamp(t.hecha)} · añadida el ${stamp(t.creada)}</small></p>${tag(t)}</div>`;
  }).join('') || '<p class="empty">Aún no se ha completado ninguna tarea.</p>';
}
all('[data-u]').forEach(b => b.onclick = () => { urgency = +b.dataset.u; press(all('[data-u]'), x => x === b); });
$('kAdd').addEventListener('submit', async e => { e.preventDefault(); if (!$('kTxt').value.trim()) return; if (await run('tarea', { texto: $('kTxt').value, urgencia: urgency })) { $('kTxt').value = ''; $('kTxt').focus(); } });
async function tick(e) {
  const b = e.target.closest('[data-k]'); if (!b) return;
  b.disabled = true;
  await run('hecha', { tareaId: b.closest('.tk').dataset.id, hecha: b.dataset.k === '1' }, b.dataset.k === '1' ? 'Hecha: pasa al historial' : 'Vuelve a pendientes');
  b.disabled = false;
}
$('kList').addEventListener('click', tick); $('kHist').addEventListener('click', tick);

// ---- Online shop ----
let sureShop = false;
function drawShop() {
  const on = data.activo; if (!sureShop) $('tBtn').textContent = on ? 'Desconectar la tienda' : 'Conectar la tienda';
  $('tBtn').className = `btn${on ? ' ghost' : ''}`;
  $('tTit').textContent = on ? 'La tienda usa este stock' : 'La tienda todavía no usa este stock';
  $('tTxt').textContent = on ? 'Cada venta online se resta aquí sola, y lo que saques para un restaurante deja de venderse en la web.' : 'Al conectarla, la web venderá solo las botellas que haya aquí. Los vinos con 0 botellas o sin unir saldrán como agotados.';
  const linked = new Map(data.vinos.filter(w => w.web).map(w => [w.web, w]));
  $('tList').innerHTML = data.web.map(p => { const w = linked.get(p.id); return `<div class="mv pair${w ? '' : ' off'}"><span>${esc(p.nombre)}</span><b>${w ? `${w.botellas - w.reservadas} bot.` : 'sin unir'}</b></div>`; }).join('');
}
$('tBtn').onclick = async () => {
  if (!sureShop) { sureShop = true; $('tBtn').textContent = data.activo ? 'Pulsa otra vez para desconectar' : 'Pulsa otra vez para conectar'; setTimeout(() => { sureShop = false; drawShop(); }, 5000); return; }
  sureShop = false; await run('activar', { activo: !data.activo }, data.activo ? 'Tienda desconectada' : 'Tienda conectada'); drawShop();
};
async function download() {
  try {
    const copy = await ask('/api/almacen?copia'), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(copy, null, 1)], { type: 'application/json' })); a.download = `stock-${copy.fecha.slice(0, 10)}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000); return true;
  } catch (e) { toast(e.message); return false; }
}
$('copia').onclick = download;
$('archivo').onchange = async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  let datos; try { datos = JSON.parse(await file.text()); } catch { toast('Ese archivo no es una copia del stock.'); return; }
  // Bringing a file in replaces everything, so what was here is downloaded first.
  if (data.vinos.length && !await download()) return;
  if (await run('importar', { datos })) toast(`Hecho: ${data.vinos.length} vinos y ${data.clientes.length} clientes.`);
};
$('salir').onclick = async () => { try { await ask('/api/almacen', { accion: 'salir' }); location.reload(); } catch (e) { toast(e.message); } };

$('lf').addEventListener('submit', async e => {
  e.preventDefault(); $('lErr').textContent = '';
  try { await ask('/api/almacen/entrar', { clave: $('lClave').value }); $('lClave').value = ''; door(false); await load(); }
  catch (err) { $('lErr').textContent = err.message; }
});
load();
// Sales can come in while the page is open.
setInterval(() => { if (!document.hidden && !$('app').hidden && !document.querySelector('dialog[open]')) load(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !$('app').hidden) load(); });
