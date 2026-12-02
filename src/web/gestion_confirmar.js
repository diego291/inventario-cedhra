/* ===================== CONFIRMAR CÓDIGOS (v9.12) =====================
 * Todos los códigos del inventario anterior por familia, con lo que propone el motor y la decisión final:
 * Conservar · Reasignar · Descargo (baja de un bien que existía) · Eliminar con carta (código inválido).
 * Las decisiones se guardan en la hoja G_DECISIONES (solo agrega una pestaña; no cambia nada existente).
 * "Sin código": bienes contados en MALO que necesitan un código para poder darse de baja por descargo.
 */
TITLES.confirmar = ['Confirmar códigos', 'Cada código de SIGES por familia: qué se conserva, qué va a descargo y qué se elimina con carta'];
UI.conf = UI.conf || { tab: 'sob', fam: '', q: '', sel: {}, lim: 150, solo: 'todos' };
const CF_TABS = [['asig', 'Asignados', 'as'], ['sob', 'Sobrantes', 'de'], ['res', 'Reservados', 'de'], ['etiqueta', 'Etiqueta cambiada', 'el'], ['mal', 'Mal identificados', 'ca'], ['sin', 'Sin código · por descargar', 'ca']];
const CF_DEC = [['conservar', 'Conservar', 'co'], ['reasignar', 'Reasignar', 'as'], ['descargo', 'Descargo', 'de'], ['eliminar', 'Eliminar', 'el']];
const CF_PROP = { cons: 'conservar', asig: 'reasignar', etiqueta: 'eliminar', mal: 'descargo', res: 'descargo', sob: 'descargo' };
const cfDecs = () => D.dec || (D.dec = {});

