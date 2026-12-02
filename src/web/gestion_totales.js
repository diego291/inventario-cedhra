/* ===================== TOTALES POR FAMILIA (v9.13) =====================
 * Una fila por familia (bloque): lo que había en SIGES, lo contado, estado, qué código toma cada bien
 * y qué pasa con los códigos de SIGES (se quedan / descargo / eliminar con carta). Subtotal por rubro y total general.
 */
TITLES.totales = ['Totales por familia', 'SIGES anterior vs. conteo, por familia y por rubro'];
UI.tot = UI.tot || { q: '', sort: 'blk', dir: 1, rub: '', dif: false, grp: true };
const TT_COLS = [['blk', 'Bloque'], ['desc', 'Familia'], ['sig', 'SIGES'], ['cont', 'Contados'], ['dif', 'Dif.'], ['B', 'Bueno'], ['Rg', 'Regular'], ['M', 'Malo'], ['con', 'Conserva'], ['rec', 'Recicla'], ['nue', 'Nuevo'], ['quedan', 'Se quedan'], ['desc$', 'Descargo'], ['elim', 'Eliminar'], ['val', 'Valor descargo']];
function ttData() {
  if (ttData.R === R && ttData.D === D.dec) return ttData.v;
  const F = new Map(), g = (b, d) => { let x = F.get(b); if (!x) F.set(b, x = { blk: b, desc: d || '', sig: 0, cont: 0, B: 0, Rg: 0, M: 0, con: 0, rec: 0, nue: 0, quedan: 0, 'desc$': 0, elim: 0, val: 0, valSig: 0 }); if (d && !x.desc) x.desc = d; return x; };
  R.inv.forEach(o => g(o.blk, o.desc).sig++);
  cfData().items.forEach(it => { const x = g(it.o.blk, it.o.desc), e = cfEff(it); x.valSig += N0(it.o.valor); if (e === 'descargo') { x['desc$']++; x.val += N0(it.o.valor); } else if (e === 'eliminar') x.elim++; else x.quedan++; });
  R.cod.forEach(c => { const x = g(c.D, String(c.C || '').replace(/^🔒 ?/, '')); x.cont++; const f = norm(c.F); if (f === 'MALO') x.M++; else if (f === 'REGULAR') x.Rg++; else x.B++; if (c.R === 'Conservado') x.con++; else if (c.R === 'NUEVO') x.nue++; else x.rec++; });
  const rows = [...F.values()].map(x => (x.dif = x.cont - x.sig, x.rub = String(x.blk).slice(0, 2), x));
  ttData.R = R; ttData.D = D.dec; ttData.v = rows; return rows;
}
const TT_SUM = ['sig', 'cont', 'dif', 'B', 'Rg', 'M', 'con', 'rec', 'nue', 'quedan', 'desc$', 'elim', 'val'];
const ttTot = L => { const t = { blk: '', desc: '', n: L.length }; TT_SUM.forEach(k => t[k] = L.reduce((a, x) => a + x[k], 0)); return t; };
const ttCell = (k, x) => k === 'blk' ? `<td class="code">${esc(x.blk)}</td>` : k === 'desc' ? `<td style="white-space:nowrap;max-width:240px;overflow:hidden;text-overflow:ellipsis" title="${esc(x.desc)}">${esc(x.desc)}</td>`
  : k === 'val' ? `<td class="n">${x.val ? money(x.val) : '·'}</td>`
  : k === 'dif' ? `<td class="n" style="font-weight:700;color:${x.dif > 0 ? '#2E7D32' : x.dif < 0 ? '#C62828' : 'inherit'}">${x.dif > 0 ? '+' : ''}${fmtN(x.dif)}</td>`
  : `<td class="n">${x[k] ? fmtN(x[k]) : '<span class="hint">·</span>'}</td>`;
