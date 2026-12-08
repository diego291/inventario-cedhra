/* ===================== ROTULADO (v9.37) =====================
 * Escribir los códigos definitivos en físico, por aula. Aquí se arma el plan (grupos de bienes iguales con los
 * códigos YA fijados / cargados en SIGES), se publica a las personas que rotulan (pestaña "Rotular" de Captura)
 * y se sigue el avance: quién lleva qué grupo, qué falta y los avisos. También imprime la guía en papel.
 */
TITLES.rotulado = ['Rotulado en físico', 'Plan por aula, avance de quienes escriben los códigos y guía impresa'];
UI.rot = UI.rot || { est: null, loading: false, q: '', f: '', err: '' };
UI.rot.og = UI.rot.og || LS.get('rotOgG', {});
UI.rot.qo = UI.rot.qo === undefined ? LS.get('rotQuienO', false) : UI.rot.qo;
/* Astas: la app todavía las numera 1501-0008..0010 pero en SIGES quedaron como 1599-0044..0046. Se rotulan con el código de SIGES. */
const ROT_MAPA = { '11674-1501-0008': '11674-1599-0044', '11674-1501-0009': '11674-1599-0045', '11674-1501-0010': '11674-1599-0046' };
const rotClean = s => String(s || '').replace(/^(🔒|↺)\s*/, '').replace(/\s*·\s*tenía etiqueta.*$/, '').trim();
const rotId = c => String(c.row && c.row.id != null && c.row.id !== '' ? c.row.id : 'x' + (c.row && c.row.ROW));
/** Cómo reconocer ese bien en el aula: marca/modelo/serie del registro (la serie suelta solo si el registro es de 1 bien). */
const rotIdent = c => {
  const r = c.row; if (!r) return '';
  const e = String(r.E || '').trim(), p = String(r.P || '').trim(), ps = [];
  if (r.L === 1 && e && !Motor.util.isCode(e) && !norm(p).includes(norm(e))) ps.push('S/N ' + e);
  if (p) ps.push(p);
  return ps.join(' · ').slice(0, 90);
};
/** Arma el plan de una ubicación. Devuelve {groups, listos, pend:[{c, por}]}. */
function rotPlanDe(u, cg) {
  const fj = D.fij || {}, dec = D.dec || {}, G = new Map(), pend = [], nRow = new Map(), iRow = new Map();
  u.L.forEach(c => { nRow.set(c.row, (nRow.get(c.row) || 0) + 1); iRow.set(c, nRow.get(c.row)); });   // «2 de 3» dentro del mismo registro
  u.L.forEach(c => {
    const dd = dec[c.__key] || {}, sob = c.R === 'NUEVO' && dd.d === 'codigo' && dd.n ? dd.n : '';
    let code = sob || ROT_MAPA[c.B] || c.B, por = '';
    if (!c.B) por = 'sin código';
    else if (c.__bad === 'dup') por = 'código repetido';
    else if (c.__bad === 'conf') por = 'código en descargo/eliminar';
    else if (c.alias && dd.d === 'codigo' && !['EXITOSO', 'SIN CAMBIO'].includes(((cgD().bien['i:sc:' + c.B] || {}).sc || {}).st)) por = 'falta actualizar el código en SIGES (Corrección SIGES)';
    else if (!sob && !ROT_MAPA[c.B] && !c.alias) {
      if (c.R === 'NUEVO') {
        const corr = /^Corrección de conteo/.test(String((X.reg[rotId(c)] || {}).obs || ''));   // código elegido por usted en Conteo › Correcciones: se rotula ya, sin esperar a marcarlo como cargado en SIGES
        const k = cg.get(c); if (!corr && !(k && k.code === c.B)) por = 'aún no cargado en SIGES'; else if (!(fj[c.__key] && fj[c.__key].c === c.B)) por = 'sin fijar';
      }
      else if (c.R !== 'Conservado' && !(fj[c.__key] && fj[c.__key].c === c.B)) por = 'sin fijar';
    }
    if (por) { pend.push({ c, por }); return; }
    const ap = String((c.row && c.row.AP) || '').trim(), unico = c.row && c.row.L === 1;
    const a = c.R === 'Conservado' ? 'verificar' : (unico && ap && ap !== code) ? 'cambiar' : (unico && ap === code) ? 'verificar' : 'escribir';
    const malo = norm(c.F) === 'MALO', q = au99(c) ? auQue(c) : '';
    const k = [c.D, rotClean(c.C), malo ? 'M' : '', a, au99(c) ? c.row.j : ''].join('|');
    let g = G.get(k);
    if (!g) { const reg = X.reg[rotId(c)] || {}, f = (reg.fotos || [])[0]; G.set(k, g = { k: '', b: String(c.D), d: rotClean(c.C).slice(0, 90), q: q.slice(0, 20), a, m: malo ? 1 : 0, f: f ? f.id : '', c: [], p: {} }); if (q) g.d = (rotClean(c.C) + ' · ' + q).slice(0, 90); }
    g.c.push(code);
    if (a === 'cambiar' && ap) g.p[code] = ap.slice(0, 40);
    const idt = rotIdent(c); if (idt) (g.s = g.s || {})[code] = idt;
    if (nRow.get(c.row) > 1) (g.n = g.n || {})[code] = iRow.get(c) + ' de ' + nRow.get(c.row);
    if (au99(c)) { if (!g.x) { const t = auObs(c); if (t) g.x = t.slice(0, 400); } }   // familias 99: la observación ES la descripción del bien; se envía completa
    else { const ob = String((c.row && c.row.Q) || '').replace(/\s+/g, ' ').trim(); if (ob) (g.o = g.o || {})[code] = ob.slice(0, 120); }
    if (!g.f) { const f = ((X.reg[rotId(c)] || {}).fotos || [])[0]; if (f) g.f = f.id; }
  });
  const groups = [...G.values()].sort((x, y) => (+!!y.m - +!!x.m) || String(x.b).localeCompare(String(y.b)) || String(x.d).localeCompare(String(y.d)));
  groups.forEach((g, i) => { g.k = 'g' + (i + 1); g.c.sort(); if (!Object.keys(g.p).length) delete g.p; });
  // la hoja admite ~48 000 caracteres por ubicación: si el detalle no cabe, se quita primero la observación y luego la serie
  if (JSON.stringify(groups).length > 46000) groups.forEach(g => { delete g.o; });
  if (JSON.stringify(groups).length > 46000) groups.forEach(g => { delete g.s; });
  if (JSON.stringify(groups).length > 46000) groups.forEach(g => { delete g.n; });
  return { groups, listos: groups.reduce((a, g) => a + g.c.length, 0), pend };
}
/** Bienes NUEVOS cuyo código en SIGES es otro (ROT_MAPA) y todavía sin decisión 'alias'. */
const rotAstas = () => R.cod.filter(c => c.R === 'NUEVO' && ROT_MAPA[c.B] && !c.alias);
function rotData() {
  if (rotData.R === R && rotData.D === D.dec && rotData.F === D.fij && rotData.C === D.cargo) return rotData.v;
  const cg = new Map();
  cgLotes().forEach(L => L.items.forEach(it => { const bd = (D.cargo && D.cargo.bien && D.cargo.bien[it.key]) || {}; cg.set(it.c, bd.carg || null); }));
  const v = auData().map(u => ({ u, plan: rotPlanDe(u, cg) }));
  rotData.R = R; rotData.D = D.dec; rotData.F = D.fij; rotData.C = D.cargo; rotData.v = v; return v;
}
async function rotCargar(force) {
  const s = UI.rot; if (s.loading || (s.est && !force)) return;
  s.loading = true; s.err = '';
  try { s.est = await api('api_rot_estado', true); s.quien = s.est.quien || null; } catch (e) { s.err = errMsg(e); s.quien = null; }   // una sola consulta trae el estado y «quién rotula qué»
  s.loading = false; if (MOD === 'rotulado') render();
}
const rotEst = nom => ((UI.rot.est && UI.rot.est.ubics) || []).find(x => norm(x.u) === norm(nom));
/** El plan publicado tiene el mismo contenido que el plan actual? (compara solo la cantidad: el detalle viaja al publicar) */
const rotHashC = new WeakMap();
const rotHash = o => { if (rotHashC.has(o)) return rotHashC.get(o); const s = JSON.stringify(o); let h = 5381; for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; const r = h.toString(36); rotHashC.set(o, r); return r; };
const rotSigs = () => LS.get('rotSig', {});
/** Al día = misma cantidad y, desde este equipo, el mismo detalle (serie, observación, fotos) que se publicó la última vez. */
const rotAlDia = (e, plan, nom) => e && e.n === plan.listos && (!nom || rotSigs()[nom] === rotHash(plan.groups));
MODS.rotulado = {
  extra() { return ''; },
  html() {
    if (!X.hasBase) return '<div class="card"><p>Primero importe los datos base en Configuración.</p></div>';
    const s = UI.rot, q = norm(s.q), all = rotData();
    const L = all.filter(x => (!q || norm(x.u.u).includes(q)) && (!s.f || (s.f === 'pub' ? rotEst(x.u.u) : s.f === 'sin' ? !rotEst(x.u.u) && x.plan.listos : s.f === 'pend' ? x.plan.pend.length : s.f === 'avisos' ? (rotEst(x.u.u) || {}).notas : 1)));
    const T = f => all.reduce((a, x) => a + f(x), 0), est = (s.est && s.est.ubics) || [];
    const hech = est.reduce((a, e) => a + e.hechos, 0), totP = est.reduce((a, e) => a + e.n, 0);
    const kp = (t, v, sub) => `<div class="card" style="flex:1;min-width:150px;padding:10px 12px"><span class="lbl">${t}</span><div style="font-size:22px;font-weight:700">${v}</div><span class="hint">${sub || ''}</span></div>`;
    const fb = (k, t) => `<button class="btn sm${s.f === k ? ' pri' : ''}" type="button" data-act="rtF" data-k="${k}">${t}</button>`;
    const gOf = n => { const l = X.loc[norm(n)] || {}, z = String(l.z || '').trim(); if (z) return { o: 0, i: 0, n: z }; const k = CGRP_TIPO.findIndex(r => r[0].test(l.t || '')); return k < 0 ? { o: 2, i: 0, n: 'Otras' } : { o: 1, i: k, n: CGRP_TIPO[k][1] }; };
    const Lg = L.map(x => ({ x, g: gOf(x.u.u) })).sort((a, b) => a.g.o - b.g.o || (a.g.o === 0 ? a.g.n.localeCompare(b.g.n, 'es', { numeric: true }) : a.g.i - b.g.i) || a.x.u.u.localeCompare(b.x.u.u, 'es', { numeric: true }));
    let lastG = '';
    const abre = n => !!(q || s.f) || !!s.og[n];   // con búsqueda o filtro se muestran todas
    const rows = Lg.map(({ x, g }) => {
      const gh = g.n !== lastG ? (lastG = g.n, `<tr><td colspan="9" style="background:#16233A;font-weight:700;padding:8px 10px;cursor:pointer" data-act="rtG" data-g="${esc(g.n)}">${abre(g.n) ? '▾' : '▸'} ${esc(g.n)} <span class="hint" style="font-weight:400">· ${fmtN(Lg.filter(y => y.g.n === g.n).length)} ubicaciones${Lg.filter(y => y.g.n === g.n && (rotEst(y.x.u.u) || {}).rev && rotEst(y.x.u.u).rev.e === 'revision').length ? ' · <b style="color:#E0A100">por revisar</b>' : ''}</span></td></tr>`) : '';
      if (!abre(g.n)) return gh;
      return gh + (() => {
      const e = rotEst(x.u.u), p = x.plan, pc = e && e.n ? Math.round(e.hechos * 100 / e.n) : 0;
      const en = e ? (e.activos || []).map(a => esc(a.p) + ' (' + a.n + ')').join(', ') : '';
      const nn = e ? (typeof e.notas === 'number' ? e.notas : e.notas.length) : 0;
      return `<tr><td><b>${esc(x.u.u)}</b></td><td class="n">${fmtN(x.u.n)}</td><td class="n"><b>${fmtN(p.listos)}</b></td><td class="n">${p.pend.length ? `<a href="#" data-act="rtPend" data-u="${esc(x.u.u)}" style="color:var(--bad,#C62828)">${p.pend.length}</a>` : '·'}</td>
        <td>${e ? (rotAlDia(e, p, x.u.u) ? `<span class="chip ok">Publicado</span>` : `<span class="chip wa" title="El plan cambió o falta publicar el detalle nuevo (publicado ${fmtN(e.n)}, ahora ${fmtN(p.listos)}). Toque Actualizar.">Desactualizado</span>`) : '<span class="hint">sin publicar</span>'}</td>
        <td style="min-width:140px">${e ? `<div style="height:8px;background:#E6E9EE;border-radius:9px;overflow:hidden"><div style="height:100%;width:${pc}%;background:#2E7D32"></div></div><span class="hint">${fmtN(e.hechos)} de ${fmtN(e.n)}</span>` : ''}</td>
        <td class="hint">${e && e.rev ? (e.rev.e === 'completada' ? '<span class="chip ok">✓ Cerrada</span> ' : e.rev.e === 'revision' ? '<span class="chip wa">⏳ En revisión</span> ' : '<span class="chip bad">↩ Devuelta</span> ') : ''}${e && e.rev && e.rev.n && e.rev.e !== 'libre' ? `<div style="margin-top:3px;${/^⚠/.test(e.rev.n) ? 'color:#E0A100;font-weight:600' : ''}">📝 ${esc(e.rev.n)}</div>` : ''}${en || ''}</td><td>${e && e.nf ? `<a href="#" data-act="rtFotos" data-u="${esc(x.u.u)}" title="Evidencia">📷 ${e.nf}</a> ` : ''}${nn ? `<a href="#" data-act="rtNotas" data-u="${esc(x.u.u)}">⚠ ${nn}</a> ` : ''}${e && e.an ? `<span title="${esc(e.an)}">📝</span>` : ''}</td>
        <td style="white-space:nowrap"><button class="btn sm" type="button" data-act="rtPub" data-u="${esc(x.u.u)}"${p.listos ? '' : ' disabled'}>${e ? '↻ Actualizar' : '📤 Publicar'}</button> <button class="btn sm" type="button" data-act="rtPdf" data-u="${esc(x.u.u)}"${p.listos ? '' : ' disabled'} title="Guía impresa">🖨</button>${e ? (e.rev && e.rev.e === 'completada' ? ` <button class="btn sm" type="button" data-act="rtAbrir" data-u="${esc(x.u.u)}" title="Reabrir para corregir">↩ Reabrir</button>` : ` <button class="btn sm${e.hechos >= e.n && e.n ? ' pri' : ''}" type="button" data-act="rtCerrar" data-u="${esc(x.u.u)}" title="Cerrar el aula: ya no se modifica desde Captura">🔒 Cerrar</button>`) + ` <button class="btn sm" type="button" data-act="rtNota" data-u="${esc(x.u.u)}" title="Nota para quienes rotulan esta aula">📝</button>` : ''}${e ? ` <button class="btn sm ghost" type="button" data-act="rtDel" data-u="${esc(x.u.u)}" title="Quitar el plan y su avance">✕</button>` : ''}</td></tr>`;
    })();
    }).join('');
    if (!s.est && !s.loading) setTimeout(() => rotCargar(), 0);
    const ast = rotAstas();
    // avance por ubicaciones: cada aula/oficina cuenta una vez, según en qué punto va
    const base = all.filter(x => x.plan.listos || rotEst(x.u.u)).length, cl = e => e.rev && e.rev.e === 'completada', rv = e => e.rev && e.rev.e === 'revision';
    const nCer = est.filter(cl).length, nRev = est.filter(e => !cl(e) && rv(e)).length, nCom = est.filter(e => !cl(e) && !rv(e) && e.n && e.hechos >= e.n).length, nCur = est.filter(e => !cl(e) && !rv(e) && e.hechos > 0 && e.hechos < e.n).length;
    const nPub = est.length, nSin = Math.max(0, base - nCer - nRev - nCom - nCur), pu = v => base ? (v * 100 / base) : 0;
    const seg = (v, c, t) => v ? `<div title="${t}: ${v}" style="width:${pu(v)}%;background:${c}"></div>` : '';
    const barU = `<div class="card" style="padding:10px 14px"><div class="row" style="align-items:baseline;gap:10px;flex-wrap:wrap"><b>Avance por ubicaciones</b><span style="font-size:20px;font-weight:700">${fmtN(nCer)} de ${fmtN(base)} cerradas</span><span class="hint">${base ? Math.round(nCer * 100 / base) : 0} %</span><span class="hint" style="margin-left:auto">${fmtN(nPub)} publicadas · ${fmtN(Math.max(0, base - nPub))} sin publicar</span></div>
      <div style="display:flex;height:16px;background:#E6E9EE;border-radius:9px;overflow:hidden;margin:8px 0 6px">${seg(nCer, '#2E7D32', 'Cerradas')}${seg(nRev, '#E0A100', 'En revisión')}${seg(nCom, '#7CB342', 'Completas sin cerrar')}${seg(nCur, '#4A90D9', 'En curso')}</div>
      <div class="hint" style="display:flex;gap:14px;flex-wrap:wrap"><span><i style="display:inline-block;width:10px;height:10px;background:#2E7D32;border-radius:3px"></i> Cerradas ${fmtN(nCer)}</span><span><i style="display:inline-block;width:10px;height:10px;background:#E0A100;border-radius:3px"></i> En revisión ${fmtN(nRev)}</span><span><i style="display:inline-block;width:10px;height:10px;background:#7CB342;border-radius:3px"></i> Completas sin cerrar ${fmtN(nCom)}</span><span><i style="display:inline-block;width:10px;height:10px;background:#4A90D9;border-radius:3px"></i> En curso ${fmtN(nCur)}</span><span><i style="display:inline-block;width:10px;height:10px;background:#E6E9EE;border:1px solid #999;border-radius:3px"></i> Sin iniciar ${fmtN(nSin)}</span></div></div>`;
    const qn = s.quien, hace = t => { const m = Math.max(0, Math.round((((s.est && s.est.now) || (qn && qn.now) || Date.now()) - t) / 60000)); return m < 1 ? 'ahora' : m < 60 ? 'hace ' + m + ' min' : m < 1440 ? 'hace ' + Math.floor(m / 60) + ' h' : 'hace ' + Math.floor(m / 1440) + ' d'; };
    const pendRows = est.flatMap(e => [...(e.rev && e.rev.e === 'revision' ? [`<tr><td><b>${esc(e.u)}</b></td><td>✅ Pide revisión</td><td>${esc(e.rev.p)}${e.rev.n ? ' · <span class="hint">' + esc(e.rev.n) + '</span>' : ''}</td><td class="hint">${hace(e.rev.t)}</td><td style="white-space:nowrap"><button class="btn sm pri" type="button" data-act="rtRvOk" data-u="${esc(e.u)}">✓ Dar por completada</button> <button class="btn sm" type="button" data-act="rtRvDev" data-u="${esc(e.u)}">↩ Devolver</button></td></tr>`] : []),
      ...(e.ayu || []).map(a => `<tr><td><b>${esc(e.u)}</b></td><td>🆘 Pide ayuda</td><td>${esc(a.p)}${a.n ? ' · <span class="hint">' + esc(a.n) + '</span>' : ''}</td><td class="hint">${hace(a.t)}</td><td><button class="btn sm" type="button" data-act="rtAyOk" data-u="${esc(e.u)}" data-id="${esc(a.id)}">Atendida</button></td></tr>`)]);
    const av = s.est && s.est.aviso;
    const pendCard = `<div class="card"><div class="row" style="align-items:center;gap:8px;flex-wrap:wrap"><b>🔔 Pendientes de atender</b><span class="hint">${pendRows.length ? fmtN(pendRows.length) + ' por atender' : 'nada pendiente'}</span>
      ${av ? `<span style="margin-left:auto" class="hint">Aviso por correo:</span><label class="row hint" style="gap:4px"><input type="checkbox" id="rtAvOn"${av.on ? ' checked' : ''}> activo</label><input type="text" id="rtAvMail" placeholder="correos separados por coma (vacío = el dueño del script)" value="${esc(av.mail)}" style="min-width:260px"><button class="btn sm" type="button" data-act="rtAviso" data-p="0">Guardar</button><button class="btn sm" type="button" data-act="rtAviso" data-p="1">Guardar y probar</button>` : ''}</div>
      ${pendRows.length ? `<div class="tw"><table class="t"><thead><tr><th>Ubicación</th><th>Qué pasó</th><th>Quién</th><th>Cuándo</th><th></th></tr></thead><tbody>${pendRows.join('')}</tbody></table></div>` : ''}</div>`;
    const quien = qn && qn.filas.length ? `<div class="card"><div data-act="rtQuien" style="cursor:pointer;display:flex;gap:8px;flex-wrap:wrap;align-items:center"><b>${UI.rot.qo ? '▾' : '▸'} 👥 Quién está rotulando</b> <span class="hint">· ${fmtN(new Set(qn.filas.filter(f => f.res).map(f => f.pid)).size)} persona(s) con tramo activo · ${fmtN(qn.filas.length)} movimiento(s) · ${UI.rot.qo ? 'clic para ocultar' : 'clic para ver el detalle'}</span></div>${UI.rot.qo ? `<div class="tw" style="max-height:420px;overflow:auto"><table class="t"><thead><tr><th>Persona</th><th>Ubicación</th><th>Qué rotula</th><th>Tramo en curso</th><th class="n">Escritos</th><th>Último movimiento</th></tr></thead><tbody>${qn.filas.map(f => `<tr><td><b>${esc(f.p)}</b></td><td>${esc(f.u)}</td><td>${esc(f.d)}${f.a === 'verificar' ? ' <span class="hint">(verificar)</span>' : f.a === 'cambiar' ? ' <span class="hint">(cambiar)</span>' : ''}</td><td class="mono">${f.res ? (f.desde === f.hasta ? esc(f.desde) : esc(f.desde) + ' a ' + esc(f.hasta).slice(-4)) + ' · ' + fmtN(f.res) : '<span class="hint">sin tramo</span>'}</td><td class="n">${fmtN(f.esc)}</td><td class="hint">${hace(f.ult)}</td></tr>`).join('')}</tbody></table></div>` : ''}</div>` : '';
    return `${pendCard}${barU}${quien}${ast.length ? `<div class="banner wa"><b>${ast.length} asta(s) con código distinto en SIGES.</b> El programa las numera ${ast.map(c => esc(c.B)).join(', ')} pero en SIGES quedaron como ${ast.map(c => esc(ROT_MAPA[c.B])).join(', ')}.<button class="btn sm dark" type="button" data-act="rtAstas">Alinear con SIGES</button></div>` : ''}<div class="row" style="gap:10px;flex-wrap:wrap">${kp('Listos para rotular', fmtN(T(x => x.plan.listos)), 'ya con código fijado y cargado en SIGES')}${kp('Pendientes', fmtN(T(x => x.plan.pend.length)), 'todavía no se pueden rotular')}${kp('Publicados', fmtN(est.length), 'aulas visibles en Captura › Rotular')}${kp('Rotulados', fmtN(hech) + ' de ' + fmtN(totP), totP ? Math.round(hech * 100 / totP) + ' % de lo publicado' : '')}</div>
    <div class="card"><div class="row" style="align-items:center;gap:8px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:200px"><input type="search" data-in="rtQ" placeholder="Buscar ubicación…" value="${esc(s.q)}"></div>${fb('', 'Todas')}${fb('pub', 'Publicadas')}${fb('sin', 'Sin publicar con códigos')}${fb('pend', 'Con pendientes')}${fb('avisos', 'Con avisos')}
      <button class="btn sm pri" type="button" data-act="rtPubTodas">📤 Publicar todas las que no tienen pendientes</button><button class="btn sm" type="button" data-act="rtRef">↻ Avance</button></div>
      ${s.err ? `<div class="banner bad">${esc(s.err)}</div>` : ''}
      <p class="hint" style="margin:8px 0">Un bien entra al plan cuando su código ya está fijado y, si es nuevo, ya figura cargado en SIGES. Quien rotula toma tramos de ~10 códigos de un grupo: el servidor no se los da a nadie más. Al cambiar el conteo, pulse <b>Actualizar</b>; lo ya marcado como escrito se conserva.</p>
      <div class="tw"><table class="t"><thead><tr><th>Ubicación</th><th class="n">Bienes</th><th class="n">Listos</th><th class="n">Pend.</th><th>Plan</th><th>Avance</th><th>En curso</th><th>Avisos</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="9" class="hint">Nada con ese filtro.</td></tr>'}</tbody></table></div></div>`;
  }
};
async function rotPublicar(nombres, b, auto) {
  const all = rotData(), L = all.filter(x => nombres.includes(x.u.u) && x.plan.listos);
  if (!L.length) { if (!auto) toast('No hay bienes listos para publicar', true); return; }
  const t = b && b.textContent; if (b) { b.disabled = true; b.textContent = 'Publicando…'; }
  try {
    for (let i = 0; i < L.length; i += 25) { UI.rot.est = await api('api_g_rotPublicar', L.slice(i, i + 25).map(x => ({ u: x.u.u, groups: x.plan.groups })), false); }
    // comprueba que el servidor guardó el detalle nuevo (si todavía tiene la versión anterior, lo descarta en silencio)
    const conDet = L.find(x => x.plan.groups.some(g => g.h || g.s || g.o || g.n));
    let falta = false;
    if (conDet) { try { const d = await api('api_rot_ubic', conDet.u.u); const gs = d.groups || []; falta = !gs.some(g => g.h || g.s || g.o || g.n); } catch (e) {} }
    if (falta && auto) ROTAUTO.err = Date.now();   // el servidor aún no guarda el detalle: no insistir durante 5 min
    if (falta) { if (!auto) toast('Se publicó, pero el servidor todavía no guarda el detalle nuevo (foto, serie, observación). Espere 1–2 minutos o use Configuración › Sistema › Actualizar y vuelva a publicar.', true); }
    else { const sg = rotSigs(); L.forEach(x => { sg[x.u.u] = rotHash(x.plan.groups); }); LS.set('rotSig', sg);
      toast(auto ? `🔄 Rotulado actualizado solo: ${L.map(x => x.u.u).slice(0, 4).join(', ')}${L.length > 4 ? ' y ' + (L.length - 4) + ' más' : ''}` : `${L.length} ubicación(es) publicadas · ${fmtN(L.reduce((a, x) => a + x.plan.listos, 0))} códigos`); }
  } catch (e) { if (!auto) toast(errMsg(e), true); else throw e; }
  finally { if (b) { b.disabled = false; b.textContent = t; } }
  if (!auto || MOD === 'rotulado') render();
}
/** «Actualizar aula» pedido desde Captura por un supervisor: se republica esa aula enseguida (sin comparar firma). */
const ROTREQ = { busy: false, tried: {} };
async function rotReqPoll() {
  if (ROTREQ.busy || !D || !BASE || !R || !X || !X.hasBase || !ME || ME.lvl < 2) return;
  ROTREQ.busy = true;
  try {
    const r = await api('api_g_rotReqs'), now = Date.now();
    const L = (r.r || []).filter(n => !ROTREQ.tried[n] || now - ROTREQ.tried[n] > 60000);
    if (!L.length) return;
    L.forEach(n => { ROTREQ.tried[n] = now; });
    await rotPublicar(L, null, true);
  } catch (e) {}
  ROTREQ.busy = false;
}
/** Correcciones automáticas: si una aula ya publicada cambió en Gestión (corrección, registro editado, código fijado…), se vuelve a publicar sola para que Captura › Rotular lo muestre. El avance no se toca. */
const ROTAUTO = { busy: false, t: 0, err: 0 };
async function rotAuto() {
  if (ROTAUTO.busy || !D || !BASE || !R || !X || !X.hasBase || !ME || ME.lvl < 2) return;
  if (document.visibilityState !== 'visible' || Date.now() - ROTAUTO.err < 300000) return;
  const est = UI.rot.est; if (!est || !est.ubics) return;
  const sigs = rotSigs(), cand = [];
  rotData().forEach(x => {
    const e = rotEst(x.u.u); if (!e || !x.plan.listos || rotAlDia(e, x.plan, x.u.u)) return;
    if (e.n > x.plan.listos && Date.now() - (e.t || 0) < 180000) return;   // publicado hace instantes con más códigos (corrección anexada por el servidor): este equipo aún no recibió el registro; esperar a sincronizar para no pisarlo
    if (e.n > 0 && e.n - x.plan.listos > 3 && x.plan.listos < e.n * 0.8) return;   // caída grande: no se publica sola, queda «Desactualizado» para revisarla a mano
    cand.push(x.u.u);
  });
  if (!cand.length) return;
  ROTAUTO.busy = true;
  try { await rotPublicar(cand, null, true); } catch (e) { ROTAUTO.err = Date.now(); }
  ROTAUTO.busy = false;
}
/* ----- guía impresa (opción D): MALO primero, rangos, tira de control ----- */
function rotGuia(us) {
  const all = rotData(), L = all.filter(x => us.includes(x.u.u) && x.plan.listos);
  const ver = { escribir: 'Escribir', verificar: 'Verificar', cambiar: 'Cambiar etiqueta' };
  return L.map(({ u, plan }) => {
    const rows = plan.groups.map(g => {
      const n = g.c.length, box = n <= 14 ? '☐ '.repeat(n) : `☐ ____ de ${n}`;
      return `<tr${g.m ? ' style="background:#FDECEA"' : ''}><td class="cd">${esc(g.b)}</td><td><b>${esc(g.d)}</b>${g.m ? ' <b style="color:#B3261E">· MALO</b>' : ''}${g.p ? '<br><span style="font-size:7.5pt;color:#8A5A00">tenían otra etiqueta: ' + esc(Object.values(g.p).slice(0, 3).join(', ')) + (Object.keys(g.p).length > 3 ? '…' : '') + '</span>' : ''}</td><td>${ver[g.a]}</td><td class="n">${n}</td><td class="cd">${auRangos(g.c).map(esc).join('<br>')}</td><td style="font-size:11pt;letter-spacing:1px">${box}</td></tr>`;
    }).join('');
    return `<section class="doc tr">${auTCss}${ttHead('GUÍA DE ROTULADO · ' + u.u, 'Escribir con marcador permanente · MALO primero')}
    <div class="res">${fmtN(plan.listos)} códigos${plan.pend.length ? ' · <b style="color:#B3261E">' + plan.pend.length + ' bien(es) todavía NO se rotulan (pendientes)</b>' : ''}</div>
    <table><thead><tr><th>Bloque</th><th>Bien</th><th>Qué hacer</th><th>Cant.</th><th>Códigos</th><th>Control</th></tr></thead><tbody>${rows}</tbody></table>
    <p style="font-size:8pt;color:#555;margin-top:6pt">Rotulado por: ______________________ · Fecha: ____________ · Si falta o sobra un bien, anótelo al margen y avise al encargado.</p></section>`;
  }).join('');
}
const rotPollKey = 'rotPendVisto';
Object.assign(ACT, {
  rtQuien: () => { UI.rot.qo = !UI.rot.qo; LS.set('rotQuienO', UI.rot.qo); render(); },
  rtG: b => { UI.rot.og[b.dataset.g] = !UI.rot.og[b.dataset.g]; LS.set('rotOgG', UI.rot.og); render(); },
  rtFotos: async (b, e) => { e && e.preventDefault(); try { const d = await api('api_rot_ubic', b.dataset.u), fs = d.fotos || [];
    modal(`<h2>📷 Evidencia · ${esc(d.u)}</h2><p class="hint">${fmtN(fs.length)} foto(s)</p><div class="gal">${fs.map(x => `<figure><img data-fid="${esc(x.id)}" alt="${esc(x.n)}"><figcaption>${esc((x.p || '').split(' ')[0])} · ${esc(dt(x.t))} · <a href="https://drive.google.com/file/d/${esc(x.id)}/view" target="_blank" rel="noopener">abrir</a></figcaption></figure>`).join('') || '<span class="hint">Sin fotos</span>'}</div><div class="acts"><button class="btn" data-close type="button">Cerrar</button></div>`); cargarFotos($('#modalBox')); } catch (er) { toast(errMsg(er), true); } },
  rtRvOk: b => confirmModal(`¿Dar por completada <b>${esc(b.dataset.u)}</b>? Ya no se podrá modificar desde Captura.`, 'Dar por completada', async () => { try { await api('api_rot_revision', b.dataset.u, 'completar', ''); await rotCargar(true); toast('Ubicación completada'); } catch (e) { toast(errMsg(e), true); } }),
  rtRvDev: b => { modal(`<h2>Devolver ${esc(b.dataset.u)}</h2><p class="hint">Escriba qué hay que corregir; lo verá quien rotula.</p><input type="text" id="rtDevT" maxlength="180" style="width:100%" placeholder="Qué hay que corregir"><div class="acts"><button class="btn" data-close type="button">Cancelar</button><button class="btn pri" type="button" data-act="rtRvDevOk" data-u="${esc(b.dataset.u)}">Devolver</button></div>`); setTimeout(() => { const i = $('#rtDevT'); if (i) i.focus(); }, 50); },
  rtRvDevOk: async b => { const t = ($('#rtDevT') || {}).value || ''; if (!t.trim()) return toast('Escriba qué hay que corregir', true); try { await api('api_rot_revision', b.dataset.u, 'devolver', t); closeModal(); await rotCargar(true); toast('Devuelta'); } catch (e) { toast(errMsg(e), true); } },
  rtNota: b => { const e = rotEst(b.dataset.u) || {}; modal(`<h2>📝 Nota para ${esc(b.dataset.u)}</h2><p class="hint">Quienes rotulan esta aula la verán al abrirla en Captura. Déjela vacía para quitarla.</p><textarea id="rtNotaT" maxlength="500" rows="5" style="width:100%" placeholder="Ej.: los pupitres del fondo ya tienen código, no los rotulen">${esc(e.an || '')}</textarea><div class="acts"><button class="btn" data-close type="button">Cancelar</button><button class="btn pri" type="button" data-act="rtNotaOk" data-u="${esc(b.dataset.u)}">Guardar nota</button></div>`); setTimeout(() => { const i = $('#rtNotaT'); if (i) i.focus(); }, 50); },
  rtNotaOk: async b => { const t = ($('#rtNotaT') || {}).value || ''; try { await api('api_g_rotNotaAula', b.dataset.u, t); closeModal(); await rotCargar(true); toast(t.trim() ? 'Nota guardada' : 'Nota quitada'); } catch (e) { toast(errMsg(e), true); } },
  rtCerrar: b => { const e = rotEst(b.dataset.u) || {}, falta = Math.max(0, (e.n || 0) - (e.hechos || 0));
    confirmModal(falta ? `<b>${esc(b.dataset.u)}</b> todavía tiene <b>${fmtN(falta)}</b> códigos sin marcar. ¿Cerrarla de todos modos? Ya no se podrá modificar desde Captura.` : `¿Cerrar <b>${esc(b.dataset.u)}</b>? Ya no se podrá modificar desde Captura (puede reabrirla).`, 'Cerrar aula', async () => { try { await api('api_rot_revision', b.dataset.u, 'cerrar', '', !!falta); await rotCargar(true); toast('Aula cerrada'); } catch (er) { toast(errMsg(er), true); } }); },
  rtAbrir: b => confirmModal(`¿Reabrir <b>${esc(b.dataset.u)}</b> para que se pueda corregir desde Captura?`, 'Reabrir', async () => { try { await api('api_rot_revision', b.dataset.u, 'reabrir', ''); await rotCargar(true); toast('Aula reabierta'); } catch (er) { toast(errMsg(er), true); } }),
  rtAyOk: async b => { try { UI.rot.est = await api('api_g_rotAyudaOk', b.dataset.u, b.dataset.id); render(); } catch (e) { toast(errMsg(e), true); } },
  rtAviso: async b => { try { UI.rot.est = await api('api_g_rotAviso', !!$('#rtAvOn').checked, ($('#rtAvMail').value || '').trim(), b.dataset.p === '1'); toast(b.dataset.p === '1' ? 'Guardado · se envió un correo de prueba' : 'Aviso guardado'); render(); } catch (e) { toast(errMsg(e), true); } },
  rtAstas: b => { const L = rotAstas(); if (!L.length) return;
    confirmModal(`¿Usar en el programa los códigos de SIGES para ${L.length} asta(s)? ${L.map(c => esc(c.B) + ' → ' + esc(ROT_MAPA[c.B])).join(' · ')}. Dejan de salir en el cargo masivo y en las guías llevan el código de SIGES.`, 'Alinear', async () => {
      try { const r = await api('api_g_decSet', L.map(c => ({ k: c.__key || c.key, d: 'alias', n: ROT_MAPA[c.B] }))); D.dec = r.dec; recompute(); render(); toast(`${L.length} asta(s) alineadas con SIGES`); } catch (e) { toast(errMsg(e), true); } }); },
  rtF: b => { UI.rot.f = UI.rot.f === b.dataset.k ? '' : b.dataset.k; render(); },
  rtRef: async b => { b.disabled = true; await rotCargar(true); toast('Avance actualizado'); },
  rtPub: b => rotPublicar([b.dataset.u], b),
  rtPubTodas: b => { const L = rotData().filter(x => x.plan.listos && !x.plan.pend.length).map(x => x.u.u); if (!L.length) return toast('No hay aulas completas sin pendientes', true);
    confirmModal(`¿Publicar <b>${L.length}</b> aula(s) sin pendientes? Quedan visibles en Captura › Rotular.`, 'Publicar', () => rotPublicar(L, null)); },
  rtDel: b => confirmModal(`¿Quitar el plan de <b>${esc(b.dataset.u)}</b>? Se borra también lo que ya marcaron como escrito.`, 'Quitar', async () => { try { UI.rot.est = await api('api_g_rotQuitar', b.dataset.u); toast('Plan quitado'); render(); } catch (e) { toast(errMsg(e), true); } }),
  rtPdf: b => ttRepModal(rotGuia([b.dataset.u]), 'Guia_rotulado_' + String(b.dataset.u).replace(/\s+/g, '_')),
  rtPend: (b, e) => { e && e.preventDefault(); const x = rotData().find(y => y.u.u === b.dataset.u); if (!x) return;
    modal(`<h2>Pendientes de ${esc(x.u.u)}</h2><p class="hint">Todavía no se rotulan: falta cargarlos a SIGES, fijar el código o corregir un conflicto.</p><div class="tw" style="max-height:55vh"><table class="t"><thead><tr><th>Bien</th><th>Código</th><th>Motivo</th></tr></thead><tbody>${x.plan.pend.map(p => `<tr><td>${esc(rotClean(p.c.C))}</td><td class="code">${esc(p.c.B || '—')}</td><td>${esc(p.por)}</td></tr>`).join('')}</tbody></table></div><div class="acts"><button class="btn" data-close type="button">Cerrar</button></div>`); },
  rtNotas: async (b, e) => { e && e.preventDefault(); try { const d = await api('api_rot_ubic', b.dataset.u), T = { tenia: 'Ya tenía código', faltan: 'Faltan bienes', sobran: 'Sobran bienes', otro: 'Otro' }, G = {}; d.groups.forEach(g => G[g.k] = g);
      modal(`<h2>Avisos de ${esc(b.dataset.u)}</h2><div class="tw" style="max-height:55vh"><table class="t"><thead><tr><th>Cuándo</th><th>Quién</th><th>Grupo</th><th>Aviso</th></tr></thead><tbody>${d.notas.sort((x, y) => y.t - x.t).map(n => { const g = G[n.k] || {}, pr = String(n.n || '').split('|'); return `<tr><td>${esc(dt(n.t))}</td><td>${esc(n.p)}</td><td>${esc(g.b || '')} ${esc(g.d || n.k)}</td><td><b>${esc(T[n.e] || n.e)}</b> · ${esc(pr[0])}${pr[1] ? ' · ' + esc(pr[1]) : ''}</td></tr>`; }).join('')}</tbody></table></div><div class="acts"><button class="btn" data-close type="button">Cerrar</button></div>`); } catch (er) { toast(errMsg(er), true); } }
});
INP.rtQ = debounce(el => { UI.rot.q = el.value; const p = el.selectionStart; render(); const n = $('[data-in="rtQ"]'); if (n) { n.focus(); try { n.setSelectionRange(p, p); } catch (e) {} } }, 250);