function cfData() {
  if (cfData.R === R) return cfData.v;
  const mal = new Set(((R.etiquetas && R.etiquetas.det) || []).filter(x => x.G === 'Incorrecta').map(x => x.B));
  const items = R.inv.map(o => {
    const v = String(o.V || '');
    const k = mal.has(o.code) || /^Etiqueta MAL/i.test(v) ? 'etiqueta' : o.R === 'Conservado' ? 'cons' : o.R === 'Reasignado' ? 'asig' : /^FAMILIA/i.test(v) ? 'mal' : /^Código RESERVADO/i.test(v) ? 'res' : 'sob';
    const tab = k === 'cons' ? 'asig' : k;
    return { o, k, tab, prop: CF_PROP[k] };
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
  return { all: A, list: A.filter(it => (!s.fam || it.o.blk === s.fam) && f(it)), fam: f };
}
/** Redibuja sin mover la lista de familias de la izquierda ni la pantalla. */
function cfRender() {
  const f = $('.cffam'), st = f ? f.scrollTop : 0, y = scrollY;
  render();
  const g = $('.cffam'); if (g) g.scrollTop = st;
  scrollTo(0, y);
}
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
    const panel = `<div class="cfsum">
      <div class="cfbox"><span class="chip bad">Descargo</span> <b>${fmtN(sD.n)}</b><br><span class="hint">${money(sD.v)} · acta de descargo</span><br><button class="btn sm" type="button" data-act="cfCsv" data-d="descargo">⬇ Lista (CSV)</button></div>
      <div class="cfbox"><span class="chip bad" style="background:#fde2e2">Eliminar con carta</span> <b>${fmtN(sE.n)}</b><br><span class="hint">${money(sE.v)} · carta + anexo de códigos</span><br><button class="btn sm" type="button" data-act="cfCsv" data-d="eliminar">⬇ Anexo de la carta (CSV)</button></div>
      <div class="cfbox"><span class="chip ok">Conservar</span> <b>${fmtN(sC.n)}</b> · <span class="chip in">Reasignar</span> <b>${fmtN(sA.n)}</b></div>
      <div class="cfbox" style="border-style:dashed"><span class="chip new">Sin código · para descargo</span> <b>${fmtN(asignados)} / ${fmtN(sin.length)}</b><br><span class="hint">Bienes en MALO que necesitan un código para darse de baja.</span></div>
      </div>`;
    return `<style>
      .cfseg{display:inline-flex;border:1px solid var(--ln);border-radius:8px;overflow:hidden;white-space:nowrap}.cfseg button{border:0;border-left:1px solid var(--ln);background:transparent;color:var(--mut,#667);padding:5px 7px;font:600 11px inherit;cursor:pointer}.cfseg button:first-child{border-left:0}
      .cfseg button.on.co{background:#d9f2e4;color:#1b7a4a}.cfseg button.on.as{background:#dce9ff;color:#2457b5}.cfseg button.on.de{background:#ffe9cf;color:#a85a00}.cfseg button.on.el{background:#fde2e2;color:#b02a2a}
      body.dark .cfseg button.on.co{background:#1d4a35;color:#6fe0a8}body.dark .cfseg button.on.as{background:#1f3a66;color:#8bb8ff}body.dark .cfseg button.on.de{background:#5a3b12;color:#f5b25f}body.dark .cfseg button.on.el{background:#5a2020;color:#ff9b9b}
      .cfwrap{display:grid;grid-template-columns:220px minmax(0,1fr);gap:12px;align-items:start}.cfwrap>*{min-width:0}@media(max-width:1000px){.cfwrap{grid-template-columns:1fr}}.cfsum{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}.cfsum .cfbox{flex:1;min-width:210px;margin:0}
      .cffam{max-height:70vh;overflow:auto;padding:0}.cffam button{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--ln);background:transparent;color:inherit;padding:7px 10px;cursor:pointer;font:inherit}.cffam button.on{background:var(--soft,rgba(240,160,75,.15));border-left:3px solid #E08A2E}
      .cfbar{height:6px;background:var(--ln);border-radius:4px;overflow:hidden;margin-top:4px}.cfbar i{display:block;height:100%;background:#2E7D32}.cfbox{border:1px solid var(--ln);border-radius:10px;padding:10px;margin:8px 0}
      .cfcb{width:18px;height:18px;border:1.5px solid var(--mut,#889);border-radius:4px;background:transparent;padding:0;cursor:pointer;color:#fff;font-size:12px;line-height:14px}.cfcb.on{background:#E08A2E;border-color:#E08A2E}.cfok{border:0;background:transparent;cursor:pointer;font-size:15px}
    </style>
    <div class="card"><div class="row" style="align-items:center"><div style="flex:1"><span class="lbl">Avance de la confirmación</span><div class="cfbar" style="height:10px"><i style="width:${pct}%"></i></div></div><b>${fmtN(conf)} / ${fmtN(items.length)}</b></div></div>
    ${panel}${tabs}
    <div class="cfwrap"><div class="card cffam">${this.fams(V)}</div><div>${s.tab === 'sin' ? this.sinHtml() : this.listHtml(V)}</div></div>`;
  },
  fams(V) {
    const s = UI.conf, g = new Map();
    if (s.tab === 'sin') { cfData().sin.forEach(x => { const b = norm(x.c.C); const a = g.get(b) || { n: 0, c: 0, d: x.c.C }; a.n++; if ((cfDecs()[x.key] || {}).n) a.c++; g.set(b, a); }); return '<div style="padding:10px" class="hint">Bienes contados en MALO que no tienen código en SIGES. Asigne uno a cada uno (a la derecha) para poder darlos de baja.</div>'; }
    V.all.forEach(it => { const a = g.get(it.o.blk) || { n: 0, c: 0, d: it.o.desc }; a.n++; if (cfConf(it)) a.c++; g.set(it.o.blk, a); });
    const rows = [...g.entries()].sort((a, b) => a[0].localeCompare(b[0]));
    return `<button type="button" class="${s.fam === '' ? 'on' : ''}" data-act="cfFam" data-b=""><b>Todas las familias</b> <small>${fmtN(V.all.length)}</small></button>`
      + rows.map(([b, a]) => `<button type="button" class="${s.fam === b ? 'on' : ''}" data-act="cfFam" data-b="${b}"><span class="mono hint">${b}</span> ${esc(a.d)} <small style="float:right">${a.c}/${a.n}</small><div class="cfbar"><i style="width:${Math.round(a.c / a.n * 100)}%"></i></div></button>`).join('');
  },
  listHtml(V) {
    const s = UI.conf, L = V.list, sel = s.sel, nsel = Object.keys(sel).length;
    const tab = CF_TABS.find(t => t[0] === s.tab)[1];
    const hint = { asig: 'Códigos que el motor conserva o reasigna a un bien contado.', sob: 'Códigos de SIGES que ningún bien contado tomó: sobran en su familia.', res: 'Bienes recientes o con serie que no se registraron por su código o serie.', etiqueta: 'La etiqueta se encontró puesta en un bien de otra familia.', mal: 'Registrados con una familia equivocada (el bien es de otra).' }[s.tab];
    const rows = L.slice(0, s.lim).map(it => { const o = it.o, ok = cfConf(it);
      return `<tr><td><button type="button" class="cfcb${sel[o.code] ? ' on' : ''}" data-act="cfSel" data-k="${esc(o.code)}">${sel[o.code] ? '✓' : ''}</button></td><td class="code">${esc(o.code)}</td>
        <td>${esc(o.desc)}<br><span class="hint">${esc([o.marca, o.modelo, o.serie].filter(Boolean).join(' · ') || 's/marca · s/serie')}</span></td>
        <td class="n">${money(o.valor)}<br><span class="hint">${esc(String(o.fecha || '').slice(0, 4))}</span></td><td>${esc(o.asig || '—')}</td>
        <td class="hint" style="max-width:200px;font-size:11.5px">${it.k === 'cons' || it.k === 'asig' ? 'Ahora en: <b>' + esc(o.T || '—') + '</b>' : esc(String(o.V || '').replace(/^Bloque \d+: /, '').replace(/^FAMILIA EQUIVOCADA: /, '').slice(0, 90))}</td>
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
    return `<div class="card"><div class="row" style="align-items:flex-end"><div class="field" style="flex:1"><span class="lbl">Buscar</span><input type="search" data-in="cfQ" value="${esc(s.q)}" placeholder="Ubicación, bien…"></div><span class="hint">${fmtN(L.length)} bienes en MALO sin código en SIGES</span></div>
      <p class="hint" style="margin:8px 0 0">Escriba el código con que se registrará cada bien (formato 11674-XXXX-XXXX) para poder darlo de baja por <b>descargo</b>. Queda guardado en la hoja G_DECISIONES.</p></div>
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
  cfTab: b => { UI.conf.tab = b.dataset.t; UI.conf.fam = ''; UI.conf.sel = {}; UI.conf.lim = 150; UI.conf.q = ''; render(); },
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
  cfCsv: b => {
    const d = b.dataset.d, L = cfData().items.filter(it => cfEff(it) === d).sort((a, c) => a.o.code.localeCompare(c.o.code));
    if (!L.length) return toast('No hay códigos en esta lista.', true);
    const q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const head = ['Código', 'Bloque', 'Descripción', 'Marca', 'Modelo', 'Serie', 'Fecha adquisición', 'Valor', 'Calidad', 'Ubicación SIGES', 'Motivo', 'Confirmado'];
    const csv = '﻿' + [head, ...L.map(it => [it.o.code, it.o.blk, it.o.desc, it.o.marca, it.o.modelo, it.o.serie, it.o.fecha, it.o.valor, it.o.calidad, it.o.asig, String(it.o.V || ''), cfConf(it) ? 'Sí' : 'No'])].map(r => r.map(q).join(',')).join('\r\n');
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
