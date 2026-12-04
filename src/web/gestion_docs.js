/* ===================== DOCUMENTOS: fichas, actas, reportes, etiquetas ===================== */
const DOC_CSS = `
.doc,.doc *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
.doc{font-family:Arial,Helvetica,sans-serif;color:#111;font-size:10pt;line-height:1.35;position:relative;page-break-after:always;break-after:page}
.doc:last-child{page-break-after:auto;break-after:auto}
.doc h1{font-size:14pt;color:#1F3864;text-align:center;margin:4pt 0 2pt}
.doc .sub{text-align:center;font-style:italic;color:#555;font-size:9.5pt;margin-bottom:8pt}
.doc .etq{text-align:right;color:#C00000;font-weight:bold;font-size:9.5pt}
.doc table{border-collapse:collapse;width:100%}
.doc .hd td{padding:2pt 4pt;font-size:9.5pt;vertical-align:top;width:50%}
.doc .res{background:#E9EDF4;text-align:center;font-weight:bold;padding:5pt;margin:6pt 0;font-size:10pt}
.doc .det th{background:#1F3864;color:#fff;font-size:8pt;text-transform:uppercase;padding:3pt;text-align:left}
.doc .det td{border-bottom:0.5pt solid #ccc;padding:2.5pt 3pt;font-size:8.5pt;vertical-align:top}
.doc .det td.n,.doc .det th.n{text-align:right}
.doc .det thead{display:table-header-group}
.doc .det tr{page-break-inside:avoid}
.doc .mono{font-family:'Courier New',monospace;font-size:8.5pt;white-space:nowrap}
.doc .fo td{vertical-align:top;padding:0}
.doc .foto{width:100%;height:150pt;object-fit:cover;border:0.5pt solid #999;display:block}
.doc .nofoto{height:150pt;border:0.5pt dashed #999;color:#777;text-align:center;font-size:9pt;padding-top:65pt}
.doc .obs{border:0.5pt solid #999;padding:6pt;height:150pt;font-size:9pt}
.doc .f3{margin-top:28pt}.doc .f3 td{text-align:center;font-size:8.5pt;padding:0 8pt;vertical-align:top}
.doc .f3 .ln{border-top:0.5pt solid #333;padding-top:2pt}
.doc .box{background:#EEF0F4;text-align:center;font-weight:bold;padding:6pt;margin:4pt 0 10pt;font-size:10pt}
.doc .para{border:1.2pt solid #C00000;color:#C00000;font-weight:bold;text-align:center;padding:4pt;margin:0 0 8pt;font-size:9.5pt}
.doc ol.p{margin:0 0 10pt;padding-left:16pt}.doc ol.p li{margin-bottom:4pt;text-align:justify;font-size:9.5pt}
.doc .fir{margin-top:6pt}.doc .fir td.c{padding:3pt;vertical-align:top}
.doc .fir table.s{border:0.8pt solid #1F3864}
.doc .fir table.s th{background:#1F3864;color:#fff;font-size:8pt;padding:3pt;text-transform:uppercase}
.doc .fir table.s td{border-top:0.5pt solid #aaa;font-size:8pt;padding:3pt;height:14pt}
.doc .fir table.s td.f{height:30pt}
.doc .grp{font-size:8.5pt;font-weight:bold;color:#1F3864;text-transform:uppercase;letter-spacing:.06em;margin:8pt 0 2pt;border-bottom:1.2pt solid #1F3864;padding-bottom:1pt}
.doc .fir table.s{page-break-inside:avoid}
.doc .pie{margin-top:14pt;font-size:7.5pt;color:#666;font-style:italic}
.doc .wm{position:absolute;top:38%;left:0;right:0;text-align:center;font-size:58pt;font-weight:bold;color:rgba(200,0,0,.10);transform:rotate(-28deg);pointer-events:none;letter-spacing:6pt}
.doc .portada{border:2pt solid #1F3864;padding:30pt;margin-top:60pt;text-align:center}
.doc .portada .j{font-size:12pt;color:#C00000;font-weight:bold;letter-spacing:2pt}
.doc .portada .d{font-size:22pt;font-weight:bold;color:#1F3864;margin:14pt 0}
.doc .portada td{text-align:left;padding:3pt 6pt;font-size:10.5pt}
.doc .tot td{font-weight:bold;background:#E9EDF4}
.doc h3{font-size:10pt;color:#1F3864;margin:10pt 0 4pt}
.lbls{font-family:Arial,Helvetica,sans-serif}
.lbls table{border-collapse:separate;border-spacing:4pt;width:100%;table-layout:fixed}
.lbls td{border:0.6pt dashed #999;padding:4pt;text-align:center;height:62pt;vertical-align:middle;overflow:hidden;page-break-inside:avoid}
.lbls .i{font-size:6.5pt;color:#444;text-transform:uppercase}
.lbls .c{font-family:'Courier New',monospace;font-weight:bold;font-size:11pt}
.lbls .d{font-size:6.5pt;color:#333;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lbls svg{width:100%;height:22pt}
`;
const T = k => (D.textos && D.textos[k] != null) ? D.textos[k] : '';
function fillT(t, c) { return String(t || '').replace(/\{([A-Z_]+)\}/g, (m, k) => c[k] != null ? c[k] : m); }
const boldPunto = t => { const i = t.indexOf(':'); return i > 0 && i < 90 ? `<b>${esc(t.slice(0, i + 1))}</b>${esc(t.slice(i + 1))}` : esc(t); };
function nombreUbic(u) { const l = X.loc[norm(u)] || {}; let n = (String(u).length <= 4 && l.t ? l.t + ' ' : '') + u; if (l.z) n += ', ' + l.z; return n.toUpperCase(); }
function fechaConteo(f) { const a = f.head.fechaMin, b = f.head.fechaMax; if (!a) return ''; return a === b ? dmy(a) : dmy(a) + ' al ' + dmy(b); }
const shortName = n => String(n || '').replace(/^((PROFA?|LICDA?|ING|SRA?|DRA?|MSC|LIC)\.?\s+)+/i, '').split(/\s+/).slice(0, 2).join(' ');
function respOf(u) { return X.resp[norm(u)] || []; }
function firmaTitulo(p) { return p.rol === 'Corresponsable' ? T('FIRMA_CO') : p.rol === 'Testigo' ? T('FIRMA_T') : p.rol === 'Otro' ? (p.cargo || 'FIRMA').toUpperCase() : T('FIRMA_1'); }
function ctxUbic(u, f, extra) {
  const rs = respOf(u).filter(p => p.rol === 'Responsable' || p.rol === 'Corresponsable'), names = rs.map(p => p.n);
  const lista = names.length <= 1 ? (names[0] || '______________________') : names.slice(0, -1).join(', ') + ' y ' + names[names.length - 1];
  return Object.assign({ UBICACION: u, NOMBRE_UBIC: nombreUbic(u), TIPO: (X.loc[norm(u)] || {}).t || '', EDIFICIO: (X.loc[norm(u)] || {}).z || '', FECHA_CONTEO: fechaConteo(f),
    TOTAL_BIENES: f.resumen.total, INSTITUCION: BASE.cfg.nombre || '', PERIODO: BASE.cfg.periodo || '', RESPONSABLE: names[0] || '', CORRESPONSABLE: names[1] || '',
    RESPONSABLES: lista, N_RESP: names.length, ES_SON: names.length > 1 ? 'son' : 'es', ENCARGADO: BASE.cfg.encargado || '', DIRECTOR: BASE.cfg.director || '', HOY: today() }, extra || {});
}
/* ---------- ficha ---------- */
function fichaHTML(u, o) {
  const f = R.ficha(u), l = X.loc[norm(u)] || {}, c = ctxUbic(u, f, o.ctx), rs = respOf(u);
  const conts = [...new Set(f.filas.map(r => r.U).filter(Boolean))];
  const est = l.cerrada ? 'CERRADA' + (l.rev && l.rev.res && l.rev.res.tipo === 'cerrada' ? ` (revisada por ${l.rev.res.por} el ${dt(l.rev.res.t).slice(0, 10)})` : '') : 'NO CERRADA';
  let det;
  if (o.det === 'codigo') {
    const cs = X.codU[norm(u)] || [];
    det = `<h3>DETALLE CÓDIGO POR CÓDIGO (${cs.length})</h3><table class="det"><thead><tr><th>#</th><th>Código</th><th>Descripción</th><th>Estado</th><th>Origen</th><th>Marca / serie</th></tr></thead><tbody>${cs.map((x, i) => `<tr><td>${i + 1}</td><td class="mono">${esc(x.B)}</td><td>${esc(x.C.replace(/^🔒 /, ''))}</td><td>${esc(x.F)}</td><td>${x.R === 'NUEVO' ? 'Nuevo' : esc(x.R)}</td><td>${esc(x.H)}</td></tr>`).join('')}</tbody></table>`;
  } else {
    det = `<h3>${esc(fillT(T('DETALLE'), c))}</h3><table class="det"><thead><tr><th>#</th><th>Bloque</th><th>Descripción</th><th class="n">B</th><th class="n">R</th><th class="n">M</th><th class="n">Total</th><th>Código desde</th><th>Código hasta</th><th class="n">Inv. ant.</th></tr></thead><tbody>
      ${f.det.map(d => { const rr = d.rows.filter(r => r.M); return `<tr><td>${d.A}</td><td>${esc(d.B)}</td><td>${esc(d.C)}</td><td class="n">${d.D}</td><td class="n">${d.E}</td><td class="n">${d.F}</td><td class="n"><b>${d.G}</b></td><td class="mono">${rr.map(r => esc(r.M)).join('<br>')}</td><td class="mono">${rr.map(r => esc(r.N)).join('<br>')}</td><td class="n">${d.J}</td></tr>`; }).join('')}
      <tr class="tot"><td colspan="3">TOTAL</td><td class="n">${f.resumen.bueno}</td><td class="n">${f.resumen.regular}</td><td class="n">${f.resumen.malo}</td><td class="n">${f.resumen.total}</td><td colspan="2"></td><td class="n">${f.resumen.invAnterior}</td></tr></tbody></table>`;
  }
  const foto = o.foto ? `<img class="foto" src="${o.foto.src}" alt=""><div style="font-size:7pt;color:#666">FOTO GENERAL · ${esc(o.foto.n)}</div>` : `<div class="nofoto">Sin foto general de la ubicación</div>`;
  return `<section class="doc">${o.wm ? `<div class="wm">${o.wm}</div>` : ''}<div class="etq">${esc(o.etq)}</div><h1>${esc(BASE.cfg.nombre || '')}</h1><div class="sub">FICHA DE CONTEO FÍSICO POR UBICACIÓN — ${esc(BASE.cfg.periodo || '')}</div>
    <table class="hd"><tr><td><b>Ubicación:</b> ${esc(c.NOMBRE_UBIC)}</td><td><b>Fecha del conteo:</b> ${esc(c.FECHA_CONTEO)}</td></tr>
    <tr><td><b>Responsable(s):</b> ${esc(rs.map(p => p.n).join(' · ') || '—')}</td><td><b>Estado:</b> ${esc(est)}</td></tr>
    <tr><td><b>Contado por:</b> ${esc(conts.join(', '))}</td><td><b>Folio:</b> ${esc(o.folio || '')}</td></tr></table>
    <div class="res">BUENO ${f.resumen.bueno} · REGULAR ${f.resumen.regular} · MALO ${f.resumen.malo} · TOTAL ${f.resumen.total} · ${f.resumen.tipos} tipos de bien · Inv. anterior ${f.resumen.invAnterior}</div>
    ${det}
    <table class="fo" style="margin-top:10pt;page-break-inside:avoid"><tr><td style="width:58%;padding-right:8pt">${foto}</td><td><div class="obs"><b>OBSERVACIONES GENERALES</b><br>${esc(fillT(T('NOTA_FICHA'), c))}</div></td></tr></table>
    <table class="f3" style="page-break-inside:avoid"><tr><td><div class="ln">Contado por</div></td><td><div class="ln">Responsable(s) de la ubicación</div></td><td><div class="ln">Encargado de inventario / Dirección</div></td></tr></table>
  </section>`;
}
/* ---------- lista código por código (anexo) ---------- */
function listaHTML(u, o) {
  const cs = X.codU[norm(u)] || [];
  return `<section class="doc">${o.wm ? `<div class="wm">${o.wm}</div>` : ''}<div class="etq">${esc(o.etq)}</div><h1>LISTA DE CÓDIGOS · ${esc(nombreUbic(u))}</h1><div class="sub">${esc(BASE.cfg.nombre || '')} — ${esc(BASE.cfg.periodo || '')} · Folio ${esc(o.folio || '')}</div>
    <table class="det"><thead><tr><th>#</th><th>Código</th><th>Descripción</th><th>Estado</th><th>Marca / modelo / serie</th><th>Origen</th><th>✓</th></tr></thead><tbody>${cs.map((x, i) => `<tr><td>${i + 1}</td><td class="mono">${esc(x.B)}</td><td>${esc(x.C.replace(/^🔒 /, ''))}</td><td>${esc(x.F)}</td><td>${esc(x.H)}</td><td>${x.R === 'NUEVO' ? 'Nuevo' : esc(x.R)}</td><td>☐</td></tr>`).join('') || '<tr><td colspan="7">Sin códigos asignados.</td></tr>'}</tbody></table></section>`;
}
/* ---------- acta ---------- */
/* ---------- acta (formato A: recuadros agrupados, N firmas) ---------- */
function personaDe(p) { return (p && p.pid && X.per[p.pid]) || null; }
function personaPorNombre(n) { const k = norm(n); return k ? (D.personas || []).find(p => norm(p.n) === k && p.estado !== 'Baja') || null : null; }
function cajaFirma(titulo, nombre, per, rotFirma) {
  const dui = per && per.dui ? per.dui : '', nip = per && per.nip ? per.nip : '';
  return `<table class="s"><tr><th>${esc(titulo)}</th></tr><tr><td>Nombre: ${esc(nombre)}</td></tr><tr><td>DUI: ${dui ? esc(dui) : '__________'} &nbsp;·&nbsp; NIP: ${nip ? esc(nip) : '________'}</td></tr><tr><td class="f">${esc(rotFirma || 'Firma:')}</td></tr><tr><td>Fecha:</td></tr></table>`;
}
function gridFirmas(cajas, k) {
  const rows = []; for (let i = 0; i < cajas.length; i += k) rows.push(cajas.slice(i, i + k));
  return `<table class="fir">${rows.map(r => `<tr>${r.map(c => `<td class="c" style="width:${100 / k}%">${c}</td>`).join('')}${'<td class="c"></td>'.repeat(k - r.length)}</tr>`).join('')}</table>`;
}
function actaHTML(u, o) {
  const f = R.ficha(u), c = ctxUbic(u, f, o.ctx), rs = respOf(u);
  const nResp = rs.filter(p => p.rol === 'Responsable' || p.rol === 'Corresponsable').length;
  const pts = ['P1', 'P2', 'P3', 'P4', 'P5', 'P6'].concat(nResp >= 2 ? ['P7'] : []).map(k => fillT(T(k), c)).filter(t => t.trim());
  const k = Math.max(2, Math.min(3, o.firmas || 3));
  const reciben = rs.filter(p => p.rol !== 'Testigo').map(p => cajaFirma(firmaTitulo(p), p.n, personaDe(p)));
  if (!reciben.length) reciben.push(cajaFirma(T('FIRMA_1'), '', null));
  const otros = rs.filter(p => p.rol === 'Testigo').map(p => cajaFirma(firmaTitulo(p), p.n, personaDe(p)))
    .concat([cajaFirma(T('FIRMA_2'), BASE.cfg.encargado || '', personaPorNombre(BASE.cfg.encargado)), cajaFirma(T('FIRMA_3'), BASE.cfg.director || '', personaPorNombre(BASE.cfg.director), 'Firma y sello:')]);
  const hayT = rs.some(p => p.rol === 'Testigo');
  return `<section class="doc">${o.wm ? `<div class="wm">${o.wm}</div>` : ''}<div class="etq">${esc(o.etq)}</div><h1>${esc(fillT(T('TITULO'), c))}</h1><div class="sub">${esc(c.INSTITUCION)} - ${esc(c.PERIODO)}${o.folio ? ' · Folio ' + esc(o.folio) : ''}</div>
    <div class="box">Ubicación: ${esc(c.NOMBRE_UBIC)}<br>Fecha del conteo: ${esc(c.FECHA_CONTEO)} · Total de bienes: ${c.TOTAL_BIENES}</div>
    ${o.para ? `<div class="para">${esc(o.para)}</div>` : ''}
    <ol class="p">${pts.map(t => `<li>${boldPunto(t)}</li>`).join('')}</ol>
    <div class="grp">Reciben y quedan responsables</div>${gridFirmas(reciben, k)}
    <div class="grp">${hayT ? 'Testigo · ' : ''}Entrega · Visto bueno</div>${gridFirmas(otros, k)}
    <div class="pie">${esc(fillT(T('PIE'), c))}</div></section>`;
}
function portadaHTML(u, o) {
  return `<section class="doc"><div class="portada"><div class="j">${esc(o.juegoTxt)}</div><div class="d">${esc(o.dest)}</div>
    <table style="width:auto;margin:0 auto"><tr><td><b>Ubicación</b></td><td>${esc(nombreUbic(u))}</td></tr><tr><td><b>Folio</b></td><td>${esc(o.folio || '')}</td></tr><tr><td><b>Contenido</b></td><td>${esc(o.cont)}</td></tr><tr><td><b>Fecha</b></td><td>${today()}</td></tr></table>
    <p style="margin-top:20pt;font-size:10pt">Entregar en mano. Devolver firmada el acta ${o.orig ? 'ORIGINAL al archivo de inventario' : 'según se indique'}.</p></div></section>`;
}

