/* ===================== CONFIRMAR CÓDIGOS (v9.12) =====================
 * Todos los códigos del inventario anterior por familia, con lo que propone el motor y la decisión final:
 * Conservar · Reasignar · Descargo (baja de un bien que existía) · Eliminar con carta (código inválido).
 * Las decisiones se guardan en la hoja G_DECISIONES (solo agrega una pestaña; no cambia nada existente).
 * "Sin código": bienes contados en MALO que necesitan un código para poder darse de baja por descargo.
 */
TITLES.confirmar = ['Confirmar códigos', 'Cada código de SIGES por familia: qué se conserva, qué va a descargo y qué se elimina con carta'];
UI.conf = UI.conf || { tab: 'sob', rub: '', fam: '', q: '', sel: {}, lim: 150, solo: 'todos' };
const CF_TABS = [['asig', 'Asignados', 'as'], ['sob', 'Sobrantes', 'de'], ['res', 'Reservados', 'de'], ['etiqueta', 'Etiqueta cambiada', 'el'], ['mal', 'Mal identificados', 'ca'], ['sin', 'Sin código · por descargar', 'ca']];
const CF_DEC = [['conservar', 'Conservar', 'co'], ['reasignar', 'Reasignar', 'as'], ['descargo', 'Descargo', 'de'], ['eliminar', 'Eliminar', 'el']];
const CF_PROP = { cons: 'conservar', asig: 'reasignar', etiqueta: 'eliminar', mal: 'descargo', res: 'descargo', sob: 'descargo' };
const cfDecs = () => D.dec || (D.dec = {});

function cfData() {
  if (cfData.R === R) return cfData.v;
  const mal = new Set(((R.etiquetas && R.etiquetas.det) || []).filter(x => x.G === 'Incorrecta').map(x => x.B));
  const items = R.inv.map(o => {
    const v = String(o.V || '');
    const k = mal.has(o.code) || /^Etiqueta MAL/i.test(v) ? 'etiqueta' : o.R === 'Conservado' ? 'cons' : o.R === 'Reasignado' ? 'asig' : /^FAMILIA/i.test(v) ? 'mal' : /^Código RESERVADO/i.test(v) || (o.extra && /^Código AGREGADO/i.test(v)) ? 'res' : 'sob';
    const tab = k === 'cons' ? 'asig' : k;
    return { o, k, tab, prop: o.extra && k === 'res' ? 'conservar' : CF_PROP[k] };   // un código agregado después del corte que no se contó se propone «conservar», nunca descargo
  });
  const idx = {}, sin = [];
  R.cod.forEach(c => { const id = c.row.id != null && c.row.id !== '' ? String(c.row.id) : 'x' + c.row.ROW; idx[id] = (idx[id] || 0) + 1; if (c.R === 'NUEVO' && norm(c.F) === 'MALO') sin.push({ c, key: 'REG:' + id + ':' + idx[id] }); });
  cfData.R = R; cfData.v = { items, sin }; return cfData.v;
}
const cfEff = it => { const s = cfDecs()[it.o.code]; return s && s.d && s.d !== 'codigo' ? s.d : it.prop; };
const cfConf = it => { const s = cfDecs()[it.o.code]; return !!(s && s.d && s.d !== 'codigo'); };
function cfVisible() {
  const s = UI.conf, q = norm(s.q), A = cfData().items.filter(it => it.tab === s.tab);
  const f = it => (!q || [it.o.code, it.o.desc, it.o.marca, it.o.modelo, it.o.serie, it.o.asig].some(v => norm(v).includes(q)))
    && (s.solo === 'todos' || (s.solo === 'pend' ? !cfConf(it) : cfConf(it)));
  return { all: A, list: A.filter(it => (!s.rub || it.o.blk.slice(0, 2) === s.rub) && (!s.fam || it.o.blk === s.fam) && f(it)), fam: f };
}
/** Redibuja sin mover la pantalla. */
function cfRender() {
  const y = scrollY;
  render();
  scrollTo(0, y);
}
/** Sobrantes que ya usa un bien sin código: { código: ubicación }. */
function cfSinUsados() {
  const m = {}, D0 = cfDecs();
  cfData().sin.forEach(x => { const d = D0[x.key]; if (d && d.d === 'codigo' && d.n) m[d.n.toUpperCase()] = x.c.E; });
  return m;
}
/** Por cada bien contado en MALO sin código: elige un código sobrante (a descargo) de su misma familia y prefijo, el más antiguo primero. */
function cfSinPlan(L) {
  const usados = cfSinUsados(), por = {};
  cfData().items.filter(it => it.tab === 'sob' && !it.o.extra && (cfEff(it) === 'descargo' || cfEff(it) === 'eliminar') && !usados[it.o.code.toUpperCase()]).forEach(it => {
    const k = it.o.code.slice(0, 10); (por[k] = por[k] || []).push(it); });
  Object.values(por).forEach(a => a.sort((x, y) => String(x.o.fecha || '').localeCompare(String(y.o.fecha || '')) || x.o.code.localeCompare(y.o.code)));
  const out = [], falta = {};
  L.forEach(x => {
    if ((cfDecs()[x.key] || {}).n) return;
    const k = String(x.c.B).slice(0, 10), a = por[k], it = a && a.shift();
    if (it) out.push({ key: x.key, code: it.o.code, u: x.c.E, era: cfEff(it) }); else falta[x.c.D] = (falta[x.c.D] || 0) + 1;
  });
  return { out, falta };
}
const cfMoney = v => v >= 1000 ? '$' + (v / 1000).toFixed(1) + 'k' : money(v);
const cfSeg = it => { const e = cfEff(it); return '<span class="cfseg">' + CF_DEC.map(([d, t, k]) => `<button type="button" class="${e === d ? 'on ' + k : ''}" data-act="cfD" data-k="${esc(it.o.code)}" data-d="${d}" title="${d === 'eliminar' ? 'Eliminar el código con carta al ministerio' : t}">${t}</button>`).join('') + '</span>'; };

