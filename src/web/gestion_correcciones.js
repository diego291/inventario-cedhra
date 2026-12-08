/* ---------- Conteo › Correcciones: agregar bienes que faltaron y fijar sus códigos con un rango de correlativos ---------- */
const CORR = { busy: false, ult: null };
const corrL = () => ((R.cod || []).find(c => c.L) || {}).L || ((BASE.inv || [])[0] ? BASE.inv[0].code.slice(0, 5) : '11674');
const corrNom = b => { const x = catBase(b); return x.inst || x.manual || x.descInv || ''; };
/** Códigos de la familia que ya existen en el inventario anterior, en los agregados o fijados a otro bien. */
function corrUsados(blk) {
  const p = corrL() + '-' + blk + '-', m = new Map();
  (BASE.inv || []).forEach(o => { const c = String(o.code).toUpperCase(); if (c.startsWith(p)) m.set(c, 'el inventario anterior'); });
  (BASE.extra || []).forEach(o => { const c = String(o.code).toUpperCase(); if (c.startsWith(p)) m.set(c, 'los códigos agregados'); });
  Object.keys(D.fij || {}).forEach(k => { const mm = /^REG:([^:]+):\d+$/.exec(k); if (mm && !/^x\d+$/.test(mm[1]) && !X.reg[mm[1]]) return;   // fijado de un registro ya eliminado: no cuenta
    const v = D.fij[k], c = String((v && v.c) || v || '').toUpperCase(); if (c.startsWith(p)) m.set(c, 'un bien ya fijado'); });
  return m;
}
/** Último correlativo de la familia que se ve en el conteo o en el inventario (incluye los calculados). */
function corrMax(blk) {
  const p = corrL() + '-' + blk + '-'; let mx = 0;
  const ver = c => { c = String(c || '').toUpperCase(); if (c.startsWith(p)) mx = Math.max(mx, parseInt(c.slice(p.length), 10) || 0); };
  corrUsados(blk).forEach((_, c) => ver(c)); (R.cod || []).forEach(c => ver(c.B));
  return mx;
}
/** Familias del catálogo que coinciden con lo escrito (código o cualquier palabra del nombre). */
function corrFams(q) {
  const t = norm(q).split(' ').filter(Boolean); if (!t.length) return [];
  return (BASE.cat || []).filter(x => { if (!x.c || x.usar === 'No') return false; const k = norm(x.c + ' ' + corrNom(x.c)); return t.every(w => k.includes(w)); });
}
const corrBlk = v => { v = String(v || '').trim(); const m = v.match(/^\d{4}/); if (m) return m[0]; const r = corrFams(v); return r.length === 1 ? r[0].c : ''; };
function corrFamUi(q) {
  const el = $('#corrFam'); if (!el) return; q = String(q || '').trim(); const m = (!q || /^\d{4}/.test(q)) ? [] : corrFams(q);
  el.innerHTML = m.slice(0, 8).map(x => `<button type="button" class="btn" data-act="corrFam" data-c="${esc(x.c)}">${esc(x.c)} · ${esc(corrNom(x.c))}</button>`).join('') + (m.length > 8 ? `<span class="hint">+${m.length - 8} más: siga escribiendo</span>` : '');
}
function corrLee() {
  const g = k => { const e = $('#modal [data-corr="' + k + '"]'); return e ? e.value : ''; };
  return { u: g('u'), f: g('f'), q: g('q'), d: g('d').replace(/\D/g, ''), h: g('h').replace(/\D/g, ''), cal: g('c') || 'b', nota: g('n') };
}
const corrP = x => parseInt(String(x || '').replace(/\D/g, ''), 10) || 0, corrPad = n => String(n).padStart(4, '0');
/** Mantiene Del / Cantidad / Al coherentes: Al = Del + Cantidad − 1 (si es 1, queda igual al inicial); si escribe Al, recalcula la cantidad. Al elegir la familia rellena Del con el siguiente libre. */
function corrSync(k, auto) {
  const g = x => $('#modal [data-corr="' + x + '"]'), F = g('f'), Dd = g('d'), H = g('h'), Q = g('q'); if (!F || !Dd || !H || !Q) return;
  if (k === 'f') {
    const blk = corrBlk(F.value), ok = blk && (BASE.cat || []).some(x => x.c === blk);
    if (blk !== CORR.sb) { CORR.sb = blk; if (ok && (!corrP(Dd.value) || CORR.dAuto)) { Dd.value = corrPad(corrMax(blk) + 1); CORR.dAuto = true; k = 'd'; } else if (!ok && CORR.dAuto) { Dd.value = ''; H.value = ''; } }
  } else if (k === 'd' && !auto) CORR.dAuto = false;
  const d = corrP(Dd.value), q = corrP(Q.value) || 1;
  if (k === 'h') { const h = corrP(H.value); if (h && d && h >= d) Q.value = h - d + 1; else if (!H.value) Q.value = 1; }
  else if (k === 'd' || k === 'q' || k === 'f') H.value = d ? corrPad(d + q - 1) : '';
}
function corrCalc() {
  const v = corrLee(), st = $('#corrSt'), btn = $('#corrBtn'); if (!st || !btn) return null;
  corrFamUi(v.f);
  const blk = corrBlk(v.f), mal = t => { st.innerHTML = `<span style="color:var(--bad)">${t}</span>`; btn.disabled = true; return null; };
  const info = blk ? `Último correlativo de <b>${blk}</b>${corrNom(blk) ? ' (' + esc(corrNom(blk)) + ')' : ''}: <b class="mono">${String(corrMax(blk)).padStart(4, '0')}</b> · siguiente libre: <b class="mono">${String(corrMax(blk) + 1).padStart(4, '0')}</b>` : '';
  $('#corrInfo').innerHTML = info;
  if (!v.u) return mal('Elija la ubicación.');
  if (!blk || !(BASE.cat || []).some(x => x.c === blk)) { const fm = v.f.trim() && !/^\d/.test(v.f.trim()) ? corrFams(v.f) : null; return mal(!v.f.trim() ? 'Escriba la familia: el código (1165) o parte del nombre (silla).' : fm && fm.length > 1 ? 'Hay varias familias parecidas: toque una de la lista.' : fm ? 'No encontré esa familia. Pruebe con otra palabra del nombre.' : 'Esa familia no está en el catálogo.'); }
  if (!v.d) return mal('Escriba el correlativo inicial (o use “Usar el último disponible”).');
  const d = parseInt(v.d, 10), h = v.h ? parseInt(v.h, 10) : d, n = h - d + 1;
  if (d < 1 || h > 9999) return mal('Los correlativos van de 0001 a 9999.');
  if (n < 1) return mal('El correlativo final no puede ser menor que el inicial.');
  if (n > 500) return mal('Máximo 500 bienes por corrección.');
  const us = corrUsados(blk), codes = []; let choque = null;
  for (let i = d; i <= h; i++) { const c = corrL() + '-' + blk + '-' + String(i).padStart(4, '0'); codes.push(c); if (!choque && us.has(c)) choque = [c, us.get(c)]; }
  if (choque) return mal(`El código <span class="mono">${esc(choque[0])}</span> ya está en ${esc(choque[1])}. Elija otro rango.`);
  st.innerHTML = `<span style="color:var(--ok)">✓ Se agregarán <b>${fmtN(n)}</b> bien(es) a <b>${esc(v.u)}</b> con los códigos <span class="mono">${esc(codes[0])}</span> → <span class="mono">${esc(codes[n - 1])}</span>.</span>`;
  btn.disabled = false; btn.textContent = `Agregar ${fmtN(n)} y fijar códigos`;
  return { v, blk, n, codes };
}
function corrHtml() {
  const locs = (X.act || D.locs || []).map(l => l.n).sort((a, b) => a.localeCompare(b, 'es', { numeric: true })), u = UI.conteo.u || '';
  return `<h2>🛠 Correcciones del conteo</h2>
    <p class="hint">Agregue bienes que faltaron en una ubicación y elija usted los códigos (de qué correlativo a cuál). No cambia el registro original: crea uno nuevo y deja los códigos <b>fijados</b>. Después aparecen como NUEVO en Cargo masivo SIGES para cargarlos.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <label class="field" style="grid-column:1/-1"><span>Ubicación</span><select data-corr="u"><option value="">Elegir…</option>${locs.map(n => `<option${n === u ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      <label class="field" style="grid-column:1/-1"><span>Familia (escriba el nombre o el código)</span><input data-corr="f" placeholder="Ej.: silla, pizarra, 1165" autocomplete="off"></label>
      <div id="corrFam" style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center"></div>
      <label class="field"><span>Del correlativo</span><input data-corr="d" inputmode="numeric" maxlength="4" placeholder="0408" autocomplete="off"></label>
      <label class="field"><span>Cantidad de bienes</span><input data-corr="q" inputmode="numeric" maxlength="3" value="1" autocomplete="off"></label>
      <label class="field"><span>Al correlativo (se calcula solo)</span><input data-corr="h" inputmode="numeric" maxlength="4" placeholder="igual al inicial" autocomplete="off"></label>
      <label class="field"><span>Estado de los bienes</span><select data-corr="c"><option value="b">Bueno</option><option value="r">Regular</option></select></label>
      <label class="field" style="grid-column:1/-1"><span>Nota (opcional)</span><input data-corr="n" maxlength="200" placeholder="Ej.: faltaron por contar"></label>
    </div>
    <div class="hint" id="corrInfo" style="margin-top:8px"></div>
    <div id="corrSt" style="margin:8px 0;min-height:22px"></div>
    <div class="acts"><button class="btn" data-close type="button">Cancelar</button><button class="btn" type="button" data-act="corrSug" title="Rellena Del correlativo con el último disponible (el siguiente libre) de la familia">Usar el último disponible</button><button class="btn pri" id="corrBtn" type="button" data-act="corrOk" disabled>Agregar y fijar códigos</button></div>`;
}
Object.assign(ACT, {
  corrModal: () => {
    CORR.sb = ''; CORR.dAuto = false; modal(corrHtml());
    $$('#modal [data-corr]').forEach(el => { const f = () => { corrSync(el.dataset.corr); corrCalc(); }; el.addEventListener('input', f); el.addEventListener('change', f); });
    corrCalc();
  },
  corrFam: b => { const F = $('#modal [data-corr="f"]'); if (!F) return; F.value = b.dataset.c + ' · ' + corrNom(b.dataset.c); corrSync('f'); corrCalc(); },
  corrSug: () => {
    const v = corrLee(), blk = corrBlk(v.f); if (!blk) { toast('Primero elija la familia.', true); return; }
    const d = $('#modal [data-corr="d"]'); d.value = String(corrMax(blk) + 1).padStart(4, '0'); CORR.dAuto = true; corrSync('d', true); d.focus(); corrCalc();
  },
  corrOk: async () => {
    const r = corrCalc(); if (!r || CORR.busy) return;
    CORR.busy = true; const b = $('#corrBtn'); if (b) { b.disabled = true; b.textContent = 'Guardando…'; }
    try {
      const o = await api('api_g_corregir', { ubic: r.v.u, blk: r.blk, bien: corrNom(r.blk), n: r.n, cal: r.v.cal, codes: r.codes, nota: r.v.nota });
      D.fij = o.fij; await fastRefresh().catch(() => {}); recompute(); render();
      try { if (UI.rot) rotCargar(true); } catch (e) { /* el estado de Rotular se refresca solo */ }
      CORR.ult = { u: r.v.u, blk: r.blk, nom: corrNom(r.blk), codes: r.codes };
      modal(`<h2>✓ Corrección guardada</h2><p>Se agregaron <b>${fmtN(r.n)}</b> bien(es) a <b>${esc(r.v.u)}</b> con los códigos <span class="mono">${esc(r.codes[0])}</span> → <span class="mono">${esc(r.codes[r.n - 1])}</span>, ya fijados.</p>
        <p class="hint">Créelos en SIGES con esos códigos. Aparecen como NUEVO en <b>Cargo masivo SIGES</b>; ahí (o con el botón de importar códigos ya cargados) los marca como cargados.</p>
        <p class="hint">${o.rot === 'ok' ? '✓ Ya aparecen en <b>Captura › Rotular</b> de esa aula; no hay que republicar nada.' : String(o.rot || '').indexOf('cerrada') === 0 ? '⚠ El aula está ' + (o.rot === 'cerrada:completada' ? 'cerrada' : 'en revisión') + ': los códigos ya están en su plan, pero hay que reabrirla en Rotular para escribirlos.' : o.rot === 'sin plan' ? 'Esa aula aún no está publicada en Rotular: saldrán al publicarla.' : 'Se guardó, pero no se pudo agregar a Rotular al instante: aparecerá cuando se republique el aula.'}</p>
        <div class="acts"><button class="btn" type="button" data-act="corrCopiar">Copiar códigos</button><button class="btn" type="button" data-act="corrCsv">Descargar CSV</button><button class="btn pri" data-close type="button">Listo</button></div>`);
    } catch (e) { toast(errMsg(e), true); const b2 = $('#corrBtn'); if (b2) { b2.disabled = false; corrCalc(); } }
    finally { CORR.busy = false; }
  },
  corrCopiar: async () => { try { await navigator.clipboard.writeText(CORR.ult.codes.join('\n')); toast('Códigos copiados'); } catch (e) { toast('No se pudo copiar. Use Descargar CSV.', true); } },
  corrCsv: () => {
    const q = s => '"' + String(s).replace(/"/g, '""') + '"', u = CORR.ult;
    const rows = [['Código', 'Descripción', 'Ubicación']].concat(u.codes.map(c => [c, u.nom, u.u]));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(q).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' })); a.download = 'correccion_' + u.blk + '_' + u.codes[0].slice(-4) + '-' + u.codes[u.codes.length - 1].slice(-4) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  },
});