/* ===================== PAQUETE DE IMPRESIÓN (fichas y actas) ===================== */
function juegosDe(u) {
  const A = UI.actas, rs = respOf(u).filter(p => p.copias > 0), out = [];
  if (A.oO.ficha || A.oO.acta || A.oO.lista) for (let i = 0; i < (Number(A.oO.copias) || 0); i++) out.push({ tipo: 'Original', dest: 'ARCHIVO DE INVENTARIO', rol: 'Archivo', o: A.oO });
  if (A.oR.ficha || A.oR.acta || A.oR.lista) rs.forEach(p => { for (let i = 0; i < p.copias; i++) out.push({ tipo: 'Copia', dest: p.n, rol: p.rol, o: A.oR }); });
  A.otros.filter(x => x.trim()).forEach(n => out.push({ tipo: 'Copia', dest: n.trim().toUpperCase(), rol: 'Otro destinatario', o: A.oR }));
  return out;
}
function hojasDe(u, j) {
  const f = R.ficha(u), nc = (X.codU[norm(u)] || []).length, nd = UI.actas.det === 'codigo' ? nc : f.det.length, nf = respOf(u).length + 2;
  let h = 0; if (j.o.ficha) h += nd <= 20 ? 1 : 1 + Math.ceil((nd - 20) / 40); if (j.o.acta) h += 1 + (nf > 9 ? 1 : 0); if (j.o.lista) h += Math.max(1, Math.ceil(nc / 42)); if (UI.actas.portada) h += 1; return h;
}
function resumenPaquete(us) { const pk = us.map(u => { const js = juegosDe(u); return { u, js, h: js.reduce((a, j) => a + hojasDe(u, j), 0) }; }); return { pk, hojas: pk.reduce((a, p) => a + p.h, 0), juegos: pk.reduce((a, p) => a + p.js.length, 0) }; }
const FOTO = {};
async function fotoGeneral(u) {
  const l = X.loc[norm(u)]; if (!l || !(l.fotos || []).length) return null;
  const w = norm(T('PALABRA_FOTO') || 'GENERAL'), fs = l.fotos.slice(), f = fs.reverse().find(x => norm(x.n).includes(w)) || fs[0];
  if (FOTO[f.id] === undefined) { try { FOTO[f.id] = await api('api_g_foto', f.id); } catch (e) { FOTO[f.id] = null; } }
  return FOTO[f.id] ? { src: FOTO[f.id], n: f.n } : null;
}
async function buildPaquete(us, folios) {
  const A = UI.actas, out = [];
  for (const u of us) {
    const js = juegosDe(u), l = X.loc[norm(u)], wm = l && l.cerrada ? '' : 'BORRADOR', folio = folios ? folios[u] : '(vista previa)';
    const foto = await fotoGeneral(u);
    js.forEach((j, i) => {
      const orig = j.tipo === 'Original', etq = orig ? T('ETQ_ORIGINAL') : fillT(T('ETQ_COPIA'), { DESTINATARIO: j.dest, ROL: j.rol });
      const o = { etq, wm, folio, foto, det: A.det, firmas: A.firmas, ctx: { FOLIO: folio, DESTINATARIO: j.dest } };
      if (A.portada) out.push(portadaHTML(u, { juegoTxt: `JUEGO ${i + 1} DE ${js.length} · ${orig ? 'ORIGINAL' : 'COPIA'}`, dest: j.dest, folio, orig, cont: [j.o.ficha && 'Ficha', j.o.acta && (orig ? 'Acta original' : 'Acta copia'), j.o.lista && 'Lista de códigos'].filter(Boolean).join(' + ') }));
      if (j.o.ficha) out.push(fichaHTML(u, o));
      if (j.o.acta) out.push(actaHTML(u, Object.assign({}, o, { para: orig ? '' : `Ejemplar para: ${j.dest} · ${j.rol} · Juego ${i + 1} de ${js.length}` })));
      if (j.o.lista) out.push(listaHTML(u, o));
    });
  }
  return out.join('');
}
function pageCss(papel) { papel = papel || UI.actas.papel; const p = papel === 'Oficio' ? '8.5in 13in' : papel === 'A4' ? 'A4' : 'letter'; return `@page{size:${p};margin:12mm}`; }
function printHTML(html, papel) {
  $('#pageStyle').textContent = pageCss(papel);
  $('#print').innerHTML = `<style>${DOC_CSS}</style>` + html;
  setTimeout(() => { window.print(); }, 350);
}
function fullDoc(html, papel) { return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${pageCss(papel)}${DOC_CSS}</style></head><body>${html}</body></html>`; }
async function registrarJuegos(us) {
  const entries = [];
  us.forEach(u => juegosDe(u).forEach(j => entries.push({ u, juego: j.tipo, dest: j.dest, rol: j.rol, copias: 1 })));
  const r = await api('api_g_actasGen', entries); D.actas = r.actas; return r.folios;
}
function previewModal(html, actBtn) {
  modal(`<h2>Vista previa</h2><p class="hint" style="margin:0">Así saldrá cada hoja. El folio real se asigna al registrar.</p><div style="max-height:70vh;overflow:auto;background:#5B6578;padding:14px;border-radius:10px"><div class="pv" style="background:#fff;max-width:816px;margin:0 auto;padding:30px"><style>${DOC_CSS}.pv .doc{border-bottom:6px solid #5B6578;padding-bottom:30px;margin-bottom:30px}</style>${html}</div></div><div class="acts"><button class="btn" data-close type="button">Cerrar</button>${actBtn || ''}</div>`);
}
async function imprimirJuegos(us, b, modo) {
  const t = b.textContent; b.disabled = true; b.textContent = modo === 'prev' ? 'Armando…' : modo === 'pdf' ? 'Generando PDF…' : 'Registrando…';
  try {
    if (modo === 'prev') { previewModal(await buildPaquete(us, null), `<button class="btn pri" data-act="pkPrint" data-us="${esc(JSON.stringify(us))}" type="button">🖨 Registrar e imprimir</button>`); return; }
    const folios = await registrarJuegos(us), html = await buildPaquete(us, folios);
    if (modo === 'pdf') {
      const r = await api('api_g_pdf', fullDoc(html), (us.length === 1 ? us[0] : us.length + ' ubicaciones') + '_FICHA_Y_ACTA_' + Object.values(folios)[0], Object.values(folios));
      D.actas = r.actas; derive(); render();
      modal(`<h2>PDF guardado en Drive</h2><p><b>${esc(r.name)}</b></p><div class="row"><a class="btn pri" href="${esc(r.url)}" target="_blank" rel="noopener">Abrir el PDF</a><a class="btn" href="${esc(r.folder)}" target="_blank" rel="noopener">Abrir la carpeta “Actas PDF”</a></div><p class="hint">Si el diseño del PDF de Drive no le convence, use “Imprimir” y elija “Guardar como PDF”.</p><div class="acts"><button class="btn" data-close type="button">Cerrar</button></div>`);
    } else { closeModal(); derive(); render(); printHTML(html); toast('Juegos registrados: ' + Object.values(folios).join(', ')); }
  } catch (e) { toast(errMsg(e), true); } finally { b.disabled = false; b.textContent = t; }
}
ACT.pkPrint = b => imprimirJuegos(JSON.parse(b.dataset.us), b, 'print');

/* ---------- etiquetas para pegar (v9.43): hojas carta 3 × 8 que salen de corrido por edificio/zona; cada ubicación lleva su cintillo ---------- */
const C128 = ['11011001100', '11001101100', '11001100110', '10010011000', '10010001100', '10001001100', '10011001000', '10011000100', '10001100100', '11001001000', '11001000100', '11000100100', '10110011100', '10011011100', '10011001110', '10111001100', '10011101100', '10011100110', '11001110010', '11001011100', '11001001110', '11011100100', '11001110100', '11101101110', '11101001100', '11100101100', '11100100110', '11101100100', '11100110100', '11100110010', '11011011000', '11011000110', '11000110110', '10100011000', '10001011000', '10001000110', '10110001000', '10001101000', '10001100010', '11010001000', '11000101000', '11000100010', '10110111000', '10110001110', '10001101110', '10111011000', '10111000110', '10001110110', '11101110110', '11010001110', '11000101110', '11011101000', '11011100010', '11011101110', '11101011000', '11101000110', '11100010110', '11101101000', '11101100010', '11100011010', '11101111010', '11001000010', '11110001010', '10100110000', '10100001100', '10010110000', '10010000110', '10000101100', '10000100110', '10110010000', '10110000100', '10011010000', '10011000010', '10000110100', '10000110010', '11000010010', '11001010000', '11110111010', '11000010100', '10001111010', '10100111100', '10010111100', '10010011110', '10111100100', '10011110100', '10011110010', '11110100100', '11110010100', '11110010010', '11011011110', '11011110110', '11110110110', '10101111000', '10100011110', '10001011110', '10111101000', '10111100010', '11110101000', '11110100010', '10111011110', '10111101110', '11101011110', '11110101110', '11010000100', '11010010000', '11010011100'];   // Code 128 (patrones de módulos)
const c128Mod = s => { let v = [104], t = 104; for (let i = 0; i < s.length; i++) { const x = s.charCodeAt(i) - 32; v.push(x); t += x * (i + 1); } v.push(t % 103); return v.map(x => C128[x]).join('') + '1100011101011'; };
const c128Svg = s => { const m = c128Mod(s); let d = '', i = 0; while (i < m.length) { if (m[i] === '1') { let j = i; while (m[j] === '1') j++; d += 'M' + i + ' 0h' + (j - i) + 'v1h-' + (j - i) + 'z'; i = j; } else i++; } return `<svg viewBox="0 0 ${m.length} 1" preserveAspectRatio="none"><path d="${d}"/></svg>`; };
/* v9.44: cada edificio/zona tiene su color (tono) y cada ubicación dentro de él alterna 3 matices, así dos aulas seguidas nunca se ven iguales */
const ET_HUE = [215, 140, 280, 25, 185, 345, 95, 320, 245, 12];
const ET_LUZ = [24, 36, 46];
const etqColor = (hue, i) => `hsl(${hue} 64% ${ET_LUZ[i % ET_LUZ.length]}%)`;
const ETQ_CSS = `.ls{font-family:Arial,Helvetica,sans-serif;color:#111}
.ls .pg{page-break-after:always;width:200mm;height:263mm;position:relative;overflow:hidden}.ls .pg:last-child{page-break-after:auto}
.ls .h{display:flex;border:.35mm solid var(--c);border-radius:2mm;overflow:hidden;height:16mm;margin-bottom:3mm}
.ls .h .e{background:var(--c);color:#fff;padding:1.5mm 4mm;display:flex;flex-direction:column;justify-content:center;min-width:42mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ls .h .e small{font-size:6pt;opacity:.85;letter-spacing:.06em}.ls .h .e b{font-size:12pt;letter-spacing:.02em}
.ls .h .f{flex:1;padding:1mm 4mm;display:flex;flex-direction:column;justify-content:center;min-width:0}.ls .h .f b{font-size:10pt}.ls .h .f span{font-size:7pt;color:#444}
.ls .h .p{padding:1mm 4mm;text-align:right;border-left:.2mm solid #bbb;display:flex;flex-direction:column;justify-content:center}.ls .h .p b{font-size:10pt}.ls .h .p span{font-size:6.8pt;color:#444}
.ls .g{display:grid;grid-template-columns:repeat(3,64mm);gap:2.5mm 3mm;align-content:start}
.ls .u{grid-column:1/-1;height:6mm;background:var(--c);color:#fff;border-radius:1.2mm;display:flex;align-items:center;gap:3mm;padding:0 3mm;font-size:7pt;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ls .u b{font-size:10.5pt;letter-spacing:.02em}.ls .u span{opacity:.85}.ls .u i{margin-left:auto;font-style:normal;opacity:.85}
.ls .l{width:64mm;height:27mm;border:.25mm dashed #888;border-radius:2.2mm;display:flex;overflow:hidden}
.ls .l .b{width:5mm;background:var(--c);color:#fff;display:flex;align-items:center;justify-content:center;flex:none;-webkit-print-color-adjust:exact;print-color-adjust:exact}.ls .l .b span{writing-mode:vertical-rl;transform:rotate(180deg);font:bold 6.5pt 'Courier New',monospace;letter-spacing:.12em}
.ls .l .d{flex:1;padding:1.2mm 2mm 1mm;display:flex;flex-direction:column;min-width:0}
.ls .l .i{font-size:4.6pt;font-weight:bold;letter-spacing:.02em;text-align:center;color:var(--c);white-space:nowrap;overflow:hidden}.ls .l .i em{font-style:normal;font-size:5.6pt;color:#000}
.ls .l svg{width:100%;height:11mm;margin:.8mm 0;display:block}.ls .l .k{font:bold 11pt 'Courier New',monospace;text-align:center;line-height:1.05}
.ls .l .t{font-size:5.2pt;color:#333;text-align:center;margin-top:.7mm;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ls .l .t b{color:#000}
.ls .ft{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:space-between;font-size:6pt;color:#777;border-top:.2mm solid #ccc;padding-top:1mm}`;
/** Nombre y orden del edificio/zona de una ubicación (igual que Conteo): zonas por nombre, luego tipos de lugar. */
function etqEdif(n) {
  const l = X.loc[norm(n)] || {}, z = String(l.z || '').trim();
  if (z) return { n: z, o: 0, i: 0 };
  const k = CGRP_TIPO.findIndex(r => r[0].test(l.t || ''));
  return k < 0 ? { n: l.n ? 'Otras' : 'Fuera de la lista', o: 2, i: 0 } : { n: CGRP_TIPO[k][1], o: 1, i: k };
}
const etqLimpia = t => String(t || '').replace(/^🔒 ?/, '').trim();
const etqCmp = (a, b) => (a > b ? 1 : a < b ? -1 : 0);
/** Agrupa para la ventana de selección: [{edif, fams:[{k, blk, desc, items}]}]. */
function etqGrupos(L) {
  const E = new Map();
  L.filter(c => c.B).forEach(c => {
    const e = etqEdif(c.E), g = E.get(e.n) || E.set(e.n, Object.assign({ fams: new Map() }, e)).get(e.n), blk = String(c.D || ''), desc = etqLimpia(c.C), k = blk + (/99$/.test(blk) ? '|' + desc : '');
    const f = g.fams.get(k) || g.fams.set(k, { k, blk, desc, items: [] }).get(k); f.items.push(c);
  });
  return [...E.values()].sort((a, b) => a.o - b.o || (a.o === 0 ? a.n.localeCompare(b.n, 'es', { numeric: true }) : a.i - b.i)).map(g => ({ edif: g.n, fams: [...g.fams.values()].sort((a, b) => String(a.blk).localeCompare(String(b.blk), 'es', { numeric: true }) || a.desc.localeCompare(b.desc, 'es')).map(f => (f.items.sort((a, b) => etqCmp(a.B, b.B)), f)) }));
}
/** Orden de impresión dentro de un edificio: por ubicación, y en cada ubicación por familia y código. */
const etqOrden = items => items.slice().sort((a, b) => String(a.E).localeCompare(String(b.E), 'es', { numeric: true }) || String(a.D).localeCompare(String(b.D), 'es', { numeric: true }) || etqCmp(a.B, b.B));
const ET_H = { fila: 29.5, cint: 8.5, util: 240 };   // mm: fila de etiquetas, cintillo de ubicación, alto útil de la hoja
/** Reparte las etiquetas de un edificio en hojas, de corrido: cada ubicación lleva su cintillo (y se repite si continúa en otra hoja). */
function etqPaginar(items) {
  const L = etqOrden(items), cnt = {}, fam = {};
  L.forEach(c => { cnt[c.E] = (cnt[c.E] || 0) + 1; (fam[c.E] = fam[c.E] || new Set()).add(c.D); });
  const filas = []; let ub = null, cur = null;
  L.forEach(c => { if (c.E !== ub) { ub = c.E; cur = null; filas.push({ t: 'u', u: ub }); } if (!cur || cur.l.length === 3) { cur = { t: 'l', u: ub, l: [] }; filas.push(cur); } cur.l.push(c); });
  const pages = []; let pg = null, used = 0, last = null;
  const nueva = () => { pg = { filas: [], n: 0 }; pages.push(pg); used = 0; last = null; };
  const meter = (f, h) => { pg.filas.push(f); used += h; if (f.t === 'l') pg.n += f.l.length; };
  nueva();
  filas.forEach((f, i) => {
    if (f.t === 'u') {
      const sig = filas[i + 1];   // el cintillo nunca se queda solo al final de la hoja
      if (used + ET_H.cint + ET_H.fila > ET_H.util + 0.01) nueva();
      meter({ t: 'u', u: f.u, c: cnt[f.u], f: [...fam[f.u]].sort(), cont: false }, ET_H.cint); last = f.u;
    } else {
      if (used + ET_H.fila > ET_H.util + 0.01) { nueva(); }
      if (last !== f.u) { meter({ t: 'u', u: f.u, c: cnt[f.u], f: [...fam[f.u]].sort(), cont: true }, ET_H.cint); last = f.u; }
      meter(f, ET_H.fila);
    }
  });
  return pages.filter(p => p.n);
}
const etqHojas = G => G.reduce((a, g) => a + etqPaginar(g.fams.flatMap(f => f.items)).length, 0);
async function printLabels(L) {
  if (!L.length) return;
  const G = etqGrupos(L), nombre = esc(BASE.cfg.nombre || ''), anio = esc(String((BASE.cfg.periodo || '').match(/\d{4}/) || new Date().getFullYear()));
  const hojas = []; let hechas = 0, np = 0;
  // el color depende del lugar que ocupa el edificio/ubicación en la lista completa, no de lo que se marque para imprimir
  const GF = etqGrupos(etqLista()), HUE = new Map(GF.map((x, i) => [x.edif, ET_HUE[i % ET_HUE.length]])), UB = new Map();
  GF.forEach(x => { const m = new Map(); etqOrden(x.fams.flatMap(f => f.items)).forEach(c => { if (!m.has(c.E)) m.set(c.E, m.size); }); UB.set(x.edif, m); });
  setSync('busy', 'Preparando etiquetas…');
  for (const g of G) {
    const hue = HUE.has(g.edif) ? HUE.get(g.edif) : ET_HUE[G.indexOf(g) % ET_HUE.length], ubm = UB.get(g.edif) || new Map(), colU = u => etqColor(hue, ubm.has(u) ? ubm.get(u) : 0);
    const items = g.fams.flatMap(f => f.items), P = etqPaginar(items);
    for (let h = 0; h < P.length; h++) {
      const pg = P[h], us = [...new Set(pg.filas.filter(x => x.t === 'u').map(x => x.u))], uT = us.length > 1 ? `${us[0]} → ${us[us.length - 1]}` : us[0];
      const cuerpo = pg.filas.map(f => {
        if (f.t === 'u') return `<div class="u" style="--c:${colU(f.u)}"><b>${esc(f.u)}</b><span>${esc(g.edif)}${f.cont ? ' · continúa' : ''}</span><i>${fmtN(f.c)} etiquetas · familias ${f.f.map(esc).join(' · ')}</i></div>`;
        return f.l.map(c => { const col = colU(c.E);
          return `<div class="l" style="--c:${col}"><div class="b"><span>${esc(c.D)}</span></div><div class="d"><div class="i">${nombre} · <em>${anio}</em></div>${c128Svg(c.B)}<div class="k">${esc(c.B)}</div><div class="t">${esc(etqLimpia(c.C))} · <b>${esc(c.E)}</b></div></div></div>`; }).join('');
      }).join('');
      hojas.push(`<div class="pg"><div class="h" style="--c:${etqColor(hue, 0)}"><div class="e"><small>INVENTARIO ${anio}</small><b>${esc(g.edif.toUpperCase())}</b></div>
        <div class="f"><b>Ubicaciones: ${esc(uT)}</b><span>${fmtN(pg.n)} etiquetas en esta hoja</span></div>
        <div class="p"><b>Hoja ${h + 1} de ${P.length}</b><span>${fmtN(items.length)} etiquetas del edificio</span></div></div>
        <div class="g">${cuerpo}</div>
        <div class="ft"><span>${nombre} · ${anio} · Etiquetas para troquel · 64 × 27 mm · 3 × 8 · carta</span><span>${esc(g.edif)} › Hoja ${h + 1}/${P.length}</span></div></div>`);
      hechas += pg.n;
      if (++np % 8 === 0) { setSync('busy', `Preparando etiquetas… ${Math.round(hechas * 100 / L.length)}%`); await new Promise(r => setTimeout(r, 0)); }
    }
  }
  const doc = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Etiquetas</title><style>@page{size:letter;margin:8mm}html,body{margin:0}${ETQ_CSS}</style></head><body><div class="ls">${hojas.join('')}</div></body></html>`;
  // se imprime desde un marco aparte con solo las etiquetas: así el navegador no maquetea toda la aplicación
  const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(fr);
  try { const d = fr.contentDocument; d.open(); d.write(doc); d.close(); }
  catch (e) { fr.remove(); $('#pageStyle').textContent = '@page{size:letter;margin:8mm}'; $('#print').innerHTML = `<style>${ETQ_CSS}</style><div class="ls">${hojas.join('')}</div>`; setSync('ok', 'Listo'); setTimeout(() => window.print(), 350); return; }
  setSync('ok', `${fmtN(hojas.length)} hojas listas`);
  setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('No se pudo abrir la impresión', true); } setTimeout(() => fr.remove(), 120000); }, 300);
}
/** Ventana para imprimir por edificio y familia: se marcan las que se quieren y se ve cuántas hojas salen. */
UI.etq = UI.etq || { off: {}, conserva: false };
function etqLista() { return R.cod.filter(c => c.B && (UI.etq.conserva || c.R !== 'Conservado')); }
function etqModal() {
  const L = etqLista(), G = etqGrupos(L), off = UI.etq.off, key = (g, f) => g.edif + '|' + f.k;
  const selItems = g => g.fams.filter(f => !off[key(g, f)]).flatMap(f => f.items);
  const nEt = G.reduce((a, g) => a + selItems(g).length, 0), nH = G.reduce((a, g) => a + etqPaginar(selItems(g)).length, 0);
  modal(`<h2>🏷 Imprimir etiquetas por edificio y familia</h2>
    <p class="hint" style="margin:0 0 8px">Las etiquetas salen de corrido: cada edificio empieza en hoja nueva y dentro van por ubicación, cada una con su cintillo. Tamaño carta, 24 por hoja.</p>
    <label class="row hint" style="gap:6px;margin-bottom:8px"><input type="checkbox" data-ch="etqCons"${UI.etq.conserva ? ' checked' : ''}> Incluir también los bienes que conservan su etiqueta</label>
    <div style="max-height:52vh;overflow:auto;border:1px solid var(--sf2);border-radius:8px;padding:6px 10px">${G.map(g => {
      const hs = etqPaginar(selItems(g)).length, todas = g.fams.every(f => !off[key(g, f)]);
      return `<div class="row" style="gap:8px;margin-top:8px;font-weight:700"><input type="checkbox" data-ch="etqEd" data-e="${esc(g.edif)}"${todas ? ' checked' : ''}><span style="flex:1">${esc(g.edif)}</span><span class="hint" style="font-weight:400">${fmtN(selItems(g).length)} etiq · ${fmtN(hs)} hojas</span></div>` + g.fams.map(f => `<label class="row" style="gap:8px;padding-left:24px;font-size:13px"><input type="checkbox" data-ch="etqFam" data-e="${esc(g.edif)}" data-k="${esc(f.k)}"${off[key(g, f)] ? '' : ' checked'}><b class="mono" style="min-width:42px">${esc(f.blk)}</b><span style="flex:1">${esc(f.desc)}</span><span class="hint">${fmtN(f.items.length)} etiq</span></label>`).join('');
    }).join('') || '<div class="hint">No hay etiquetas por imprimir.</div>'}</div>
    <div class="acts"><button class="btn" data-close type="button">Cerrar</button><button class="btn pri" type="button" data-act="etqImp"${nEt ? '' : ' disabled'}>🖨 Imprimir ${fmtN(nEt)} etiquetas · ${fmtN(nH)} hojas</button></div>`);
}
INP.etqCons = el => { UI.etq.conserva = el.checked; etqModal(); };
INP.etqEd = el => { const G = etqGrupos(etqLista()).find(g => g.edif === el.dataset.e); if (G) G.fams.forEach(f => { const k = G.edif + '|' + f.k; if (el.checked) delete UI.etq.off[k]; else UI.etq.off[k] = 1; }); etqModal(); };
INP.etqFam = el => { const k = el.dataset.e + '|' + el.dataset.k; if (el.checked) delete UI.etq.off[k]; else UI.etq.off[k] = 1; etqModal(); };
ACT.etqModal = () => etqModal();
ACT.etqImp = () => { const G = etqGrupos(etqLista()), off = UI.etq.off, keep = []; G.forEach(g => g.fams.forEach(f => { if (!off[g.edif + '|' + f.k]) keep.push(...f.items); })); closeModal(); printLabels(keep); };