MODS.confirmar = {
  html() {
    if (!X.hasBase) return '<div class="card"><p>Primero importe los datos base en Configuración.</p></div>';
    const s = UI.conf, { items, sin } = cfData(), V = cfVisible();
    const cnt = t => t === 'sin' ? sin.length : items.filter(it => it.tab === t).length;
    const conf = items.filter(cfConf).length, pct = items.length ? Math.round(conf / items.length * 100) : 0;
    const sum = d => { const L = items.filter(it => cfEff(it) === d); return { n: L.length, v: L.reduce((a, it) => a + N0(it.o.valor), 0) }; };
    const sC = sum('conservar'), sA = sum('reasignar'), sD = sum('descargo'), sE = sum('eliminar');
    const asignados = sin.filter(x => (cfDecs()[x.key] || {}).n).length;
    const tabs = `<div class="gtabs">${CF_TABS.map(([k, n, c]) => `<button type="button" class="gt${s.tab === k ? ' on' : ''}" data-act="cfTab" data-t="${k}">${n} <small>${fmtN(cnt(k))}</small></button>`).join('')}</div>`;
    const strip = `<div class="card cfstrip">
      <div class="cfpg"><span class="lbl">Avance · <b>${fmtN(conf)} / ${fmtN(items.length)}</b> (${pct}%)</span><div class="cfbar" style="height:8px"><i style="width:${pct}%"></i></div></div>
      <div class="cfchips">
        <span><span class="chip bad">Descargo</span> <b>${fmtN(sD.n)}</b> <span class="hint">${cfMoney(sD.v)}</span> <button class="btn sm" type="button" data-act="cfCsv" data-d="descargo" title="Lista de descargo (CSV) · ${money(sD.v)}">⬇</button></span>
        <span><span class="chip bad" style="background:#fde2e2;color:#8a1f1f">Eliminar con carta</span> <b>${fmtN(sE.n)}</b> <span class="hint">${cfMoney(sE.v)}</span> <button class="btn sm" type="button" data-act="cfCsv" data-d="eliminar" title="Anexo de la carta (CSV) · ${money(sE.v)}">⬇</button></span>
        <span><span class="chip ok">Conservar</span> <b>${fmtN(sC.n)}</b></span><span><span class="chip in">Reasignar</span> <b>${fmtN(sA.n)}</b></span>
        <span title="Bienes en MALO que necesitan un código para darse de baja"><span class="chip new">Sin código</span> <b>${fmtN(asignados)} / ${fmtN(sin.length)}</b></span></div></div>`;
    return `<style>
      .cfseg{display:inline-flex;border:1px solid var(--ln);border-radius:8px;overflow:hidden;white-space:nowrap}.cfseg button{border:0;border-left:1px solid var(--ln);background:transparent;color:var(--mut,#667);padding:5px 7px;font:600 11px inherit;cursor:pointer}.cfseg button:first-child{border-left:0}
      .cfseg button.on.co{background:#d9f2e4;color:#1b7a4a}.cfseg button.on.as{background:#dce9ff;color:#2457b5}.cfseg button.on.de{background:#ffe9cf;color:#a85a00}.cfseg button.on.el{background:#fde2e2;color:#b02a2a}
      body.dark .cfseg button.on.co{background:#1d4a35;color:#6fe0a8}body.dark .cfseg button.on.as{background:#1f3a66;color:#8bb8ff}body.dark .cfseg button.on.de{background:#5a3b12;color:#f5b25f}body.dark .cfseg button.on.el{background:#5a2020;color:#ff9b9b}
      .cfstrip{display:flex;gap:22px;align-items:center;flex-wrap:wrap;padding:12px 16px}.cfpg{width:250px;flex:none}.cfchips{flex:1;display:flex;gap:16px;flex-wrap:wrap;align-items:center}.cfchips>span{white-space:nowrap}.cfchips .btn{padding:1px 7px;margin-left:2px}
      .cfgrp{padding:10px 14px;gap:8px}.cfgrp .gtabs{gap:6px}.cfgrp .gt{padding:3px 10px;font-size:12px;border-radius:8px}.cfgrp .lpills{gap:7px}.cfgrp .lpills .lpill{min-width:130px;padding:5px 10px 6px}
      .lpill .cfbar{align-self:stretch;width:100%;margin-top:5px;height:5px}.lpill.on .cfbar{background:rgba(255,255,255,.25)}.cfgl{font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--mu);font-weight:700;margin:2px 0 -4px}
      .cfbar{height:6px;background:var(--ln);border-radius:4px;overflow:hidden;margin-top:4px}.cfbar i{display:block;height:100%;background:#2E7D32}.cfbox{border:1px solid var(--ln);border-radius:10px;padding:10px;margin:8px 0}
      .cfcb{width:18px;height:18px;border:1.5px solid var(--mut,#889);border-radius:4px;background:transparent;padding:0;cursor:pointer;color:#fff;font-size:12px;line-height:14px}.cfcb.on{background:#E08A2E;border-color:#E08A2E}.cfok{border:0;background:transparent;cursor:pointer;font-size:15px}
    </style>
    ${strip}${tabs}
    ${s.tab === 'sin' ? this.sinHtml() : `<div class="card cgrp cfgrp">${this.grupos(V)}</div>${this.listHtml(V)}`}`;
  },
  /** Rubros (pestañas) y familias (botones con su avance), como las ubicaciones en Conteo. */
  grupos(V) {
    const s = UI.conf, R2 = new Map(), F = new Map();
    V.all.forEach(it => { const r = it.o.blk.slice(0, 2), c = cfConf(it) ? 1 : 0;
      const a = R2.get(r) || { n: 0, c: 0 }; a.n++; a.c += c; R2.set(r, a);
      if (!s.rub || r === s.rub) { const f = F.get(it.o.blk) || { n: 0, c: 0, d: it.o.desc }; f.n++; f.c += c; F.set(it.o.blk, f); } });
    const tot = { n: V.all.length, c: [...R2.values()].reduce((x, a) => x + a.c, 0) };
    const tab = (k, n, a) => `<button type="button" class="gt${s.rub === k ? ' on' : ''}" data-act="cfRub" data-v="${k}">${esc(n)} <small>${fmtN(a.c)}/${fmtN(a.n)}</small>${a.n > a.c ? '' : ' <em style="color:var(--ok)">✔</em>'}</button>`;
    const st = a => a.c >= a.n ? 'e-cerrada' : a.c ? 'e-proceso' : 'e-pendiente';
    const pill = (k, t, a, on) => `<button type="button" class="lpill ${st(a)}${on ? ' on' : ''}" data-act="cfFam" data-b="${k}"><b>${t}</b><small>${fmtN(a.c)}/${fmtN(a.n)} confirmados</small><div class="cfbar"><i style="width:${a.n ? Math.round(a.c / a.n * 100) : 0}%"></i></div></button>`;
    const fa = [...F.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    const all = fa.reduce((x, [, a]) => ({ n: x.n + a.n, c: x.c + a.c }), { n: 0, c: 0 });
    return `<div class="cfgl">Rubro</div><div class="gtabs">${tab('', 'Todos', tot)}${[...R2.keys()].sort().map(r => tab(r, catRubro(r) || 'Rubro ' + r, R2.get(r))).join('')}</div>
      ${s.rub ? '' : '<div class="hint">Elija un rubro para ver sus familias. Ahora ve <b>todas</b>.</div>'}
      ${s.rub ? '<div class="cfgl">Familia</div>' : ''}<div class="lpills">${!s.rub ? '' : pill('', s.rub ? 'Todas las del rubro' : 'Todas las familias', all, s.fam === '')}${!s.rub ? '' : fa.map(([b, a]) => pill(b, `<span class="mono" style="opacity:.6;font-weight:500">${b}</span> ${esc(a.d)}`, a, s.fam === b)).join('')}</div>`;
  },
  listHtml(V) {
    const s = UI.conf, L = V.list, sel = s.sel, nsel = Object.keys(sel).length;
    const tab = CF_TABS.find(t => t[0] === s.tab)[1];
    const hint = { asig: 'Códigos que el motor conserva o reasigna a un bien contado.', sob: 'Códigos de SIGES que ningún bien contado tomó: sobran en su familia.', res: 'Bienes recientes o con serie que no se registraron por su código o serie.', etiqueta: 'La etiqueta se encontró puesta en un bien de otra familia.', mal: 'Registrados con una familia equivocada (el bien es de otra).' }[s.tab];
    const sinU = cfSinUsados();
    const rows = L.slice(0, s.lim).map(it => { const o = it.o, ok = cfConf(it);
      return `<tr><td><button type="button" class="cfcb${sel[o.code] ? ' on' : ''}" data-act="cfSel" data-k="${esc(o.code)}">${sel[o.code] ? '✓' : ''}</button></td><td class="code">${esc(o.code)}</td>
        <td>${esc(o.desc)}<br><span class="hint">${esc([o.marca, o.modelo, o.serie].filter(Boolean).join(' · ') || 's/marca · s/serie')}</span></td>
        <td class="n">${money(o.valor)}<br><span class="hint">${esc(String(o.fecha || '').slice(0, 4))}</span></td><td>${esc(o.asig || '—')}</td>
        <td class="hint" style="max-width:340px;font-size:11.5px">${it.k === 'cons' || it.k === 'asig' ? 'Ahora en: <b>' + esc(o.T || '—') + '</b>' : sinU[o.code.toUpperCase()] ? '🗑 Lo usa un bien en MALO de <b>' + esc(sinU[o.code.toUpperCase()]) + '</b> (se da de baja con este código)' : esc(String(o.V || '').replace(/^Bloque \d+: /, '').replace(/^FAMILIA EQUIVOCADA: /, '').slice(0, 90))}</td>
        <td>${cfSeg(it)}</td><td style="text-align:center"><button type="button" class="cfok" data-act="cfOk" data-k="${esc(o.code)}" title="${ok ? 'Confirmado' : 'Confirmar lo que propone el motor'}" style="color:${ok ? '#2E7D32' : '#999'}">${ok ? '✔' : '○'}</button></td></tr>`; }).join('');
    const bulk = `<div class="row" style="align-items:center;gap:8px"><span class="hint">Aplicar a ${nsel ? '<b>' + nsel + ' seleccionados</b>' : 'lo visible (' + fmtN(L.length) + ')'}:</span>${CF_DEC.map(([d, t]) => `<button class="btn sm" type="button" data-act="cfBulk" data-d="${d}">${t}</button>`).join('')}<button class="btn sm pri" type="button" data-act="cfBulk" data-d="ok">Confirmar lo propuesto</button>${nsel ? '<button class="btn sm" type="button" data-act="cfSelNo">Quitar selección</button>' : ''}</div>`;
    return `<div class="card"><div class="row" style="align-items:flex-end">
      <div class="field" style="flex:1;min-width:200px"><span class="lbl">Buscar</span><input type="search" data-in="cfQ" value="${esc(s.q)}" placeholder="Código, descripción, marca, modelo, serie, ubicación…"></div>
      <div class="field"><span class="lbl">Mostrar</span><select data-ch="cfSolo">${[['todos', 'Todos'], ['pend', 'Por confirmar'], ['ok', 'Confirmados']].map(([v, t]) => `<option value="${v}"${s.solo === v ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <button class="btn sm" type="button" data-act="cfSelAll">Seleccionar todo lo visible</button></div>
      <p class="hint" style="margin:8px 0">${tab}: ${hint} · ${fmtN(L.length)} códigos${s.fam ? ' en la familia ' + s.fam : ''}</p>${bulk}</div>
    <div class="card" style="padding:0"><div class="tw"><table class="t"><thead><tr><th></th><th>Código</th><th>Descripción SIGES</th><th class="n">Valor</th><th>Ubic. SIGES</th><th>Qué pasó</th><th>Decisión</th><th>OK</th></tr></thead><tbody>${rows || '<tr><td colspan="8" class="hint" style="padding:14px">Nada para mostrar con estos filtros.</td></tr>'}</tbody></table></div>${L.length > s.lim ? `<div style="padding:10px;text-align:center"><button class="btn sm" type="button" data-act="cfMore">Mostrar más (${fmtN(L.length - s.lim)})</button></div>` : ''}</div>`;
  },
  sinHtml() {
    const s = UI.conf, q = norm(s.q), L = cfData().sin.filter(x => !q || [x.c.E, x.c.C, x.c.B].some(v => norm(v).includes(q)));
    return `<div class="card"><div class="row" style="align-items:flex-end"><div class="field" style="flex:1"><span class="lbl">Buscar</span><input type="search" data-in="cfQ" value="${esc(s.q)}" placeholder="Ubicación, bien…"></div><span class="hint">${fmtN(L.length)} bienes en MALO sin código en SIGES</span>
      <button class="btn sm pri" type="button" data-act="cfSinAuto" title="Usa los códigos sobrantes (los más antiguos primero; los que estaban en Eliminar pasan a Descargo) de la misma familia, los más antiguos primero">Asignar sobrantes a lo visible (${fmtN(L.filter(x => !(cfDecs()[x.key] || {}).n).length)})</button></div>
      <p class="hint" style="margin:8px 0 0">Para solo una ubicación (por ejemplo CHATARRA) escríbala en el buscador y use el botón. Escriba el código con que se registrará cada bien (formato 11674-XXXX-XXXX) para poder darlo de baja por <b>descargo</b>. Queda guardado en la hoja G_DECISIONES.</p></div>
    <div class="card" style="padding:0"><div class="tw"><table class="t"><thead><tr><th>Ubicación</th><th>Bien</th><th>Código provisional</th><th>Código a asignar</th></tr></thead><tbody>${L.slice(0, UI.conf.lim).map(x => { const d = cfDecs()[x.key] || {};
      return `<tr><td>${esc(x.c.E)}</td><td>${esc(x.c.C)}</td><td class="code hint">${esc(x.c.B)}</td><td><input class="mono" style="width:190px" data-ch="cfCod" data-k="${esc(x.key)}" value="${esc(d.n || '')}" placeholder="11674-0000-0000"></td></tr>`; }).join('') || '<tr><td colspan="4" class="hint" style="padding:14px">No hay bienes en MALO sin código.</td></tr>'}</tbody></table></div></div>`;
  }
};
async function cfSave(list) {
  const D0 = cfDecs(), prev = {};
  list.forEach(x => { prev[x.k] = D0[x.k]; D0[x.k] = x.d ? { d: x.d, n: x.n || '', por: ME.nombre || '', f: Date.now() } : undefined; if (!x.d) delete D0[x.k]; });
  cfRender();
  try { const r = await api('api_g_decSet', list); D.dec = r.dec; }
  catch (e) { list.forEach(x => { if (prev[x.k]) D0[x.k] = prev[x.k]; else delete D0[x.k]; }); toast(errMsg(e), true); }
  recompute(); cfRender();   // las decisiones (Reasignar / Descargo / Eliminar) cambian qué códigos se reciclan
}
Object.assign(ACT, {
  cfRub: b => { UI.conf.rub = b.dataset.v; UI.conf.fam = ''; UI.conf.sel = {}; UI.conf.lim = 150; cfRender(); },
  cfTab: b => { UI.conf.tab = b.dataset.t; UI.conf.rub = ''; UI.conf.fam = ''; UI.conf.sel = {}; UI.conf.lim = 150; UI.conf.q = ''; render(); },
  cfFam: b => { UI.conf.fam = b.dataset.b; UI.conf.sel = {}; UI.conf.lim = 150; cfRender(); },
  cfSel: b => { const k = b.dataset.k; if (UI.conf.sel[k]) delete UI.conf.sel[k]; else UI.conf.sel[k] = 1; cfRender(); },
  cfSelAll: () => { cfVisible().list.forEach(it => UI.conf.sel[it.o.code] = 1); cfRender(); },
  cfSelNo: () => { UI.conf.sel = {}; cfRender(); },
  cfMore: () => { UI.conf.lim += 300; cfRender(); },
  cfD: b => cfSave([{ k: b.dataset.k, d: b.dataset.d }]),
  cfOk: b => { const it = cfData().items.find(x => x.o.code === b.dataset.k); if (!it) return; cfSave([{ k: it.o.code, d: cfConf(it) ? '' : cfEff(it) }]); },
  cfBulk: b => {
    const V = cfVisible(), keys = Object.keys(UI.conf.sel), L = keys.length ? V.all.filter(it => UI.conf.sel[it.o.code]) : V.list;
    if (!L.length) return toast('No hay códigos para aplicar.', true);
    if (L.length > 25 && !confirm(`Aplicar a ${fmtN(L.length)} códigos?`)) return;
    UI.conf.sel = {}; cfSave(L.map(it => ({ k: it.o.code, d: b.dataset.d === 'ok' ? cfEff(it) : b.dataset.d })));
  },
  cfSinAuto: () => {
    const q = norm(UI.conf.q), L = cfData().sin.filter(x => !q || [x.c.E, x.c.C, x.c.B].some(v => norm(v).includes(q)));
    const { out, falta } = cfSinPlan(L);
    if (!out.length) return toast(Object.keys(falta).length ? 'No hay códigos sobrantes disponibles en esas familias.' : 'Nada pendiente para asignar.', true);
    const nf = Object.values(falta).reduce((a, v) => a + v, 0), ne = out.filter(o => o.era === 'eliminar').length, ub = [...new Set(out.map(o => o.u))];
    if (!confirm(`Asignar ${fmtN(out.length)} códigos sobrantes a bienes de ${ub.length > 3 ? ub.length + ' ubicaciones' : ub.join(', ')}?` + (ne ? `\n\n${fmtN(ne)} de esos códigos estaban en Eliminar con carta y pasan a Descargo.` : '') + (nf ? `\n\n${fmtN(nf)} bienes se quedan sin código (no hay más sobrantes en su familia).` : ''))) return;
    cfSave(out.flatMap(o => [{ k: o.key, d: 'codigo', n: o.code }, { k: o.code, d: 'descargo' }]));
    toast(`${fmtN(out.length)} asignados` + (nf ? ` · ${fmtN(nf)} sin código disponible` : ''));
  },
  cfCsv: b => {
    const d = b.dataset.d, L = cfData().items.filter(it => cfEff(it) === d).sort((a, c) => a.o.code.localeCompare(c.o.code));
    if (!L.length) return toast('No hay códigos en esta lista.', true);
    const usados = cfSinUsados(), q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const head = ['Código', 'Bloque', 'Descripción', 'Marca', 'Modelo', 'Serie', 'Fecha adquisición', 'Valor', 'Calidad', 'Ubicación SIGES', 'Motivo', 'Confirmado', 'Bien contado en (usa este código)'];
    const csv = '﻿' + [head, ...L.map(it => [it.o.code, it.o.blk, it.o.desc, it.o.marca, it.o.modelo, it.o.serie, it.o.fecha, it.o.valor, it.o.calidad, it.o.asig, String(it.o.V || ''), cfConf(it) ? 'Sí' : 'No', usados[it.o.code.toUpperCase()] || ''])].map(r => r.map(q).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = (d === 'eliminar' ? 'Eliminacion_con_carta' : 'Descargo') + '_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
});
INP.cfQ = debounce(el => { UI.conf.q = el.value; UI.conf.lim = 150; const pos = el.selectionStart; cfRender(); const n = $('[data-in="cfQ"]'); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} } }, 250);
INP.cfSolo = el => { UI.conf.solo = el.value; UI.conf.lim = 150; cfRender(); };
INP.cfCod = el => {
  const v = el.value.trim().toUpperCase();
  if (v && !/^\d{5}-\d{4}-\d{4}$/.test(v)) { toast('El código debe verse así: 11674-1102-0001', true); return; }
  cfSave([{ k: el.dataset.k, d: v ? 'codigo' : '', n: v }]);
};
