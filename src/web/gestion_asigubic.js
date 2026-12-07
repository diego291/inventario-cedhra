/* ===================== CÓDIGOS POR UBICACIÓN (v9.15) =====================
 * Por aula/oficina: cada bien contado con el código que se le asigna (conservado / reciclado / nuevo), en rangos,
 * más un cuadre de cantidades y conflictos (códigos repetidos, bien sin código, código marcado descargo/eliminar).
 */
TITLES.asigubic = ['Códigos por ubicación', 'Qué código lleva cada bien, por aula u oficina, y cuadre de cantidades'];
UI.au = UI.au || { q: '', u: '', solo: false };
const auSuf = c => { const m = /^(\d+)-(\d+)-(\d+)$/.exec(String(c || '')); return m ? { p: m[1] + '-' + m[2] + '-', n: +m[3], w: m[3].length } : null; };
function auRangos(codes) {
  const A = codes.map(auSuf).filter(Boolean).sort((a, b) => (a.p > b.p ? 1 : a.p < b.p ? -1 : a.n - b.n)), out = [];
  let i = 0;
  while (i < A.length) { let j = i; while (j + 1 < A.length && A[j + 1].p === A[i].p && A[j + 1].n === A[j].n + 1) j++;
    const f = n => String(n.n).padStart(n.w, '0'); out.push(j === i ? A[i].p + f(A[i]) : A[i].p + f(A[i]) + ' → ' + f(A[j]) + ' (' + (j - i + 1) + ')'); i = j + 1; }
  return out;
}
function auData() {
  if (auData.R === R && auData.D === D.dec) return auData.v;
  const eff = {}; cfData().items.forEach(it => { eff[it.o.code] = cfEff(it); });
  const cnt = {}; R.cod.forEach(c => { if (c.B) cnt[c.B] = (cnt[c.B] || 0) + 1; });
  const fj = D.fij || {}, ik = {}; R.cod.forEach(c => { const id = c.row.id != null && c.row.id !== '' ? String(c.row.id) : 'x' + c.row.ROW; ik[id] = (ik[id] || 0) + 1; c.__key = 'REG:' + id + ':' + ik[id]; });
  const U = new Map();
  R.cod.forEach(c => {
    const k = c.E || '(sin ubicación)'; let u = U.get(k);
    if (!u) U.set(k, u = { u: k, tipo: (c.row && c.row.D) || '', L: [], rows: new Map(), fam: new Map(), fijos: 0, sinfij: 0, rotos: 0, con: 0, rec: 0, nue: 0, malo: 0, dup: 0, sin: 0, conf: 0 });
    const st = c.R === 'Conservado' ? 'con' : c.R === 'NUEVO' && !c.alias ? 'nue' : 'rec'; u[st]++;
    if (norm(c.F) === 'MALO') u.malo++;
    const bad = !c.B ? 'sin' : cnt[c.B] > 1 ? 'dup' : (eff[c.B] === 'descargo' || eff[c.B] === 'eliminar') && !(c.alias && ((D.dec || {})[c.key] || {}).d === 'codigo') ? 'conf' : ''; if (bad) u[bad]++;
    c.__bad = bad; u.L.push(c);
    if (c.R !== 'Conservado') { const f = fj[c.__key]; if (c.alias || (f && f.c === c.B)) u.fijos++; else if (f) u.rotos++; else u.sinfij++; }
    if (c.row && c.row.j != null) u.rows.set(c.row.j, c.row.L);
    let f = u.fam.get(c.D); if (!f) u.fam.set(c.D, f = { blk: c.D, desc: String(c.C || '').replace(/^🔒 ?/, ''), con: [], rec: [], nue: [], sin: 0, malo: 0, units: [] }); f.units.push(c); f[st].push(c.B); if (!c.B) f.sin++; if (norm(c.F) === 'MALO') f.malo++;
  });
  const v = [...U.values()].map(u => { u.n = u.L.length; u.reg = [...u.rows.values()].reduce((a, x) => a + N0(x), 0); u.cuadra = u.reg === u.n; u.prob = u.dup + u.sin + u.conf + u.rotos + (u.cuadra ? 0 : 1); return u; }).sort((a, b) => String(a.u).localeCompare(String(b.u)));
  auData.R = R; auData.D = D.dec; auData.v = v; return v;
}
const auVisible = () => { const q = norm(UI.au.q); return auData().filter(u => (!q || norm(u.u).includes(q)) && (!UI.au.solo || u.prob)); };
function auFamTable(u, pdf) {
  const F = [...u.fam.values()].sort((a, b) => String(a.blk).localeCompare(String(b.blk)));
  const cell = (A, cls, t) => A.length ? `<div><span class="au-t ${cls}">${t}</span> ${auRangos(A).map(esc).join(' · ')}</div>` : '';
  const one = (f, n, d) => `<tr><td class="l" style="white-space:nowrap">${esc(f.blk)}</td><td class="l">${d}</td><td>${fmtN(n.n)}</td><td class="l au-c">${cell(n.con, 'co', 'Conserva')}${cell(n.rec, 'rc', 'Recicla')}${cell(n.nue, 'nu', 'Nuevo')}${n.sin ? `<div style="color:#C62828">${n.sin} sin código</div>` : ''}</td></tr>`;
  return F.map(f => {
    if (!/99$/.test(String(f.blk))) return one(f, { n: f.con.length + f.rec.length + f.nue.length, con: f.con, rec: f.rec, nue: f.nue, sin: f.sin }, esc(f.desc));
    const G = new Map(); f.units.forEach(c => { const k = c.row.j; if (!G.has(k)) G.set(k, []); G.get(k).push(c); });
    return [...G.values()].map(A => { const st = c => A.filter(x => auEst(x) === c).map(x => x.B); const q = auQue(A[0]);
      return one(f, { n: A.length, con: st('Conserva'), rec: st('Recicla'), nue: st('Nuevo'), sin: A.filter(x => !x.B).length }, `<b>${esc(q)}</b> <span class="hint">· ${esc(f.desc)}</span>`); }).join('');
  }).join('');
}
/** Detalle de los problemas de una ubicación: qué códigos son, por qué y dónde más aparecen. */
function auProb(u) {
  const dec = D.dec || {}, mk = (c, extra) => `<tr><td class="code" style="white-space:nowrap">${esc(c.B || '—')}</td><td>${esc(String(c.C || '').replace(/^🔒 ?/, ''))}${au99(c) ? ` <span class="hint">· ${esc(auQue(c))}</span>` : ''}</td><td>${extra}</td></tr>`;
  const go = (c, t) => c.B ? `<a href="#" data-act="auVerCf" data-k="${esc(c.B)}">${t}</a>` : '';
  const sec = (tit, col, rows, ayuda) => rows.length ? `<div style="margin:8px 0"><b style="color:${col}">${tit} (${rows.length})</b> <span class="hint">${ayuda}</span><div class="tw"><table class="t"><thead><tr><th>Código</th><th>Bien</th><th>Detalle</th></tr></thead><tbody>${rows.join('')}</tbody></table></div></div>` : '';
  const dup = u.L.filter(c => c.__bad === 'dup').map(c => { const otros = R.cod.filter(x => x !== c && x.B === c.B); return mk(c, `También lo lleva: ${otros.map(x => `<b>${esc(String(x.C || '').replace(/^🔒 ?/, ''))}</b> en <b>${esc(x.E)}</b> (${esc(x.R === 'NUEVO' ? 'nuevo' : x.R === 'Conservado' ? 'conserva' : 'recicla')})`).join(' · ')}`); });
  const conf = u.L.filter(c => c.__bad === 'conf').map(c => { const d = (dec[c.B] || {}).d, e = d || 'descargo'; return mk(c, `Marcado como <b>${esc(e)}</b>${d ? '' : ' (propuesta)'} en Confirmar pero se le asigna a este bien · ${go(c, 'ver en Confirmar')}`); });
  const sin = u.L.filter(c => c.__bad === 'sin').map(c => mk(c, 'Este bien no recibió código'));
  const malo = u.L.filter(c => norm(c.F) === 'MALO').map(c => mk(c, `Calidad MALO · lleva ${esc(c.R === 'NUEVO' && !c.alias ? 'código nuevo' : c.R === 'Conservado' ? 'su código' : 'código reciclado')}`));
  const h = sec('🔁 Códigos repetidos', '#C62828', dup, 'el mismo código está asignado a más de un bien') + sec('⛔ Con código en descargo/eliminar', '#C62828', conf, 'el código sale del inventario pero se está usando para un bien contado') + sec('❓ Bienes sin código', '#C62828', sin, '') + sec('🛠 En mal estado', '#6B7280', malo, 'bienes contados en calidad MALO');
  return h ? `<details open style="margin:6px 0"><summary style="cursor:pointer"><b>Detalle de lo que marca alerta</b></summary>${h}</details>` : '';
}
const auCss = `.au-t{display:inline-block;font-size:.8em;font-weight:700;padding:0 5px;border-radius:4px;margin-right:3px}.au-t.co{background:#E3F2E5;color:#2E7D32}.au-t.rc{background:#E4ECFA;color:#1F4E9E}.au-t.nu{background:#FDE9D0;color:#B35C00}.au-c div{margin:1px 0;word-break:break-word}`;
MODS.asigubic = {
  html() {
    if (!X.hasBase) return '<div class="card"><p>Primero importe los datos base en Configuración.</p></div>';
    const s = UI.au, all = auData(), L = auVisible(), T = k => all.reduce((a, u) => a + u[k], 0);
    const cur = all.find(u => u.u === s.u) || L[0] || all[0];
    const codes = R.cod.map(c => c.B).filter(Boolean);
    const ok = !T('dup') && !T('sin') && !T('conf') && all.every(u => u.cuadra);
    const kp = (t, v, sub, bad) => `<div class="card" style="flex:1;min-width:140px;padding:10px 12px"><span class="lbl">${t}</span><div style="font-size:22px;font-weight:700;color:${bad ? '#C62828' : 'inherit'}">${v}</div><span class="hint">${sub || ''}</span></div>`;
    const list = L.map(u => `<button type="button" data-act="auSel" data-u="${esc(u.u)}" class="btn sm${cur && cur.u === u.u ? ' pri' : ''}" style="display:flex;justify-content:space-between;width:100%;text-align:left;margin-bottom:4px"><span style="overflow:hidden;text-overflow:ellipsis">${esc(u.u)}</span><span>${fmtN(u.n)}${u.prob ? ' <b style="color:#C62828">⚠</b>' : u.sinfij ? ' <span class="hint">○</span>' : ' 🔒'}</span></button>`).join('');
    const det = !cur ? '' : `<div class="card"><div class="row" style="justify-content:space-between;align-items:center"><div><b style="font-size:16px">${esc(cur.u)}</b> <span class="hint">${esc(cur.tipo)}</span></div>
        <div class="row"><button class="btn sm pri" type="button" data-act="auPdf">📄 PDF de esta ubicación</button><button class="btn sm" type="button" data-act="auCsv" data-u="${esc(cur.u)}">⬇ CSV</button></div></div>
      <div class="row" style="margin:6px 0;align-items:center"><span class="hint">🔒 Fijados ${fmtN(cur.fijos)} de ${fmtN(cur.fijos + cur.sinfij + cur.rotos)}${cur.rotos ? ` · <b style="color:#C62828">${cur.rotos} ya no aplican</b>` : ''}</span>
        <button class="btn sm" type="button" data-act="auFijar" data-u="${esc(cur.u)}">🔒 Fijar esta ubicación</button><button class="btn sm" type="button" data-act="auLiberar" data-u="${esc(cur.u)}">🔓 Liberar</button></div>
      <div class="row" style="margin:0 0 6px;align-items:center;gap:6px;flex-wrap:wrap"><span class="hint">Liberar solo un código fijado (el bien recalcula su código; los demás no cambian):</span><input id="auLibC" class="mono" style="width:190px" placeholder="11674-1231-0007" autocomplete="off"><button class="btn sm" type="button" data-act="auLibUno">🔓 Liberar este código</button></div>
      <p style="margin:8px 0">Bienes contados <b>${fmtN(cur.n)}</b> = Conservan <b>${fmtN(cur.con)}</b> + Reciclan <b>${fmtN(cur.rec)}</b> + Nuevos <b>${fmtN(cur.nue)}</b> · Registrado en conteo <b>${fmtN(cur.reg)}</b> ${cur.cuadra ? '<b style="color:#2E7D32">✓ cuadra</b>' : '<b style="color:#C62828">✗ no cuadra (' + (cur.n - cur.reg > 0 ? '+' : '') + (cur.n - cur.reg) + ')</b>'}${cur.malo ? ` · ${cur.malo} en mal estado` : ''}${cur.dup ? ` · <b style="color:#C62828">${cur.dup} código repetido</b>` : ''}${cur.sin ? ` · <b style="color:#C62828">${cur.sin} sin código</b>` : ''}${cur.conf ? ` · <b style="color:#C62828">${cur.conf} con código en descargo/eliminar</b>` : ''}</p>
      ${auProb(cur)}
      <div class="tw"><table class="t"><thead><tr><th>Bloque</th><th>Familia</th><th class="n">Cant.</th><th>Códigos que lleva</th></tr></thead><tbody>${auFamTable(cur)}</tbody></table></div></div>`;
    return `<style>${auCss}</style>
    <div class="row" style="gap:10px;flex-wrap:wrap">${kp('Bienes contados', fmtN(R.cod.length), fmtN(all.length) + ' ubicaciones')}${kp('Códigos distintos', fmtN(new Set(codes).size), codes.length === R.cod.length ? 'uno por bien ✓' : 'faltan ' + (R.cod.length - codes.length), codes.length !== R.cod.length)}${kp('Repetidos', fmtN(T('dup')), 'mismo código a 2+ bienes', T('dup'))}${kp('En descargo/eliminar', fmtN(T('conf')), 'código asignado a un bien pero marcado para salir', T('conf'))}${kp('Códigos fijados', fmtN(T('fijos')) + ' / ' + fmtN(T('fijos') + T('sinfij') + T('rotos')), T('rotos') ? T('rotos') + ' fijados que ya no aplican' : T('sinfij') ? fmtN(T('sinfij')) + ' sin fijar' : 'todo fijado 🔒', T('rotos'))}${kp('No cuadran', fmtN(all.filter(u => !u.cuadra).length), 'ubicaciones: contados ≠ registrado', all.some(u => !u.cuadra))}</div>
    ${ok ? '<div class="card" style="border-left:4px solid #2E7D32"><b>Todo cuadra:</b> cada bien tiene un código distinto y las cantidades coinciden por ubicación.</div>' : ''}
    <div class="card"><div class="row" style="align-items:flex-end"><div class="field" style="flex:1;min-width:200px"><span class="lbl">Buscar ubicación</span><input type="search" data-in="auQ" value="${esc(s.q)}" placeholder="A1, Colecturía, Galera…"></div>
      <label class="chk"><input type="checkbox" data-ch="auSolo"${s.solo ? ' checked' : ''}> Solo con problemas</label>
      <button class="btn sm pri" type="button" data-act="auPdfAll">📄 PDF de todas las ubicaciones</button><button class="btn sm" type="button" data-act="auFijar" data-u="">🔒 Fijar todo lo pendiente</button><button class="btn sm" type="button" data-act="auLiberar" data-u="">🔓 Liberar todo</button><button class="btn sm pri" type="button" data-act="au99">📄 Bienes “Otros” (99)</button><button class="btn sm pri" type="button" data-act="auRep">📄 Reparto por familia (PDF)</button><button class="btn sm" type="button" data-act="auCsv" data-u="">⬇ CSV de todas</button></div></div>
    <div style="display:grid;grid-template-columns:minmax(200px,260px) minmax(0,1fr);gap:12px;align-items:start"><div class="card" style="max-height:70vh;overflow:auto;padding:8px">${list || '<span class="hint">Sin resultados</span>'}</div>${det}</div>`;
  }
};
const au99 = c => /99$/.test(String(c.D));
const auObs = c => String((c.row && c.row.src && c.row.src.obs) || '').replace(/\[REVISAR:[^\]]*\]/g, '').replace(/\s*[\r\n]+\s*/g, ' / ').trim();
const auQue = c => auObs(c) || '⚠ sin detalle en observaciones';
const auEst = c => c.R === 'Conservado' ? 'Conserva' : c.R === 'NUEVO' && !c.alias ? 'Nuevo' : 'Recicla';
function auRuns(L, key) {
  const A = L.map(c => ({ c, s: auSuf(c.B) })).filter(x => x.s).sort((a, b) => (a.s.p > b.s.p ? 1 : a.s.p < b.s.p ? -1 : a.s.n - b.s.n)), out = [];
  let i = 0;
  while (i < A.length) { let j = i; while (j + 1 < A.length && A[j + 1].s.p === A[i].s.p && A[j + 1].s.n === A[j].s.n + 1 && key(A[j + 1].c) === key(A[i].c)) j++;
    out.push({ a: A[i].c.B, b: A[j].c.B, n: j - i + 1, items: A.slice(i, j + 1).map(x => x.c) }); i = j + 1; }
  return out;
}
function auAntes(items) {
  if (!auAntes.I || auAntes.R !== R) { auAntes.I = {}; R.inv.forEach(o => { auAntes.I[o.code] = o.T || ''; }); auAntes.R = R; }
  const S = [...new Set(items.filter(c => c.R !== 'NUEVO' || c.alias).map(c => auAntes.I[c.B] || '(sin ubic.)'))];
  return items.every(c => c.R === 'NUEVO' && !c.alias) ? '—' : S.slice(0, 3).join(', ') + (S.length > 3 ? ' +' + (S.length - 3) : '');
}
const auTCss = `<style>.tr th{background:#1F3864;color:#fff;font-size:8pt;padding:3pt;text-align:left}.tr td{border-bottom:.5pt solid #ccc;padding:2.5pt 3pt;font-size:8.5pt;vertical-align:top}.tr td.cd{font-family:Consolas,monospace;font-weight:bold;white-space:nowrap}.tr td.n{text-align:right}.tr tr{page-break-inside:avoid}.tr h2{font-size:10pt;color:#1F3864;margin:9pt 0 2pt;page-break-after:avoid}${auCss}</style>`;
const auEstTag = e => `<span class="au-t ${e === 'Conserva' ? 'co' : e === 'Recicla' ? 'rc' : 'nu'}">${e}</span>`;
function auReporte(us) {
  return us.map(u => {
    const F = [...u.fam.keys()].sort(), rows = F.map(b => { const L = u.L.filter(c => c.D === b), q = /99$/.test(String(b));
      return auRuns(L, c => auEst(c) + (q ? '|' + c.row.j : '')).map((r, i) => `<tr><td>${i ? '' : esc(b)}</td><td>${q ? '<b>' + esc(auQue(r.items[0])) + '</b><br>' + esc(String(L[0].C || '').replace(/^🔒 ?/, '')).slice(0, 40) : i ? '' : esc(String(L[0].C || '').replace(/^🔒 ?/, ''))}</td><td class="cd">${esc(r.a)}</td><td class="cd">${r.n > 1 ? esc(r.b) : '—'}</td><td class="n">${r.n}</td><td>${auEstTag(auEst(r.items[0]))}</td><td>${esc(auAntes(r.items))}</td></tr>`).join('')
        + L.filter(c => !auSuf(c.B)).map(() => `<tr><td></td><td></td><td colspan="5" style="color:#C62828">Bien sin código</td></tr>`).join(''); }).join('');
    return `<section class="doc tr">${auTCss}${ttHead('CÓDIGOS A COLOCAR · ' + u.u, u.tipo || 'Asignación de códigos')}
    <div class="res">Bienes ${fmtN(u.n)} = Conservan ${fmtN(u.con)} + Reciclan ${fmtN(u.rec)} + Nuevos ${fmtN(u.nue)} · Registrado ${fmtN(u.reg)} ${u.cuadra ? '✓' : '✗'}</div>
    <table><thead><tr><th>Bloque</th><th>Familia</th><th>Desde</th><th>Hasta</th><th>Cant.</th><th>Qué es</th><th>Antes en SIGES</th></tr></thead><tbody>${rows}</tbody></table>
    <p style="font-size:8pt;color:#555;margin-top:6pt">Desde–Hasta: códigos consecutivos de la misma familia. Conserva = el bien ya tiene ese código. Recicla = código de SIGES sin usar que se le coloca. Nuevo = código nuevo a cargar a SIGES.</p></section>`; }).join('');
}
function auReparto() {
  const G = new Map(); R.cod.forEach(c => { if (!G.has(c.D)) G.set(c.D, []); G.get(c.D).push(c); });
  const body = [...G.keys()].sort().map(b => { const L = G.get(b), runs = auRuns(L, c => c.E + '|' + auEst(c) + (au99(c) ? '|' + c.row.j : '')), n0 = L.filter(c => !auSuf(c.B)).length;
    return `<h2>${esc(b)} · ${esc(String(L[0].C || '').replace(/^🔒 ?/, ''))} <span style="font-weight:normal;color:#555">(${fmtN(L.length)} bienes)</span></h2><table><thead><tr><th>Desde</th><th>Hasta</th><th>Cant.</th><th>Ubicación donde se coloca</th><th>Qué es</th><th>Detalle</th></tr></thead><tbody>`
      + runs.map(r => `<tr><td class="cd">${esc(r.a)}</td><td class="cd">${r.n > 1 ? esc(r.b) : '—'}</td><td class="n">${r.n}</td><td>${esc(r.items[0].E)}</td><td>${auEstTag(auEst(r.items[0]))}</td><td>${au99(r.items[0]) ? esc(auQue(r.items[0])) : ''}</td></tr>`).join('') + (n0 ? `<tr><td colspan="6" style="color:#C62828">${n0} bienes sin código</td></tr>` : '') + '</tbody></table>'; }).join('');
  return `<section class="doc tr">${auTCss}${ttHead('REPARTO DE CÓDIGOS POR FAMILIA', 'De qué código a qué código va a cada ubicación')}${body}</section>`;
}
async function auFijarSave(fn, arg, msg) {
  try { const r = await api(fn, arg); D.fij = r.fij; recompute(); render(); toast(msg); } catch (e) { toast(errMsg(e), true); }
}
function au99Rep() {
  const G = new Map(); R.cod.filter(au99).forEach(c => { const k = c.E + '|' + c.row.j; if (!G.has(k)) G.set(k, []); G.get(k).push(c); });
  const L = [...G.values()].sort((a, b) => String(a[0].E).localeCompare(String(b[0].E)) || String(a[0].D).localeCompare(String(b[0].D)));
  const sin = L.filter(A => !auObs(A[0])).length, tot = L.reduce((a, A) => a + A.length, 0);
  const body = L.map(A => { const c = A[0], cal = ['BUENO', 'REGULAR', 'MALO'].map(q => [q[0], A.filter(x => norm(x.F) === q).length]).filter(x => x[1]).map(x => x.join('')).join(' ');
    return `<tr><td class="l">${esc(c.E)}</td><td class="l">${esc(c.D)}</td><td class="l"><b>${esc(auQue(c))}</b></td><td class="n">${A.length}</td><td class="l">${cal}</td><td class="l au-c">${[['Conserva', 'co'], ['Recicla', 'rc'], ['Nuevo', 'nu']].map(([e, k]) => { const x = A.filter(y => auEst(y) === e).map(y => y.B); return x.length ? `<div><span class="au-t ${k}">${e}</span> ${auRangos(x).map(esc).join(' · ')}</div>` : ''; }).join('')}</td></tr>`; }).join('');
  return `<section class="doc tr">${auTCss}${ttHead('BIENES “OTROS NO INCLUIDOS EN ESTE RUBRO” · QUÉ ES CADA UNO', 'Familias 99, según las observaciones del conteo')}
  <div class="res">${fmtN(tot)} bienes en ${fmtN(L.length)} registros · ${sin} registros sin detalle en observaciones</div>
  <table><thead><tr><th>Ubicación</th><th>Bloque</th><th>Qué es (observaciones)</th><th>Cant.</th><th>Calidad</th><th>Código(s) asignado(s)</th></tr></thead><tbody>${body}</tbody></table></section>`;
}
Object.assign(ACT, {
  au99: () => ttRepModal(au99Rep(), 'Bienes_otros_99_' + new Date().toISOString().slice(0, 10)),
  auFijar: b => {
    const us = b.dataset.u ? auData().filter(u => u.u === b.dataset.u) : auData(), list = [];
    us.forEach(u => u.L.forEach(c => { if (c.R === 'Conservado' || !c.B) return; const f = (D.fij || {})[c.__key]; if (f && f.c === c.B) return; list.push({ k: c.__key, c: c.B, b: c.D, u: u.u }); }));
    if (!list.length) return toast('No hay códigos pendientes de fijar');
    if (list.length > 25 && !confirm(`Fijar ${fmtN(list.length)} códigos? Cada bien conservará su código aunque cambie el conteo.`)) return;
    auFijarSave('api_g_fijar', list, `${fmtN(list.length)} códigos fijados 🔒`);
  },
  auLibUno: () => {
    const el = $('#auLibC'), q = String((el && el.value) || '').trim().toUpperCase(); if (!/^\d{5}-\d{4}-\d{4}$/.test(q)) return toast('Escriba el código completo, por ejemplo 11674-1231-0007', true);
    const keys = Object.keys(D.fij || {}).filter(k => { const v = D.fij[k], c = String((v && v.c) || v || '').toUpperCase(); return c === q; });
    if (!keys.length) return toast('Ese código no está fijado a ningún bien', true);
    if (!confirm(`Liberar el código ${q}? El bien que lo tiene fijado recalculará su código. Los demás códigos fijados no cambian.`)) return;
    auFijarSave('api_g_fijarQuitar', keys, 'Código ' + q + ' liberado 🔓');
  },
  auLiberar: b => {
    const us = b.dataset.u ? auData().filter(u => u.u === b.dataset.u) : null;
    const keys = us ? us.flatMap(u => u.L.map(c => c.__key)).filter(k => (D.fij || {})[k]) : 'todo';
    if (us && !keys.length) return toast('Esa ubicación no tiene códigos fijados');
    if (!confirm(us ? `Liberar ${fmtN(keys.length)} códigos fijados de esta ubicación? Podrán cambiar si cambia el conteo.` : 'Liberar TODOS los códigos fijados? Podrán cambiar si cambia el conteo.')) return;
    auFijarSave('api_g_fijarQuitar', keys, 'Códigos liberados 🔓');
  },
  auVerCf: b => { const it = cfData().items.find(x => x.o.code === b.dataset.k); if (!it) return toast('Ese código no está en Confirmar', true); const s = UI.conf; s.tab = it.tab; s.q = b.dataset.k; s.rub = ''; s.fam = ''; s.solo = 'todos'; s.sel = {}; go('confirmar'); },
  auSel: b => { UI.au.u = b.dataset.u; render(); },
  auPdf: () => { const u = auData().find(x => x.u === UI.au.u) || auVisible()[0]; if (u) ttRepModal(auReporte([u]), 'Codigos_' + String(u.u).replace(/\s+/g, '_')); },
  auRep: () => ttRepModal(auReparto(), 'Reparto_de_codigos_por_familia_' + new Date().toISOString().slice(0, 10)),
  auPdfAll: () => ttRepModal(auReporte(auVisible()), 'Codigos_por_ubicacion_' + new Date().toISOString().slice(0, 10)),
  auCsv: b => {
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', us = b.dataset.u ? auData().filter(u => u.u === b.dataset.u) : auData();
    const rows = [['Ubicación', 'Bloque', 'Familia', 'Detalle (observaciones)', 'Código asignado', 'Estado', 'Calidad']];
    us.forEach(u => u.L.slice().sort((a, z) => String(a.D).localeCompare(String(z.D)) || String(a.B).localeCompare(String(z.B))).forEach(c => rows.push([u.u, c.D, String(c.C || '').replace(/^🔒 ?/, ''), au99(c) ? auQue(c) : '', c.B, c.R, c.F])));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'Codigos_' + (b.dataset.u ? b.dataset.u.replace(/\s+/g, '_') : 'por_ubicacion') + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
});
INP.auQ = debounce(el => { UI.au.q = el.value; const p = el.selectionStart; render(); const n = $('[data-in="auQ"]'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }, 250);
INP.auSolo = el => { UI.au.solo = el.checked; render(); };