/* Aviso dentro de Gestión: cada minuto revisa si hay revisiones o ayudas por atender (insignia en el menú + aviso emergente cuando llega algo nuevo) */
let rotTk = 0;
setInterval(async () => {
  if (!D || document.visibilityState !== 'visible' || ($('#app') && $('#app').hidden)) return;
  rotReqPoll();
  if (MOD !== 'rotulado' && (++rotTk % 4)) return;   // dentro de Rotulado se actualiza cada 15 s; en otras pantallas, cada minuto (solo la insignia)
  try {
    const r = await api('api_rot_estado', MOD === 'rotulado'); if (!r || r.pend == null) return;
    UI.rot.est = r; if (r.quien) UI.rot.quien = r.quien;
    const b = document.querySelector('.side nav button[data-m="rotulado"]');
    if (b) { let k = b.querySelector('.rtbd'); if (!k) { k = document.createElement('b'); k.className = 'rtbd'; k.style.cssText = 'margin-left:auto;background:#C62828;color:#fff;border-radius:9px;padding:0 7px;font-size:11px'; b.appendChild(k); } k.textContent = r.pend || ''; k.hidden = !r.pend; }
    const vistos = LS.get(rotPollKey, 0);
    if (r.pend > vistos) {
      const nuevo = r.ubics.flatMap(e => [...(e.rev && e.rev.e === 'revision' ? [e.u + ' pide revisión'] : []), ...(e.ayu || []).map(a => e.u + ': ' + (a.p || '').split(' ')[0] + ' pide ayuda')])[0] || 'Hay algo por atender en Rotulado';
      toast('🔔 ' + nuevo);
      try { if (window.Notification && Notification.permission === 'granted') new Notification('Rotulado', { body: nuevo }); } catch (e) {}
    }
    LS.set(rotPollKey, r.pend);
    rotAuto().catch(() => {});
    const sig = JSON.stringify([r.ubics.map(x => [x.u, x.hechos, x.activos, x.rev && x.rev.e, x.rev && x.rev.n, x.nf, (x.ayu || []).length, x.n, x.an]), r.quien && r.quien.filas.map(f => [f.pid, f.u, f.d, f.res, f.esc, f.desde, f.hasta])]), cambio = sig !== UI.rot.sig;   // solo se redibuja si algo cambió (así no salta la pantalla)
    if (cambio && MOD === 'rotulado' && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName))) { UI.rot.sig = sig; render(); }
  } catch (e) {}
}, 15000);