function ttVisible() {
  const s = UI.tot, q = norm(s.q);
  let L = ttData().filter(x => (!s.rub || x.rub === s.rub) && (!s.dif || x.dif !== 0) && (!q || norm(x.blk + ' ' + x.desc).includes(q)));
  const k = s.sort, dir = s.dir;
  return L.sort((a, b) => ((typeof a[k] === 'number' ? a[k] - b[k] : String(a[k]).localeCompare(String(b[k]))) || String(a.blk).localeCompare(String(b.blk))) * dir);
}
MODS.totales = {
  html() {
    if (!X.hasBase) return '<div class="card"><p>Primero importe los datos base en Configuración.</p></div>';
    const s = UI.tot, all = ttData(), L = ttVisible(), T = ttTot(L), TA = ttTot(all);
    const rubs = [...new Set(all.map(x => x.rub))].sort(), rn = r => ((BASE.rubros || []).find(x => x[0] === r) || [, ''])[1];
    const agr = s.grp && s.sort === 'blk';
    let body = '';
    if (agr) { const by = new Map(); L.forEach(x => { if (!by.has(x.rub)) by.set(x.rub, []); by.get(x.rub).push(x); });
      [...by.entries()].sort((a, b) => (a[0] > b[0] ? 1 : -1) * s.dir).forEach(([r, A]) => { const t = ttTot(A);
        body += `<tr class="ttr"><td class="code"><b>${esc(r)}</b></td><td><b>${esc(rn(r) || 'Rubro ' + r)}</b> <span class="hint">· ${A.length} familias</span></td>${TT_COLS.slice(2).map(([k]) => ttCell(k, t)).join('')}</tr>`
          + A.map(x => `<tr>${TT_COLS.map(([k]) => ttCell(k, x)).join('')}</tr>`).join(''); }); }
    else body = L.map(x => `<tr>${TT_COLS.map(([k]) => ttCell(k, x)).join('')}</tr>`).join('');
    const arrow = k => s.sort === k ? (s.dir > 0 ? ' ▲' : ' ▼') : '';
    const kp = (t, v, sub) => `<div class="card" style="flex:1;min-width:150px;padding:10px 12px"><span class="lbl">${t}</span><div style="font-size:22px;font-weight:700">${v}</div><span class="hint">${sub || ''}</span></div>`;
    return `<style>.ttr td{background:rgba(224,138,46,.12);font-size:12.5px}.tth th{cursor:pointer;white-space:nowrap}.tw td.n{white-space:nowrap}.ttf td{font-weight:700;border-top:2px solid var(--ln)}</style>
    <div class="row" style="gap:10px;flex-wrap:wrap">${kp('SIGES anterior', fmtN(TA.sig), fmtN(all.length) + ' familias')}${kp('Contados', fmtN(TA.cont), (TA.dif >= 0 ? '+' : '') + fmtN(TA.dif) + ' vs. SIGES')}${kp('Se quedan', fmtN(TA.quedan), 'códigos de SIGES que se conservan')}${kp('Descargo', fmtN(TA['desc$']), money(TA.val))}${kp('Eliminar con carta', fmtN(TA.elim), 'códigos')}${kp('Código nuevo', fmtN(TA.nue), 'bienes sin código previo')}</div>
    <div class="card"><div class="row" style="align-items:flex-end">
      <div class="field" style="flex:1;min-width:200px"><span class="lbl">Buscar familia</span><input type="search" data-in="ttQ" value="${esc(s.q)}" placeholder="Código o nombre (silla, pupitre, 1166…)"></div>
      <div class="field"><span class="lbl">Rubro</span><select data-ch="ttRub"><option value="">Todos</option>${rubs.map(r => `<option value="${r}"${s.rub === r ? ' selected' : ''}>${r} · ${esc(rn(r))}</option>`).join('')}</select></div>
      <label class="chk"><input type="checkbox" data-ch="ttDif"${s.dif ? ' checked' : ''}> Solo con diferencia</label>
      <label class="chk"><input type="checkbox" data-ch="ttGrp"${s.grp ? ' checked' : ''}> Agrupar por rubro</label>
      <button class="btn sm" type="button" data-act="ttCsv">⬇ CSV</button></div>
      <p class="hint" style="margin:8px 0 0">Dif. = contados − SIGES. <b>Se quedan</b> = códigos conservados o reasignados; <b>Descargo</b> y <b>Eliminar</b> siguen lo que confirmó en “Confirmar códigos” (o lo que propone el motor). Toque un encabezado para ordenar.</p></div>
    <div class="card" style="padding:0"><div class="tw"><table class="t"><thead class="tth"><tr>${TT_COLS.map(([k, n]) => `<th class="${k === 'blk' || k === 'desc' ? '' : 'n'}" data-act="ttSort" data-k="${k}">${n}${arrow(k)}</th>`).join('')}</tr></thead><tbody>${body || '<tr><td colspan="15" class="hint" style="padding:14px">Nada para mostrar.</td></tr>'}</tbody>
      <tfoot><tr class="ttf"><td></td><td>Total (${fmtN(L.length)} familias)</td>${TT_COLS.slice(2).map(([k]) => ttCell(k, T)).join('')}</tr></tfoot></table></div></div>`;
  }
};
Object.assign(ACT, {
  ttSort: b => { const k = b.dataset.k; if (UI.tot.sort === k) UI.tot.dir *= -1; else { UI.tot.sort = k; UI.tot.dir = k === 'blk' || k === 'desc' ? 1 : -1; } render(); },
  ttCsv: () => {
    const L = ttVisible(), q = v => '"' + String(v ?? '').replace(/"/g, '""') + '"', T = ttTot(L);
    const csv = '﻿' + [TT_COLS.map(c => c[1]), ...L.map(x => TT_COLS.map(([k]) => x[k])), ['', 'TOTAL', ...TT_COLS.slice(2).map(([k]) => T[k])]].map(r => r.map(q).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' })); a.download = 'Totales_por_familia_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
});
INP.ttQ = debounce(el => { UI.tot.q = el.value; const p = el.selectionStart; render(); const n = $('[data-in="ttQ"]'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }, 250);
INP.ttRub = el => { UI.tot.rub = el.value; render(); };
INP.ttDif = el => { UI.tot.dif = el.checked; render(); };
INP.ttGrp = el => { UI.tot.grp = el.checked; render(); };
