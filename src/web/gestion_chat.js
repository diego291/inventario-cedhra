/* ---------- Chat del equipo (mismo canal que en Captura) ---------- */
const GCH = { msgs: [], del: new Set(), last: 0, mas: false, loaded: false, files: [], sending: false, busy: false, env: null, v: '', act: Date.now() };
const gchSeenKey = () => 'chatSeen:' + (ME ? ME.id : '');
const gchDia = t => { const d = new Date(t), h = new Date(), a = new Date(h.getFullYear(), h.getMonth(), h.getDate() - 1), f = x => x.toDateString(); return f(d) === f(h) ? 'Hoy' : f(d) === f(a) ? 'Ayer' : d.toLocaleDateString('es-SV', { weekday: 'long', day: 'numeric', month: 'long' }); };
const gchHora = t => new Date(t).toLocaleTimeString('es-SV', { hour: '2-digit', minute: '2-digit' });
const gchTxt = x => esc(x).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
function gchNoLeidos() { if (MOD === 'chat') return 0; const seen = LS.get(gchSeenKey(), 0); return GCH.msgs.filter(m => m.t > seen && ME && m.pid !== ME.id && !GCH.del.has(m.id)).length; }
function gchBadge() {
  const n = gchNoLeidos(), t = n > 99 ? '99+' : n;
  [$('#nChat'), $('#gchHB')].forEach(b => { if (b) { b.hidden = !n; b.textContent = t; } });
}
function gchVisto() { if (GCH.last) LS.set(gchSeenKey(), GCH.last); gchBadge(); }
function gchDibujar(abajo) {
  const box = $('#gchL'); if (!box) return;
  const cerca = box.scrollHeight - box.scrollTop - box.clientHeight < 120;
  let dia = '', h = [];
  if (GCH.mas) h.push('<button type="button" class="btn sm" data-act="gchMas" style="align-self:center">Ver mensajes anteriores</button>');
  const L = GCH.msgs.filter(m => !GCH.del.has(m.id));
  if (!L.length && !GCH.env) h.push(`<div class="hint" style="text-align:center;margin:20px">${GCH.loaded ? 'Todavía no hay mensajes. Escriba el primero.' : 'Cargando…'}</div>`);
  const una = (m, env) => { const me = ME && m.pid === ME.id;
    return `<div class="gch-m${me ? ' me' : ''}${env ? ' env' : ''}">${me ? '' : `<b>${esc(m.p)} <i>· ${esc(m.rol || '')}</i></b>`}${m.x ? gchTxt(m.x) : ''}${(m.f || []).map(id => `<img class="gch-i" data-fid="${esc(id)}" data-act="gchFoto" alt="foto">`).join('')}<small><span>${env ? '⏳ enviando…' : gchHora(m.t)}</span>${!env && (me || (ME.lvl || 1) >= 2) ? `<button type="button" data-act="gchDel" data-id="${esc(m.id)}" title="Borrar">🗑</button>` : ''}</small></div>`; };
  L.forEach(m => { const d = gchDia(m.t); if (d !== dia) { dia = d; h.push(`<div class="gch-d">${esc(d)}</div>`); } h.push(una(m, false)); });
  if (GCH.env) h.push(una(GCH.env, true));
  box.innerHTML = h.join(''); cargarFotos(box);
  if (abajo || cerca) box.scrollTop = box.scrollHeight;
}
async function gchCargar() {
  if (GCH.busy || !ME) return; GCH.busy = true;
  try {
    const ini = !GCH.loaded, r = await api('api_chat_list', ini ? 0 : GCH.last, 0); GCH.v = r.v || '';
    r.del.forEach(id => GCH.del.add(id));
    const ya = new Set(GCH.msgs.map(m => m.id)), nuevos = r.msgs.filter(m => !ya.has(m.id));
    if (ini) { GCH.msgs = r.msgs; GCH.mas = r.mas; GCH.loaded = true; if (!LS.get(gchSeenKey(), 0) && r.msgs.length) LS.set(gchSeenKey(), r.msgs[r.msgs.length - 1].t); }
    else GCH.msgs = GCH.msgs.concat(nuevos);
    if (GCH.msgs.length) GCH.last = Math.max(GCH.last, GCH.msgs[GCH.msgs.length - 1].t);
    const ajenos = nuevos.filter(m => ME && m.pid !== ME.id && !GCH.del.has(m.id));
    if (ajenos.length) GCH.act = Date.now();
    if (!ini && ajenos.length && MOD !== 'chat') { const m = ajenos[ajenos.length - 1]; toast('💬 ' + (m.p || '').split(' ')[0] + ': ' + (m.x ? m.x.slice(0, 60) : '📷 foto')); }
    if (MOD === 'chat') { gchDibujar(ini || !!ajenos.length); gchVisto(); } else gchBadge();
  } catch (e) { if (!GCH.loaded && MOD === 'chat' && $('#gchL')) $('#gchL').innerHTML = `<div class="hint" style="margin:20px">${esc(errMsg(e))}</div>`; }
  finally { GCH.busy = false; }
}
function gchPrev() {
  const p = $('#gchP'); if (!p) return; p.hidden = !GCH.files.length;
  p.innerHTML = GCH.files.map((f, i) => `<div><img src="${esc(f.url)}" alt="foto"><button type="button" data-act="gchQuitar" data-i="${i}" aria-label="Quitar">✕</button></div>`).join('');
}
async function gchEnviar() {
  if (GCH.sending) return;
  const tx = $('#gchT'), texto = tx.value.trim(), fotos = GCH.files.slice();
  if (!texto && !fotos.length) return;
  GCH.sending = true; $('#gchS').disabled = true;
  GCH.act = Date.now();
  const rid = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  GCH.env = { id: rid, t: Date.now(), pid: ME.id, p: ME.nombre, rol: ME.rol, x: texto, f: [] };
  tx.value = ''; GCH.files = []; gchPrev(); gchDibujar(true);
  try {
    const ids = []; for (const f of fotos) { const r = await api('api_chat_foto', f.data, 'chat.jpg'); ids.push(r.id); }
    const r = await api('api_chat_send', rid, texto, ids);
    GCH.env = null; if (!GCH.msgs.some(m => m.id === r.msg.id)) GCH.msgs.push(r.msg); GCH.last = Math.max(GCH.last, r.msg.t); gchDibujar(true); gchVisto();
  } catch (e) {
    GCH.env = null; const t2 = $('#gchT'); if (t2) t2.value = texto; GCH.files = fotos; gchPrev(); gchDibujar(true); toast('No se envió: ' + errMsg(e), true);
  } finally { GCH.sending = false; const s = $('#gchS'); if (s) s.disabled = false; }
}
/** Reduce la foto a JPEG de máx. 1600 px antes de subirla. */
function gchJpeg(file) {
  return new Promise((ok, no) => {
    const url = URL.createObjectURL(file), im = new Image();
    im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.82)); };
    im.onerror = () => { URL.revokeObjectURL(url); no(new Error('No se pudo leer la imagen')); };
    im.src = url;
  });
}
MODS.chat = {
  extra() { return ''; },
  html() {
    return `<div class="gch"><div class="gch-l" id="gchL" aria-live="polite"></div><div class="gch-p" id="gchP" hidden></div>
      <div class="gch-f"><label class="btn" style="cursor:pointer" title="Adjuntar fotos">📷<input type="file" accept="image/*" multiple hidden data-ch="gchFile"></label><textarea id="gchT" rows="1" maxlength="1000" placeholder="Escriba un mensaje para el equipo… (Enter envía, Mayús+Enter salto de línea)"></textarea><button class="btn pri" id="gchS" type="button" data-act="gchEnviar">Enviar</button></div></div>`;
  },
  after() {
    GCH.act = Date.now(); gchDibujar(true); gchVisto(); gchPrev(); gchCargar().then(() => { const b = $('#gchL'); if (b) b.scrollTop = b.scrollHeight; });
    const t = $('#gchT'); if (t) { t.addEventListener('input', () => { GCH.act = Date.now(); t.style.height = 'auto'; t.style.height = Math.min(130, t.scrollHeight) + 'px'; }); t.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); gchEnviar(); } }); t.focus(); }
  },
};
Object.assign(ACT, {
  gchEnviar: () => gchEnviar(),
  gchQuitar: b => { GCH.files.splice(+b.dataset.i, 1); gchPrev(); },
  gchMas: async b => { b.disabled = true; try { const r = await api('api_chat_list', 0, GCH.msgs[0] ? GCH.msgs[0].t : 0); r.del.forEach(id => GCH.del.add(id)); GCH.msgs = r.msgs.concat(GCH.msgs); GCH.mas = r.mas; const l = $('#gchL'), h0 = l.scrollHeight; gchDibujar(false); l.scrollTop = l.scrollHeight - h0; } catch (e) { toast(errMsg(e), true); b.disabled = false; } },
  gchDel: async b => {
    if (b.dataset.armed !== '1') { b.dataset.armed = '1'; const t = b.textContent; b.textContent = '¿Borrar? Toque otra vez'; setTimeout(() => { if (b.isConnected) { b.dataset.armed = ''; b.textContent = t; } }, 4000); return; }
    try { await api('api_chat_del', b.dataset.id); GCH.del.add(b.dataset.id); gchDibujar(false); gchBadge(); } catch (e) { toast(errMsg(e), true); }
  },
  gchFoto: async img => { const id = img.dataset.fid; modal(`<h2>Foto</h2><div style="text-align:center"><img id="gchBig" alt="foto" style="max-width:100%;max-height:75vh;border-radius:8px"></div><div class="acts"><button class="btn" data-close type="button">Cerrar</button></div>`); try { if (FOTO[id] === undefined) FOTO[id] = await api('api_g_foto', id); if (FOTO[id] && $('#gchBig')) $('#gchBig').src = FOTO[id]; } catch (e) {} },
});
INP.gchFile = async el => {
  const fs = [...el.files]; el.value = '';
  for (const f of fs) { if (GCH.files.length >= 6) { toast('Máximo 6 fotos por mensaje.', true); break; } try { const data = await gchJpeg(f); GCH.files.push({ data, url: data }); } catch (e) { toast(errMsg(e), true); } }
  gchPrev();
};
/* Casi tiempo real: una consulta mínima (solo pregunta si hubo cambios) cada 2,5 s mientras se conversa; más espaciada si no hay movimiento */
function gchEspera() {
  if (!D || !ME || document.visibilityState !== 'visible') return 15000;
  if (MOD !== 'chat') return 40000;
  const q = Date.now() - GCH.act; return q < 120000 ? 2500 : q < 600000 ? 6000 : 15000;
}
async function gchRefrescar() {
  if (!D || !ME || GCH.busy || GCH.sending || ($('#app') && $('#app').hidden)) return;
  if (!GCH.loaded) return gchCargar();
  try { const p = await api('api_chat_ping', GCH.v); if (p.cambio) await gchCargar(); else GCH.v = p.v; } catch (e) {}
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') gchRefrescar(); });
(async function gchBucle() { try { await gchRefrescar(); } catch (e) {} setTimeout(gchBucle, gchEspera()); })();
