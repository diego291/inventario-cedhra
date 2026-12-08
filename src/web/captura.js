
(() => {
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
const LS = { get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}}, set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}} };
const today = () => { const d=new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const money = v => v==null||v==='' ? '' : '$'+Number(v).toLocaleString('es-SV',{minimumFractionDigits:2,maximumFractionDigits:2});
const rawRun = (fn, ...a) => new Promise((res, rej) => {
  if(!(window.google && google.script && google.script.run)) return rej({message:'Sin conexión con Google'});
  let done=false; const to=setTimeout(()=>{ if(!done){ done=true; rej({message:'El servidor no respondió en 60 s ('+fn+'). Si tiene varias cuentas de Google abiertas, use una ventana de incógnito con una sola.'}); } }, 60000);
  google.script.run.withSuccessHandler(v=>{ if(done) return; done=true; clearTimeout(to); res(v); }).withFailureHandler(e=>{ if(done) return; done=true; clearTimeout(to); rej(e); }).rpc(fn, a);
});
const errMsg = e => (e && e.message) ? e.message.replace(/^(Exception|Error):\s*/,'').replace(/^.*(AUTH|VAL)\|/,'') : 'Error de conexión';
/* ---------- sesión ---------- */
let TOKEN = LS.get('tok',''), ME = null, MINEDEL = [], ADM = null;
const DEV = (()=>{ let d=LS.get('dev',''); if(!/^[A-Za-z0-9]{20,}$/.test(d)){ const a='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'; d=''; const r=new Uint8Array(24); (window.crypto||{}).getRandomValues ? crypto.getRandomValues(r) : r.forEach((_,i)=>r[i]=Math.random()*255); r.forEach(x=>d+=a[x%a.length]); LS.set('dev',d); } return d; })();
const DEVNAME = (()=>{ const u=navigator.userAgent||''; const os=/iPad/.test(u)?'iPad':/iPhone/.test(u)?'iPhone':/Android/.test(u)?(/Mobile/.test(u)?'Celular Android':'Tablet Android'):/Windows/.test(u)?'Computadora Windows':/Mac OS/.test(u)?'Mac':/Linux/.test(u)?'Linux':'Dispositivo'; const br=/Edg\//.test(u)?'Edge':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Navegador'; return os+' · '+br; })();
const isAuthErr = e => !!(e && e.message && /AUTH\|/.test(e.message));
const run = (fn, ...a) => {
  const args = (fn.indexOf('api_')===0 && fn!=='api_login') ? [TOKEN, ...a] : a;
  return rawRun(fn, ...args).catch(e=>{ if(isAuthErr(e)) onAuthFail(errMsg(e)); throw e; });
};
let toastT;
function toast(m, actLabel, act){
  $('#toastTxt').textContent=m; const b=$('#toastBtn');
  if(actLabel){ b.textContent=actLabel; b.hidden=false; b.onclick=()=>{ $('#toast').hidden=true; act(); }; } else b.hidden=true;
  $('#toast').hidden=false; clearTimeout(toastT); toastT=setTimeout(()=>$('#toast').hidden=true, actLabel?7000:2600);
}

let REF=null; const CAT=new Map(), CATL=[], INV=new Map(), SER=new Map(), INVBYUB=new Map(), INVBLK=new Map(), INVLIST=new Map();
let LOCS=[], STATE={}, VER=null, online=navigator.onLine!==false, busy=0, REVS=[];
const ROWS=new Map(); let SINCE=0, FULLVER=null, LOCVER=null, syncing=false, OUTBOX=[], REJ=[];
let editingId=null, chosen=null, formFotos=[], uploads=0;
const PREV={}; // id -> dataURL local (vista previa inmediata)

const slug = u => 'u-' + norm(u).replace(/[^A-Z0-9]+/g,'-').replace(/^-|-$/g,'');
const rowsOf = s => { const o=(STATE[s]&&STATE[s].items)||{}; return Object.values(o); };
const allRows = () => { const out=[]; Object.keys(STATE).forEach(s=>rowsOf(s).forEach(r=>out.push({...r,slug:s}))); return out; };
const curUbic = () => { const v=$('#selUbic').value; return v==='__new'?'':v; };
const qty = r => (+r.b||0)+(+r.r||0)+(+r.m||0);
const bienDesc = r => r.blk ? ((CAT.get(r.blk)||{}).d || '(bloque '+r.blk+' fuera de catálogo)') : (r.desc||'');
function setSync(state, txt){ $('#dot').className='dot '+state; $('#syncTxt').textContent=txt; }

/* ---------- imágenes de Drive (miniatura directa; si no carga, la pide al script) ---------- */
const IMGCACHE={};
const driveSrc = (id, w) => PREV[id] || IMGCACHE[id] || (String(id).startsWith('local:') ? 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' : `https://drive.google.com/thumbnail?id=${encodeURIComponent(id)}&sz=w${w||600}`);
const imgTag = (id, cls, w, alt) => `<img class="${cls||''}" data-fid="${esc(id)}" src="${esc(driveSrc(id,w))}" alt="${esc(alt||'')}" loading="lazy">`;
document.addEventListener('error', e => {
  const im=e.target; if(!(im instanceof HTMLImageElement) || !im.dataset.fid || im.dataset.fb) return;
  const id=im.dataset.fid; if(String(id).startsWith('local:')) return;
  im.dataset.fb='1';
  if(IMGCACHE[id]){ im.src=IMGCACHE[id]; return; }
  run('api_getImage', id).then(u=>{ IMGCACHE[id]=u; $$(`img[data-fid="${CSS.escape(id)}"]`).forEach(x=>x.src=u); }).catch(()=>{ im.alt='Sin imagen'; im.style.opacity=.3; });
}, true);

/* ---------- ubicaciones ---------- */
function allUbic(){
  const list=LOCS.map(l=>({...l}));
  const seen=new Set(list.map(u=>norm(u.n)));
  Object.values(STATE).forEach(d=>{ if(!seen.has(norm(d.ubic))){ seen.add(norm(d.ubic)); list.push({n:d.ubic,t:'',z:'',a:true,huerfana:true,i:9000}); } });
  return list;
}
function fillUbicSelect(){
  const sel=$('#selUbic'), cur=sel.value&&sel.value!=='__new'?sel.value:LS.get('ubic','');
  const groups={}, gname=u=>u.huerfana?'Con registros pero sin fila en UBICACIONES':u.nueva?'Agregadas durante el conteo':u.a?(u.t||'Otras'):'No marcadas como activas';
  allUbic().forEach(u=>{ const g=gname(u); (groups[g]=groups[g]||[]).push(u); });
  const rank=g=>g.startsWith('Agregadas')?1:g.startsWith('No marcadas')?2:g.startsWith('Con registros')?3:0;
  const order=Object.keys(groups).sort((a,b)=>rank(a)-rank(b));
  sel.innerHTML='<option value="">— Elija ubicación —</option>'+order.map(g=>`<optgroup label="${esc(g)}">${groups[g].map(u=>`<option value="${esc(u.n)}">${esc(u.n)}${u.z?' · '+esc(u.z):''}</option>`).join('')}</optgroup>`).join('')+'<option value="__new">＋ Ubicación no contemplada…</option>';
  if([...sel.options].some(o=>o.value===cur)) sel.value=cur;
}
async function addLoc(){
  const n=$('#nlNombre').value.trim().toUpperCase(), msg=$('#nlMsg');
  if(n.length<2){ msg.textContent='Escriba el nombre.'; return; }
  const ex=allUbic().find(u=>norm(u.n)===norm(n));
  if(ex){ $('#selUbic').value=ex.n; LS.set('ubic',ex.n); $('#newLoc').hidden=true; renderAll(); toast('Esa ubicación ya existía; quedó seleccionada'); return; }
  const o={n,t:$('#nlTipo').value,z:$('#nlZona').value.trim(),nota:$('#nlNota').value.trim()};
  LOCS.push({n, t:o.t, z:o.z, r:'', a:true, nueva:true, motivo:o.nota, por:ME.nombre, nota:'', cerrada:false, fotos:[], i:LOCS.length});
  enqueue('api_addLoc',[o],'','Ubicación '+n);
  saveCache(); rebuild(); fillUbicSelect();
  $('#selUbic').value=n; LS.set('ubic',n);
  ['#nlNombre','#nlZona','#nlNota'].forEach(x=>$(x).value=''); $('#newLoc').hidden=true; msg.textContent='';
  renderAll(); toast('Ubicación agregada');
}

/* ---------- datos ---------- */
function loadRef(R){
  REF=R; CAT.clear(); CATL.length=0; INV.clear(); SER.clear(); INVBYUB.clear(); INVBYUB.clear(); INVBLK.clear(); INVLIST.clear();
  $('#catGrid').innerHTML='';
  REF.cat.forEach(([c,d,r,img,def,ras,noc,reg,med,pre,ale])=>{ const x={c,d,r,img,def,ras,noc,reg,med,pre,ale}; CAT.set(c,x); CATL.push({...x,k:norm(c+' '+d+' '+r)}); });
  const serCount=new Map();
  REF.inv.forEach(([code,desc,marca,modelo,serie,fecha,ub,valor,extra])=>{
    const rec={code,desc,marca,modelo,serie,fecha,ub,valor,extra:!!extra,blk:(code.split('-')[1]||'')};
    INV.set(norm(code),rec);
    INVBLK.set(rec.blk,(INVBLK.get(rec.blk)||0)+1);
    if(!INVLIST.has(rec.blk)) INVLIST.set(rec.blk,[]); INVLIST.get(rec.blk).push(rec);
    if(serie){ const k=norm(serie); serCount.set(k,(serCount.get(k)||0)+1); SER.set(k,rec); }
    const u=norm(ub); if(!INVBYUB.has(u)) INVBYUB.set(u,[]); INVBYUB.get(u).push(rec);
  });
  serCount.forEach((n,k)=>{ if(n>1) SER.set(k,'DUP'); });
  INVLIST.forEach(l=>l.sort((a,b)=>a.code<b.code?-1:a.code>b.code?1:0));
  SGIDX=[]; [...INVLIST.keys()].sort().forEach(b=>INVLIST.get(b).forEach(r=>{ const c=CAT.get(b); r.k=norm([r.code,r.desc,r.marca,r.modelo,r.serie,r.ub,c?c.r:''].join(' ')); SGIDX.push(r); }));
  $('#hdrInst').textContent = (REF.periodo||'Conteo físico') + ' · ' + (REF.nombre||'');
  if(R.me) setMe(R.me);
  $('#selInst').innerHTML = REF.insts.map((c,i)=>`<option value="${i?esc(c):''}">${esc(c)}${i?'':' (principal)'}</option>`).join('');
  $('#nlTipo').innerHTML = (REF.tipos.length?REF.tipos:['Aula','Oficina / Administrativo','Bodega']).map(t=>`<option>${esc(t)}</option>`).join('');
  $('#inFecha').value = today();
}
/* ================= MOTOR DE DATOS: caché local + cola de envío ================= */
const isValErr = e => !!(e && e.message && /VAL\|/.test(e.message));
const cacheKey = () => 'cache:'+(ME?ME.id:'');
function rebuild(){
  const n={};
  LOCS.forEach(l=>{ n[slug(l.n)]={ubic:l.n, cerrada:l.cerrada, enRev:!!l.enRev, rev:l.rev||null, nota:l.nota, nueva:l.nueva, fotos:l.fotos||[], items:{}}; });
  MINEDEL=[];
  ROWS.forEach(r=>{
    if(r.del){ if(!r.gone) MINEDEL.push({id:r.id, ubic:r.ubic, blk:r.blk, desc:r.desc, cant:qty(r), del:r.del, cont:r.cont, creado:r.creado, uid:r.uid}); return; }
    const s=slug(r.ubic); if(!n[s]) n[s]={ubic:r.ubic,items:{},fotos:[]}; n[s].items[r.id]=r;
  });
  STATE=n;
}
function refreshUI(){ rebuild(); fillUbicSelect(); renderAll(); updEtq(); updSerie(); updFotoNext(); updSyncUI(); revNotices(); }
let saveCacheT=null;
function saveCache(){
  clearTimeout(saveCacheT);
  saveCacheT=setTimeout(()=>{ try{ localStorage.setItem(cacheKey(), JSON.stringify({since:SINCE, ver:VER, fullVer:FULLVER, locVer:LOCVER, locs:LOCS, rows:[...ROWS.values()]})); }catch(e){} }, 400);
}
function loadCache(){
  try{ const c=JSON.parse(localStorage.getItem(cacheKey())||'null'); if(!c) return false;
    ROWS.clear(); (c.rows||[]).forEach(r=>ROWS.set(r.id,r)); LOCS=c.locs||[]; SINCE=c.since||0; VER=c.ver||null; FULLVER=c.fullVer||null; LOCVER=c.locVer||null; return true;
  }catch(e){ return false; }
}
const pendingIds = () => new Set(OUTBOX.map(o=>o.rid).filter(Boolean));
function applyDelta(st){
  if(!st) return;
  if(st.me) setMe(st.me);
  if(st.same){ return; }
  const pend=pendingIds();
  if(st.full){ [...ROWS.keys()].forEach(id=>{ if(!pend.has(id)) ROWS.delete(id); }); }
  (st.rows||[]).forEach(r=>{ if(pend.has(r.id)) return; if(r.gone){ ROWS.delete(r.id); return; } ROWS.set(r.id, r); });
  if(st.locs) LOCS=st.locs;
  VER=st.ver; FULLVER=st.fullVer; LOCVER=st.locVer; SINCE=Math.max(0,(st.now||Date.now())-15000);
  saveCache(); refreshUI();
}
/* ---- cola de envío (se guarda en el teléfono) ---- */
function loadOutbox(){ OUTBOX=LS.get('outbox',[]); REJ=LS.get('rejected',[]); }
function saveOutbox(){ LS.set('outbox',OUTBOX); LS.set('rejected',REJ.slice(-20)); updSyncUI(); }
function enqueue(fn, args, rid, label){
  OUTBOX.push({q:Date.now().toString(36)+Math.random().toString(36).slice(2,6), fn, args, rid:rid||'', uid:ME?ME.id:'', label:label||'', t:Date.now()});
  saveOutbox(); setTimeout(sync, 50);
}
/* ---- fotos guardadas en el teléfono hasta poder subirlas ---- */
let IDB=null;
function idb(){ if(IDB) return IDB; IDB=new Promise((res)=>{ try{ const rq=indexedDB.open('conteo',1); rq.onupgradeneeded=()=>rq.result.createObjectStore('fotos'); rq.onsuccess=()=>res(rq.result); rq.onerror=()=>res(null); }catch(e){ res(null); } }); return IDB; }
const MEMFOTO={};
async function fotoPut(k,v){ MEMFOTO[k]=v; const d=await idb(); if(!d) return; await new Promise(r=>{ const t=d.transaction('fotos','readwrite'); t.objectStore('fotos').put(v,k); t.oncomplete=r; t.onerror=r; }); }
async function fotoGet(k){ if(MEMFOTO[k]) return MEMFOTO[k]; const d=await idb(); if(!d) return null; return new Promise(r=>{ const q=d.transaction('fotos').objectStore('fotos').get(k); q.onsuccess=()=>r(q.result||null); q.onerror=()=>r(null); }); }
async function fotoDel(k){ delete MEMFOTO[k]; const d=await idb(); if(!d) return; d.transaction('fotos','readwrite').objectStore('fotos').delete(k); }
async function loadLocalPreviews(){ for(const o of OUTBOX){ if(o.fn==='api_uploadPhoto'){ const v=await fotoGet(o.args[0]); if(v) PREV['local:'+o.args[0]]=v; } else if(o.fn==='api_rot_foto'){ const v=await fotoGet(o.args[1]); if(v) PREV['local:'+o.args[1]]=v; } } }
const PHOTOMAP = LS.get('photomap',{});
function mapFoto(f){ const m=/^local:(.+)$/.exec(String(f.id)); if(!m||!PHOTOMAP[m[1]]) return f; return {...f, id:PHOTOMAP[m[1]].id, n:PHOTOMAP[m[1]].n}; }
function resolveArgs(op){
  const a=JSON.parse(JSON.stringify(op.args));
  if(op.fn==='api_saveRow') a[0].fotos=(a[0].fotos||[]).map(mapFoto);
  if(op.fn==='api_setLoc' && a[1] && a[1].fotoAdd) a[1].fotoAdd=mapFoto(a[1].fotoAdd);
  return a;
}
function replaceLocalFoto(lid, real){
  ROWS.forEach(r=>{ if((r.fotos||[]).some(f=>f.id==='local:'+lid)){ r.fotos=r.fotos.map(f=>f.id==='local:'+lid?{...f,id:real.id,n:real.n}:f); } });
  formFotos=formFotos.map(f=>f.id==='local:'+lid?{...f,id:real.id,n:real.n}:f);
  LOCS.forEach(l=>{ l.fotos=(l.fotos||[]).map(f=>f.id==='local:'+lid?{...f,id:real.id,n:real.n}:f); });
}
const rawRunT = (ms, fn, ...a) => Promise.race([rawRun(fn, ...a), new Promise((_,rej)=>setTimeout(()=>rej({message:'Sin respuesta (señal débil)'}), ms))]);
async function flush(){
  while(true){
    const op=OUTBOX.find(o=>!o.uid || (ME && o.uid===ME.id));
    if(!op) return;
    try{
      if(op.fn==='api_uploadPhoto'){
        const lid=op.args[0], data=await fotoGet(lid);
        if(!data){ OUTBOX=OUTBOX.filter(o=>o!==op); saveOutbox(); continue; }
        const r=await rawRunT(90000, 'api_uploadPhoto', TOKEN, data.split(',')[1], op.args[1]);
        PHOTOMAP[lid]={id:r.id,n:r.n}; LS.set('photomap',PHOTOMAP); PREV[r.id]=data; replaceLocalFoto(lid, r); fotoDel(lid);
      } else if(op.fn==='api_rot_foto'){
        const lid=op.args[1], data=await fotoGet(lid);
        if(!data){ OUTBOX=OUTBOX.filter(o=>o!==op); saveOutbox(); continue; }
        const r=await rawRunT(90000, 'api_rot_foto', TOKEN, op.args[0], data.split(',')[1], op.args[2]);
        PREV[r.id]=data; fotoDel(lid); OUTBOX=OUTBOX.filter(o=>o!==op); saveOutbox(); rotAfterFoto(op.args[0]); continue;
      } else {
        await rawRunT(30000, op.fn, TOKEN, ...resolveArgs(op));
      }
      OUTBOX=OUTBOX.filter(o=>o!==op); saveOutbox();
      if(op.rid){ const r=ROWS.get(op.rid); if(r && !pendingIds().has(op.rid)){ delete r._p; } }
    }catch(e){
      if(isAuthErr(e)){ onAuthFail(errMsg(e)); throw e; }
      if(isValErr(e)){
        OUTBOX=OUTBOX.filter(o=>o!==op); REJ.push({t:Date.now(), label:op.label||op.fn, msg:errMsg(e)}); saveOutbox();
        FULLVER=null; showRejected(); continue;
      }
      throw e; // sin señal o error temporal: se reintenta después
    }
  }
}
function showRejected(){
  const b=$('#rejBanner'); if(!REJ.length){ b.hidden=true; return; }
  const last=REJ.slice(-3).reverse();
  b.hidden=false; b.innerHTML=`<b>No se pudo guardar:</b> ${last.map(r=>esc(r.label)+' — '+esc(r.msg)).join('<br>')}<br><button type="button" class="btn sm" id="rejOk">Entendido</button>`;
  $('#rejOk').onclick=()=>{ REJ=[]; saveOutbox(); b.hidden=true; };
}
function updSyncUI(){
  const mine=OUTBOX.filter(o=>!o.uid||(ME&&o.uid===ME.id)).length, others=OUTBOX.length-mine;
  const qb=$('#qBadge'); qb.hidden=!mine; qb.textContent=mine;
  if(!online) setSync('off','Sin señal');
  else if(syncing||mine) setSync('busy', mine?'Enviando…':'Actualizando…');
  else setSync('on','Al día '+new Date().toLocaleTimeString('es-SV',{hour:'2-digit',minute:'2-digit'}));
  const ob=$('#offBanner');
  if(!online && mine){ ob.hidden=false; ob.innerHTML=`<b>Sin señal.</b> ${mine} cambio${mine===1?'':'s'} guardado${mine===1?'':'s'} en este teléfono. Se enviarán solos al volver la conexión. <b>No cierre ni recargue esta página.</b>`; }
  else if(others){ ob.hidden=false; ob.textContent=`Hay ${others} registro(s) de otra persona pendientes en este teléfono: que esa persona entre con su código para enviarlos.`; }
  else ob.hidden=true;
}
async function sync(){
  if(syncing||!TOKEN||!ME) return;
  syncing=true; updSyncUI();
  if(ME.rol==='Rotulador'){   // quien solo rotula no usa el conteo: no se descarga el estado del conteo (pesado) ni su fallo marca «Sin señal»
    try{ await flush(); online=navigator.onLine!==false; if(ROT.pend&&ROT.pend.length) rotFlush(); }
    catch(e){ if(isAuthErr(e)) onAuthFail(errMsg(e)); else online=false; }
    finally{ syncing=false; updSyncUI(); }
    return;
  }
  try{
    await flush();
    const st=await rawRunT(30000, 'api_getState', TOKEN, {since:SINCE, ver:VER, fullVer:FULLVER, locVer:LOCVER});
    online=true; applyDelta(st);
    if(ME&&ME.lvl>=3&&!$('#tab-equipo').hidden) loadAdmin();
  }catch(e){
    if(isAuthErr(e)){ onAuthFail(errMsg(e)); }
    else online=false;
  }finally{ syncing=false; updSyncUI(); }
}
const waitsRev = () => !!ME && ((ME.lvl||1)>=2 || LOCS.some(l=>l.enRev && l.rev && l.rev.sol && l.rev.sol.uid===ME.id));
async function poll(){ if(document.hidden && !OUTBOX.length && !waitsRev()) return; return sync(); }
/* compatibilidad con llamadas antiguas */
async function call(fn, ...a){ enqueue(fn, a); }
function restoreLocal(id){
  const row=ROWS.get(id); if(row){ row.del=''; row._p=1; delete row.gone; }
  enqueue('api_restoreRow',[id], id, 'Restaurar registro');
  saveCache(); refreshUI(); toast('Registro restaurado');
}
function localSaveRow(p){
  const old=ROWS.get(p.id);
  const ref = old && old.ref && (ME.lvl||1)>=2 ? old.ref : null;
  ROWS.set(p.id, {...(old||{}), ...p, ref, uid: old?old.uid:ME.id, cont: old?old.cont:ME.nombre, creado: old?old.creado:p.creado, editadoPor: old&&old.uid!==ME.id?ME.nombre:(old?old.editadoPor:''), del:'', _p:1, ts:Date.now()});
  saveCache(); refreshUI();
}

/* ---------- nombre de fotos: UBICACION_BLOQUE_AAAAMMDD_NN(-TIPO).jpg ---------- */
const fileSafe = s => String(s||'').trim().replace(/\s+/g,'-').replace(/[\/\\:*?"<>|#%]+/g,'-').replace(/-+/g,'-');
function nextPhotoName(ubic, blk, fecha, tipo){
  const pre=`${fileSafe(ubic)}_${blk||'SINCAT'}_${(fecha||today()).replace(/-/g,'')}_`; let max=0;
  const take=n=>{ if(n&&n.startsWith(pre)){ const k=parseInt(n.slice(pre.length),10); if(k>max) max=k; } };
  allRows().forEach(r=>(r.fotos||[]).forEach(f=>take(f.n)));
  formFotos.forEach(f=>take(f.n));
  return pre+String(max+1).padStart(2,'0')+(tipo?'-'+tipo:'')+'.jpg';
}
function locPhotoName(ubic, fecha){
  const pre=`${fileSafe(ubic)}_GENERAL_${(fecha||today()).replace(/-/g,'')}_`; let max=0;
  ((STATE[slug(ubic)]||{}).fotos||[]).forEach(f=>{ if(f.n&&f.n.startsWith(pre)){ const k=parseInt(f.n.slice(pre.length),10); if(k>max) max=k; } });
  return pre+String(max+1).padStart(2,'0')+'.jpg';
}
function updFotoNext(){
  const u=curUbic();
  $('#fotoNext').textContent = (u && chosen) ? 'La próxima foto se llamará: '+nextPhotoName(u, chosen.c, $('#inFecha').value, $('#fotoTipo').value) : 'Elija ubicación y bien para ver el nombre que recibirá la foto.';
}
/** Abre la foto ya reducida (la cámara entrega 12–50 MP: abrirla completa usa 50–200 MB y Android cierra el navegador). */
async function bitmapReducido(file, lado){
  try{ return await createImageBitmap(file,{resizeWidth:lado,resizeQuality:'medium'}); }catch(e){ return await createImageBitmap(file); }
}
async function toJpegDataUrl(file){
  try{
    const bmp=await bitmapReducido(file,1600);
    const s=Math.min(1,1600/Math.max(bmp.width,bmp.height));
    const c=document.createElement('canvas'); c.width=Math.round(bmp.width*s); c.height=Math.round(bmp.height*s);
    c.getContext('2d').drawImage(bmp,0,0,c.width,c.height); if(bmp.close) bmp.close();
    const out=c.toDataURL('image/jpeg',.82); c.width=c.height=0; return out;
  }catch(e){
    return await new Promise((res,rej)=>{ const fr=new FileReader(); fr.onload=()=>res(fr.result); fr.onerror=rej; fr.readAsDataURL(file); });
  }
}
function renderFormFotos(){
  const TL={'':'Bien',ETIQUETA:'Etiqueta',SERIE:'Placa/serie',DANO:'Daño'};
  $('#frmFotos').innerHTML=formFotos.map((f,i)=>`<div class="ph">${imgTag(f.id,'',400,f.n)}<small>${esc(TL[f.t||'']||f.t)}${String(f.id).startsWith('local:')?' · ⏳':''} · ${esc(f.n)}</small><button type="button" data-rm="${i}">Quitar</button></div>`).join('');
  updFotoNext(); if(typeof updReq==='function') updReq();
}

/* ---------- catálogo / fichas ---------- */
function openFicha(code){
  const x=CAT.get(code); if(!x) return;
  const linkify=t=>esc(t).replace(/\b(\d{4})\b/g,(m,c)=>CAT.has(c)?`<button type="button" class="lnk" data-ficha="${c}">${c}</button>`:m);
  const rows=[['Definición',x.def],['Rasgo que decide',x.ras],['No confundir con',x.noc],['Registrar',x.reg],['Medidas típicas',x.med],['Precio de referencia',x.pre],['Alerta',x.ale]].filter(r=>r[1]);
  $('#modalBody').innerHTML=`<div class="sec-h"><h2><span class="mono" style="color:var(--warn)">${x.c}</span> ${esc(x.d)}</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>
    <span class="hint">${esc(x.r)}</span>
    ${x.img?imgTag(x.img,'fimg',1400,x.d):'<div class="empty">Este bloque no tiene dibujo en el catálogo.</div>'}
    ${rows.length?`<dl class="fdl">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${linkify(v)}</dd>`).join('')}</dl>`:''}
    <div class="row"><button type="button" class="btn primary" data-use="${x.c}" style="flex:1">Usar este bien</button></div>`;
  $('#modal').hidden=false; $('#modalBody').scrollTop=0;
}
function closeModal(){ $('#modal').hidden=true; }
function renderCat(){
  const q=norm($('#catQ').value), solo=$('#catSoloImg').checked;
  let L=CATL.filter(x=>(!solo||x.img||x.def));
  if(q){ const ws=q.split(' '); L=L.filter(x=>ws.every(w=>x.k.includes(w))); }
  $('#catMeta').textContent=`${L.length} bienes`;
  let h='';
  porRubro(L.slice(0,200)).forEach(([k,xs])=>{
    h+=`<div class="ch"><b>${esc(k)}</b><span>${esc(rubNom(xs[0]))}</span><span class="n">${xs.length} bien${xs.length===1?'':'es'}</span></div>`;
    h+=xs.map(x=>`<button type="button" class="ccard" style="--rc:${rubCol(x.c)}" data-ficha="${x.c}">${x.img?imgTag(x.img,'',500,x.d):'<span class="noimg">Sin dibujo</span>'}<div><span class="mono">${x.c}</span>${esc(x.d)}</div></button>`).join('');
  });
  $('#catGrid').innerHTML=h||'<div class="empty">Nada coincide.</div>';
}

/* ---------- búsqueda del bien ---------- */
function searchCat(q){
  const n=norm(q); if(!n) return [];
  let out=[];
  if(/^\d{5}-\d{4}/.test(n)){ const r=INV.get(n); const c=CAT.get(n.split('-')[1]); if(c) out=[{...c,why:r?('etiqueta vieja de '+r.desc+(r.ub?' · antes en '+r.ub:'')):'bloque del código'}]; }
  else if(/^\d+$/.test(n)) out=CATL.filter(x=>x.c.startsWith(n)).slice(0,30);
  else {
    const s=SER.get(n); if(s&&s!=='DUP'){ const c=CAT.get(s.blk); if(c) out.push({...c,why:'serie de '+s.code}); }
    const ws=n.split(' ');
    const m=CATL.filter(x=>ws.every(w=>x.k.includes(w)));
    m.sort((a,b)=>((norm(a.d).startsWith(ws[0])?0:1)-(norm(b.d).startsWith(ws[0])?0:1))||((INVBLK.get(b.c)||0)-(INVBLK.get(a.c)||0)));
    out=out.concat(m.slice(0,30));
  }
  if(n.length>=3 && !/^\d{5}-/.test(n)){
    const ws=n.split(' '), prev=new Map();
    allRows().forEach(r=>{ if(r.blk||!r.desc) return; const k=norm(r.desc); if(!ws.every(w=>k.includes(w))) return; const x=prev.get(k)||{d:r.desc.toUpperCase(),n:0,f:0}; x.n++; x.f+=(r.fotos||[]).length; prev.set(k,x); });
    [...prev.values()].sort((a,b)=>b.n-a.n).slice(0,5).forEach(x=>out.push({free:true,d:x.d,prev:x}));
    if(!prev.has(n)) out.push({free:true,d:q.trim().toUpperCase()});
  }
  const cat=out.filter(x=>!x.free), libres=out.filter(x=>x.free);
  return porRubro(cat).reduce((a,g)=>a.concat(g[1]),[]).concat(libres);
}
/* rubro = primeros 2 dígitos del bloque; color estable por rubro */
const rubN=c=>String(c||'').slice(0,2);
const RUBPAL=['#2F7D4F','#2D5A8C','#B98516','#A3561A','#7A4EA3','#B23A3A','#1F7F86','#5B6578'];
const rubCol=c=>RUBPAL[(parseInt(rubN(c),10)||0)%RUBPAL.length];
const rubNom=x=>String((x&&x.r)||'Otros').trim();
function porRubro(L){ const m=new Map(); L.forEach(x=>{ const k=rubN(x.c); if(!m.has(k)) m.set(k,[]); m.get(k).push(x); }); return [...m.entries()].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0); }
let sIdx=-1, sList=[];
function renderSugg(){
  const ul=$('#lsBien');
  if(!sList.length){ ul.hidden=true; return; }
  let h='', last='';
  sList.forEach((x,i)=>{
    if(x.free){
      h+= x.prev ? `<li role="option" class="free" data-i="${i}" aria-selected="${i===sIdx}"><span class="mono">¿?</span><span>Ya registrado fuera de catálogo: “${esc(x.d)}”<small>${x.prev.n} registro${x.prev.n===1?'':'s'}${x.prev.f?' · '+x.prev.f+' foto'+(x.prev.f===1?'':'s')+' en Referencias':''} · use el mismo nombre</small></span></li>`
        : `<li role="option" class="free" data-i="${i}" aria-selected="${i===sIdx}"><span class="mono">¿?</span><span>No está en el catálogo: registrar “${esc(x.d)}”<small>Queda marcado para revisión del encargado</small></span></li>`;
      return;
    }
    const k=rubN(x.c);
    if(k!==last){ last=k; const n=sList.filter(y=>!y.free&&rubN(y.c)===k).length; h+=`<li class="gh" role="presentation"><b>${esc(k)}</b><span>${esc(rubNom(x))}</span><span class="n">${n} familia${n===1?'':'s'}</span></li>`; }
    const sg=INVBLK.get(x.c)||0;
    h+=`<li role="option" class="it" style="--rc:${rubCol(x.c)}" data-i="${i}" aria-selected="${i===sIdx}"><span class="mono">${x.c}</span><span>${esc(x.d)}${x.img?' 🖼':''}<small>${esc(x.why||('Familia '+x.c+' · '+sg+' en SIGES'))}</small></span></li>`;
  });
  ul.innerHTML=h; ul.hidden=false;
  const a=ul.querySelector('li[aria-selected="true"]'); if(a&&a.scrollIntoView) a.scrollIntoView({block:'nearest'});
}
function choose(x){
  chosen = x ? (x.free ? {c:'',d:x.d,free:true} : {...CAT.get(x.c)||x}) : null;
  $('#inBien').value=''; sList=[]; renderSugg();
  $('#bienWrap').hidden=!!chosen;
  renderFam();
  const ch=$('#bienChosen');
  if(chosen){
    const u=curUbic(), antHere=(INVBYUB.get(norm(u))||[]).filter(r=>r.blk===chosen.c).length;
    const cont=allRows().filter(r=>r.blk&&r.blk===chosen.c).reduce((a,r)=>a+qty(r),0), hereCont=rowsOf(slug(u)).filter(r=>r.blk===chosen.c&&r.id!==editingId).reduce((a,r)=>a+qty(r),0);
    const ctx = chosen.free ? 'Fuera del catálogo: el Excel lo mostrará con ⚠ hasta que el encargado le asigne bloque.'
      : `Inventario anterior: ${antHere} aquí · ${INVBLK.get(chosen.c)||0} en total. Contados: ${hereCont} aquí · ${cont} en toda la institución.`;
    ch.hidden=false;
    const rf=refsFor(chosen), rfv=rf.filter(r=>r.ref).length;
    const refBtn = rf.length ? `<button type="button" class="btn sm" data-refgo="1">📷 ${rf.length} referencia${rf.length===1?'':'s'}${rfv?' · '+rfv+' ✓':''}</button>` : '';
    ch.innerHTML=`${chosen.img?imgTag(chosen.img,'thumb',400,chosen.d).replace('<img','<img data-ficha="'+chosen.c+'"'):''}<span class="mono">${chosen.free?'¿?':chosen.c}</span><span style="flex:1;min-width:0"><b>${esc(chosen.d)}</b>${chosen.r?`<br><small style="color:var(--muted)">${esc(chosen.r)}</small>`:''}</span>${(chosen.img||chosen.def)?`<button type="button" class="btn ghost sm" data-ficha="${chosen.c}">Ver ficha</button>`:''}${refBtn}<button type="button" class="btn ghost sm" id="chgBien">Cambiar</button><span class="ctx">${esc(ctx)}${chosen.med?' · Medidas típicas: '+esc(chosen.med):''}</span>`;
    $('#chgBien').onclick=()=>{ choose(null); $('#inBien').focus(); };
    if(chosen.free){ $('#chkRev').checked=true; $('#revWrap').hidden=false; if(!$('#inRev').value) $('#inRev').value='Bien fuera del catálogo'; }
  } else ch.hidden=true;
  updEtq(); updQty(); updFotoNext();
}

/* ---------- lectura de placa (marca, modelo, serie) ---------- */
const MARCAS=[['HP',/HEWLETT[\s-]*PACKARD|\bHP\b/],['Dell',/\bDELL\b/],['Acer',/\bACER\b/],['BenQ',/\bBEN\s?Q\b/],['AOC',/\bAOC\b|ENVISION PERIPHERALS/],['Samsung',/\bSAMSUNG\b/],['LG',/\bLG\b|LG ELECTRONICS/],['Lenovo',/\bLENOVO\b/],['ViewSonic',/\bVIEW\s?SONIC\b/],['Asus',/\bASUS(TEK)?\b/],['Philips',/\bPHILIPS\b/],['Compaq',/\bCOMPAQ\b/],['Toshiba',/\bTOSHIBA\b/],['Epson',/\bEPSON\b/],['Canon',/\bCANON\b/],['Brother',/\bBROTHER\b/],['Xerox',/\bXEROX\b/],['Kyocera',/\bKYOCERA\b|\bMITA\b/],['Ricoh',/\bRICOH\b/],['Sony',/\bSONY\b/],['Apple',/\bAPPLE\b/],['Hanns-G',/\bHANNS[\s.-]?G\b/],['MSI',/\bMSI\b|MICRO[\s-]STAR/],['Gateway',/\bGATEWAY\b/],['NEC',/\bNEC\b/],['Sharp',/\bSHARP\b/],['Panasonic',/\bPANASONIC\b/],['Optoma',/\bOPTOMA\b/],['Haier',/\bHAIER\b/],['APC',/\bAPC\b|AMERICAN POWER CONVERSION/],['Centra',/\bCENTRA\b/],['CDP',/\bCDP\b/],['Forza',/\bFORZA\b/],['Tripp Lite',/\bTRIPP[\s-]?LITE\b/],['Orbitec',/\bORBITEC\b/],['Xtech',/\bXTECH\b/],['Klip Xtreme',/\bKLIP\s*XTREME\b/],['Genius',/\bGENIUS\b/],['Logitech',/\bLOGITECH\b/],['Kingston',/\bKINGSTON\b/],['Microsoft',/\bMICROSOFT\b/],['Hisense',/\bHISENSE\b/],['TCL',/\bTCL\b/],['Hyundai',/\bHYUNDAI\b/],['Janus',/\bJANUS\b/],['General Electric',/\bGENERAL ELECTRIC\b/],['Mabe',/\bMABE\b/],['Whirlpool',/\bWHIRLPOOL\b/],['Frigidaire',/\bFRIGIDAIRE\b/],['Oster',/\bOSTER\b/],['Black & Decker',/BLACK\s*(&|AND)\s*DECKER/],['Yamaha',/\bYAMAHA\b/],['Pioneer',/\bPIONEER\b/],['JBL',/\bJBL\b/],['Steren',/\bSTEREN\b/],['Huawei',/\bHUAWEI\b/],['TP-Link',/\bTP[\s-]?LINK\b/],['Cisco',/\bCISCO\b/],['D-Link',/\bD[\s-]?LINK\b/],['Ubiquiti',/\bUBIQUITI\b/],['Intel',/\bINTEL\b/],['UNNO Tekno',/\bUNNO\b/]];
/* Etiquetas (lo que va antes del valor). Modelo: "Product name" es el nombre comercial, solo si no hay "Model". */
const PL_MARCA=[[/\bMARCA\b|\bBRAND\b|\bMANUFACTURER\b|\bFABRICANTE\b|\bTRADEMARK\b/,4]];
const PL_MODELO=[
  [/\bMODEL\s*(?:NO|NUMBER|N[O°º]|#)\b\.?|\bMODELO\b|\bMOD\.|モデル名|型號|型号/,4],
  [/\bHP\s+MODEL\b/,4],
  [/\bMODEL\b\.?/,3],
  [/PRODUCT\s*NAME|產品名稱|产品名称|\bNOMBRE\s+DEL\s+PRODUCTO\b/,1]];
const PL_SERIE=[[/\bSERIAL\s*(?:NO|NUMBER|N[O°º]|#)?\b\.?|\bSERIAL\s*#|\bSER\.?\s*(?:NO\b\.?|#)|\bS\s*\/\s*N\b|\bN\s*\/\s*S\b|\bS\.\s*N\.|\bSN\b|\bS\s*#|序號|序号|\bN[O°º]?\.?\s*(?:DE\s*)?SERIE\b|\bSERIE\b/,4]];
/* Etiquetas que NO son marca, modelo ni serie: su valor nunca se toma (número de parte, regulatorio, versión, SNID, UPC…). */
const PL_OTRA=/REGULATORY|\bREG\.?\s*MODEL|PRODUCT\s*(?:NUMBER|NO\b|#)|\bPROD\.?\s*NO\b|\bPART\b|\bP\s*\/\s*N\b|料號|料号|\bVERSION\b|\bREV\b|\bRATING\b|\bPOWER\b|\bINPUT\b|\bOUTPUT\b|\bVOLTAJE\b|\bPOTENCIA\b|\bDATE\b|\bMFG\b|\bMFD\b|MANUFACTURED|\bFECHA\b|\bUPC\b|\bEAN\b|\bSNID\b|ASSEMBLY|SPARES|\bCT\b|\bPPID\b|\bCAUTION\b|\bMADE IN\b|HECHO EN|\bTYPE\b|\bIMPORTADOR\b|\bEXPORTADOR\b/;
const PL_CORTE=/\s(?=(?:MODEL|MODELO|MARCA|BRAND|VERSION|REV|PART|P\/N|POWER|RATING|DATE|MFG|SNID|UPC|SERIAL|SERIE|S\/N|MADE|HECHO|INPUT|AC|DC|VOLTAJE|POTENCIA|PROD|PRODUCT|TYPE|CLASS)\b)/i;
const PL_STOP=/^(NO|NUMBER|MODEL|MODELO|SERIAL|SERIE|NAME|PRODUCT|PART|REV|VERSION|TYPE|DATE|RATING|MADE|IN|CHINA|LCD|MONITOR|LISTED|CLASS|MARCA|BRAND)$/;
const PL_LBL=/(\bNO\b\.?|NUMBER|RATING|TYPE|DATE|VERSION|NAME|MODEL|MODELO|MARCA|SERIAL|SERIE|PART|\bREV\b|MANUFACTURED|ASSEMBLY|SPARES|MFG|\bS\/N\b|\bP\/N\b|\bSNID\b|\bUPC\b)|:\s*$/i;
const plEsLbl=u=>PL_OTRA.test(u)||[PL_MARCA,PL_MODELO,PL_SERIE].some(L=>L.some(([r])=>r.test(u)));
const plLimpia=t=>String(t||'').replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9)]+$/g,'');
const plMalo=t=>PL_STOP.test(t.toUpperCase())||/^\d{1,3}(HZ|V|A|W)?$/i.test(t)||/\d+-\d+V/i.test(t)||/^[\d.,+\/-]+(HZ|VAC|VDC|V~?|MA|A|KG|MM|VA|W|WATTS?|VOLTS?)$/i.test(t)||/^\d+\/\d+/.test(t)||/^(19|20)\d\d$/.test(t);
/** Primer código (letras/números) del texto: sirve para serie. */
const plTok=s=>{ for(let t of String(s).split(/[\s:：|]+|\/(?=\s)|(?<=\s)\//)){ t=plLimpia(t); if(/^[A-Za-z0-9][A-Za-z0-9.\-\/]{1,29}$/.test(t)&&/\d/.test(t)&&!plMalo(t)) return t; } return ''; };
/** Frase completa del valor (hasta 4 palabras, hasta la siguiente etiqueta): sirve para modelo ("CENTRA PLUS 1000", "ThinkVision T2224d"). */
const plFrase=s=>{ const seg=String(s).replace(/^[\s:：.#\-–]+/,'').split(PL_CORTE)[0].split(/\s{2,}|[|;,]/)[0]; const w=seg.split(/\s+/).map(plLimpia).filter(Boolean).slice(0,4);
  while(w.length>1 && /^[A-Za-z]{4,}$/.test(w[w.length-1])) w.pop(); const f=w.join(' '); return w.some(x=>/\d/.test(x)&&!plMalo(x))&&f.length<=30?f:''; };
const plTexto=s=>{ const seg=String(s).replace(/^[\s:：.#\-–]+/,'').split(PL_CORTE)[0].split(/\s{2,}|[|;,]/)[0].trim(); return /^[A-Za-z][A-Za-z0-9 &.\-]{1,24}$/.test(seg)?seg:''; };
/** Valor de una etiqueta: en la misma línea; si no, en la línea que le toca del bloque de valores (tablas leídas por columnas) o en las 3 líneas siguientes que sean solo valor (nunca en la de otra etiqueta). */
function plValor(L, U, labels, sacar, okTok){
  let best=null;
  labels.forEach(([re,w])=>{ for(let i=0;i<U.length;i++){
    const m=U[i].match(re); if(!m) continue;
    if(PL_OTRA.test(U[i].slice(0,m.index)+m[0]) && !/\bHP\s+MODEL\b/.test(m[0])) continue;
    const cand=[sacar(L[i].slice((m.index||0)+m[0].length))];
    let s=i; while(s>0 && !plTok(L[s-1]) && PL_LBL.test(L[s-1]) && L[s-1].length<40) s--;
    let e=i+1; while(e<L.length && !plTok(L[e]) && PL_LBL.test(L[e]) && L[e].length<40) e++;
    if(e>i+1 || s<i){ const c=L[e+(i-s)]; if(c) cand.push(sacar(c)); }
    for(let j=i+1;j<=i+3&&j<L.length;j++){ if(plEsLbl(U[j])) break; cand.push(sacar(L[j])); }
    const v=cand.find(x=>x&&okTok(x)); if(v && (!best || w>best.w)) best={v,w,i};
    if(v) break;
  }});
  return best?best.v:'';
}
const plTitulo=s=>s.length<=4&&s===s.toUpperCase()?s:s.toLowerCase().replace(/(^|[\s-])\S/g,c=>c.toUpperCase());
function parsePlaca(texto, barras){
  const L=String(texto||'').split(/\r?\n/).map(l=>l.trim()).filter(Boolean), U=L.map(l=>norm(l)), T=U.join('\n');
  // marca: primero la etiqueta "Marca:/Brand:", si no, la marca conocida que más aparece
  let marca='', best=0;
  const ml=plValor(L,U,PL_MARCA,plTexto,v=>!plMalo(v));
  MARCAS.forEach(([n,re])=>{ const g=new RegExp(re.source,'g'), dom=new RegExp('WWW\\.'+n.toUpperCase().replace(/[^A-Z]/g,'')+'\\.','g'); const c=(T.match(g)||[]).length+2*(T.match(dom)||[]).length+(ml&&re.test(norm(ml))?5:0); if(c>best){ best=c; marca=n; } });
  if(ml && !(marca && new RegExp(MARCAS.find(x=>x[0]===marca)[1].source).test(norm(ml)))) marca=plTitulo(ml);
  let serie=plValor(L,U,PL_SERIE,plTok,v=>v.length>=6).toUpperCase(), deBarras=false;
  const bc=[...new Set((barras||[]).map(b=>String(b).trim().toUpperCase().replace(/^\*|\*$/g,'')))].filter(b=>/^[A-Z0-9\-]{6,30}$/.test(b) && !/^\d{11,14}$/.test(b) && !/^\d{5}-\d{4}-\d{1,4}$/.test(b));
  if(serie){ const s0=serie.replace(/[^A-Z0-9]/g,''); const h=bc.find(b=>{ const b0=b.replace(/[^A-Z0-9]/g,''); return b0===s0 || (s0.length>=6&&(b0.includes(s0)||s0.includes(b0))) || plDist(b0,s0)<=2; }); if(h){ if(h.replace(/[^A-Z0-9]/g,'').length>=s0.length) serie=h; deBarras=true; } }
  else if(bc.length===1){ serie=bc[0]; deBarras=true; }
  if(!serie){ const d=T.match(/\b[A-Z]{2}-?0[A-Z0-9]{5}-?[A-Z0-9]{5}-?[A-Z0-9]{3}-?[A-Z0-9]{4}\b/); if(d) serie=d[0]; }
  const s0=serie.replace(/[^A-Z0-9]/g,'');
  let modelo=plValor(L,U,PL_MODELO,plFrase,v=>(/[A-Za-z]/.test(v)||v.length>=4) && v.toUpperCase().replace(/[^A-Z0-9]/g,'')!==s0 && !/^[A-Z0-9]{1,4}\.[A-Z0-9]{3,}\.[A-Z0-9]{2,}$/i.test(v));
  if(modelo && marca){ const w=modelo.split(' '); if(w.length>1 && norm(w[0])===norm(marca)) modelo=w.slice(1).join(' '); }
  const hits=[/MODEL|モデル|型號|型号/,/SERIAL|S\s*\/\s*N|序號|序号|SERIE|S\s*#/,/RATING|POWER|INPUT|VOLTAJE|POTENCIA/,/MADE IN|DATE|MFG|MFD|MANUFACTURED|MARCA|BRAND/].filter(r=>r.test(T)).length;
  return { marca, modelo, serie, deBarras, hits, score:(marca?1:0)+(modelo?1:0)+(serie?2:0)+(deBarras?1:0)+hits*.5 };
}
/** Une las lecturas de las 3 orientaciones: la mejor manda y las otras solo completan lo que le falte. */
function unirPlacas(ps){
  const o=ps.slice().sort((a,b)=>b.score-a.score), r={...o[0]};
  for(const p of o.slice(1)) ['marca','modelo','serie'].forEach(k=>{ if(!r[k]&&p[k]){ r[k]=p[k]; if(k==='serie') r.deBarras=p.deBarras; } });
  r.score=(r.marca?1:0)+(r.modelo?1:0)+(r.serie?2:0)+(r.deBarras?1:0)+(r.hits||0)*.5; return r;
}
function plDist(a,b){ if(Math.abs(a.length-b.length)>2) return 9; const d=[...Array(b.length+1).keys()]; for(let i=1;i<=a.length;i++){ let p=d[0]; d[0]=i; for(let j=1;j<=b.length;j++){ const t=d[j]; d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1)); p=t; } } return d[b.length]; }
let OCRGEN=0, OCRUNDO=[], OCRLECT=[], OCRFOTOS=0;
const OCRF=[['marca','#inMarca','Marca'],['modelo','#inModelo','Modelo'],['serie','#inSerie','N° de serie']];
/** Códigos de barras de la foto original (sin señal, en el mismo teléfono). */
async function leerBarras(file){
  try{
    if(!('BarcodeDetector' in window)) return [];
    const sup=await BarcodeDetector.getSupportedFormats(), want=['code_128','code_39','code_93','codabar','itf','ean_13','ean_8','upc_a','upc_e','qr_code','data_matrix','pdf417'].filter(x=>sup.includes(x));
    if(!want.length) return [];
    const bmp=await bitmapReducido(file,2000);
    try{ return (await new BarcodeDetector({formats:want}).detect(bmp)).map(b=>b.rawValue).filter(Boolean); } finally { if(bmp.close) bmp.close(); }
  }catch(e){ return []; }
}
/** Prepara la foto para el lector: gris, contraste estirado y 1400 px máx. (sube ~3 veces menos que la foto normal); devuelve 0°, 90° y 270°. */
async function prepOcr(dataUrl){
  const bmp=await createImageBitmap(await (await fetch(dataUrl)).blob()), k=Math.min(1,1400/Math.max(bmp.width,bmp.height));
  const w=Math.round(bmp.width*k), h=Math.round(bmp.height*k), c=document.createElement('canvas'); c.width=w; c.height=h;
  const x=c.getContext('2d'); x.drawImage(bmp,0,0,w,h); if(bmp.close) bmp.close();
  try{
    const im=x.getImageData(0,0,w,h), d=im.data, hist=new Uint32Array(256);
    for(let i=0;i<d.length;i+=4){ const g=(d[i]*77+d[i+1]*150+d[i+2]*29)>>8; d[i]=g; hist[g]++; }
    let lo=0, hi=255, acc=0, n=w*h; while(lo<255 && (acc+=hist[lo])<n*.01) lo++; acc=0; while(hi>0 && (acc+=hist[hi])<n*.01) hi--;
    const r=hi>lo?255/(hi-lo):1; for(let i=0;i<d.length;i+=4){ const g=Math.max(0,Math.min(255,(d[i]-lo)*r)); d[i]=d[i+1]=d[i+2]=g; }
    x.putImageData(im,0,0);
  }catch(e){}
  const out=[c.toDataURL('image/jpeg',.72)];
  for(const deg of [90,270]){ const r=document.createElement('canvas'); r.width=h; r.height=w; const y=r.getContext('2d'); y.translate(h/2,w/2); y.rotate(deg*Math.PI/180); y.drawImage(c,-w/2,-h/2); out.push(r.toDataURL('image/jpeg',.72)); r.width=r.height=0; }
  c.width=c.height=0; return out;
}
function ocrMsg(cls, html){ const b=$('#ocrBox'); if(!html){ b.hidden=true; b.innerHTML=''; return; } b.className='status '+cls; b.innerHTML='<span>'+html+'</span>'; b.hidden=false; }
function ocrLimpiar(sel){ (sel?[sel]:OCRF.map(f=>f[1])).forEach(s=>{ const el=$(s); el.classList.remove('ocr-fill'); const t=el.closest('label').querySelector('.tagf'); if(t) t.remove(); if(sel) OCRUNDO=OCRUNDO.filter(x=>x!==s); }); }
function ocrReset(){ OCRGEN++; OCRUNDO=[]; OCRLECT=[]; OCRFOTOS=0; ocrLimpiar(); ocrMsg(); }
/** Foto tipo "Placa / serie": la serie del código de barras se pone al instante; el texto se lee girado de 3 formas a la vez y se usa la primera lectura completa. */
async function leerPlaca(dataUrl, file, fid){
  const ses=OCRGEN, vivo=()=>ses===OCRGEN && formFotos.some(x=>x.id===fid);
  OCRFOTOS++; ocrMsg('info',OCRFOTOS>1?'🔍 Leyendo la otra foto para completar…':'🔍 Leyendo la placa…');
  const barras=await leerBarras(file); if(!vivo()) return;
  OCRLECT.push(parsePlaca('',barras)); let best=unirPlacas(OCRLECT), nota='', listo=false;
  if(best.serie) aplicarPlaca(best, '', online);
  if(!online){ aplicarPlaca(best,'Sin señal: solo se pudo leer el código de barras.'); return; }
  let imgs; try{ imgs=await prepOcr(dataUrl); }catch(e){ imgs=[dataUrl]; }
  await Promise.all(imgs.map(img=>run('api_ocrPlaca', img.split(',')[1]).then(r=>{
    if(listo || !vivo()) return;
    if(!r||!r.ok){ if(!nota) nota = r&&r.motivo==='api' ? 'El lector de texto de Google está desactivado en el sistema: avise al administrador.'+(ME&&ME.lvl>=3&&r.link?` <a href="${esc(r.link)}" target="_blank" rel="noopener">Activarlo aquí</a> (una sola vez).`:'') : 'No se pudo leer el texto de la placa.'; return; }
    const p=parsePlaca(r.texto,barras); OCRLECT.push(p); best=unirPlacas(OCRLECT);
    if(best.marca&&best.modelo&&best.serie&&p.hits>=2){ listo=true; aplicarPlaca(best,''); }
  }).catch(e=>{ if(!nota) nota='No se pudo leer el texto ('+esc(errMsg(e))+').'; })));
  if(!listo && vivo()) aplicarPlaca(unirPlacas(OCRLECT), nota);
}
function aplicarPlaca(p, nota, parcial){
  const llenos=[], omit=[];
  for(const [k,sel,lab] of OCRF){
    const v=p[k], el=$(sel); if(!v) continue;
    const mio=OCRUNDO.includes(sel);
    if(el.value.trim() && !mio){ if(norm(el.value)!==norm(v)) omit.push(`${lab} (ya tenía «${esc(el.value.trim())}»; en la foto dice «${esc(v)}»)`); continue; }
    el.value=v; if(!mio){ el.classList.add('ocr-fill'); el.closest('label').querySelector('span').insertAdjacentHTML('beforeend','<em class="tagf">✓ de la foto</em>'); OCRUNDO.push(sel); }
  }
  OCRF.forEach(([k,sel,lab])=>{ if(OCRUNDO.includes(sel)) llenos.push(lab); });
  const lista=a=>a.length>1?a.slice(0,-1).join(', ')+' y '+a[a.length-1]:a[0];
  if(llenos.length){ $('#more').open=true; updSerie(); }
  if(parcial){ ocrMsg('info',`🔍 Serie leída del código de barras. Leyendo marca y modelo…`); return; }
  const faltan=OCRF.filter(([k,sel])=>!$(sel).value.trim()).map(f=>f[2].replace('N° de serie','la serie').replace(/^(Marca|Modelo)$/,m=>'el '+m.toLowerCase()).replace('el marca','la marca'));
  const otra=faltan.length?`<br><b>Falta${faltan.length>1?"n":""} ${lista(faltan)}.</b> Acérquese a esa parte de la placa: <button type="button" class="btn sm" id="ocrOtra">📷 Tomar otra foto</button>`:'';
  const nf=OCRFOTOS>1?` (de ${OCRFOTOS} fotos)`:'';
  if(llenos.length){
    ocrMsg('ok',`🔍 Placa leída: se ${llenos.length>1?'llenaron':'llenó'} <b>${lista(llenos)}</b>${nf}${p.deBarras&&OCRUNDO.includes('#inSerie')?' (serie confirmada con el código de barras)':''}. Revise y corrija si algo salió mal. <a href="#" id="ocrUndo">Deshacer</a>${omit.length?'<br>No cambié: '+omit.join('; ')+'.':''}${nota?'<br>'+nota:''}${otra}`);
    $('#ocrUndo').onclick=e=>{ e.preventDefault(); OCRUNDO.forEach(s=>$(s).value=''); ocrLimpiar(); OCRUNDO=[]; OCRLECT=[]; OCRFOTOS=0; updSerie(); ocrMsg('info','Se quitaron los datos leídos de la foto.'); };
  } else if(omit.length) ocrMsg('warn','🔍 Placa leída, pero los campos ya tenían datos. No cambié: '+omit.join('; ')+'.'+(nota?'<br>'+nota:'')+otra);
  else ocrMsg('warn','🔍 No se pudo leer marca, modelo ni serie en la foto. Tome otra más cerca, de frente y con buena luz, o escríbalos.'+(nota?'<br>'+nota:'')+(faltan.length?' <button type="button" class="btn sm" id="ocrOtra">📷 Tomar otra foto</button>':''));
  const bo=$('#ocrOtra'); if(bo) bo.onclick=()=>{ $('#fotoTipo').value='SERIE'; updFotoNext(); const i=document.querySelector('input[data-frmfoto][capture]'); if(i) i.click(); };
}
/* ---------- etiqueta y serie ---------- */
/** Prefijo institucional de los códigos (los 5 primeros dígitos más comunes del inventario anterior, ej. 11674). */
let ETQPRE='';
function etqPre(){ if(ETQPRE) return ETQPRE; const c={}; for(const k of INV.keys()){ const m=/^(\d{5})-\d{4}-/.exec(k); if(m) c[m[1]]=(c[m[1]]||0)+1; } ETQPRE=Object.keys(c).sort((a,b)=>c[b]-c[a])[0]||''; return ETQPRE; }
/** Pone los guiones solos (11674-1103-0015) cuando se escriben solo números que empiezan con el prefijo; series con letras u otros números no se tocan. */
function fmtEtq(el){
  const v=el.value; if(!/^[\d\s-]*$/.test(v)) return;
  const d=v.replace(/\D/g,''), p=etqPre(); if(!p || d.length<=5 || !d.startsWith(p)) return;
  const x=d.slice(0,13), out=x.slice(0,5)+'-'+x.slice(5,9)+(x.length>9?'-'+x.slice(9):'');
  if(out===v) return;
  const pos=el.selectionStart==null?v.length:el.selectionStart, nd=v.slice(0,pos).replace(/\D/g,'').length;
  el.value=out;
  let c=out.length; if(pos<v.length){ let k=0; c=0; while(c<out.length && k<nd){ if(/\d/.test(out[c])) k++; c++; } }
  try{ el.setSelectionRange(c,c); }catch(e){}
}
function lookupEtq(e){
  const n=norm(e); if(!n) return null;
  const r=INV.get(n); if(r) return {rec:r,by:'código'};
  const s=SER.get(n); if(s==='DUP') return {dup:true}; if(s) return {rec:s,by:'serie'};
  return {none:true, looksCode:/^\d{5}-\d{4}-\d{1,4}$/.test(n)};
}
function etqVerdict(e, blk){
  const L=lookupEtq(e); if(!L) return null;
  if(L.dup) return {cls:'warn',chip:'Serie repetida',txt:'Esa serie aparece en varios bienes del inventario anterior. Escriba el código completo de la etiqueta.'};
  if(L.none) return L.looksCode
    ? {cls:'bad',chip:'No existe',txt:'Ese código no está en el inventario anterior. Revise que esté bien escrito; si es correcto, el bien recibe código nuevo.'}
    : {cls:'bad',chip:'Desconocida',txt:'No coincide con ningún código ni número de serie del inventario anterior.'};
  const r=L.rec, fam=CAT.get(r.blk), base={rec:r,by:L.by};
  if(!blk) return {...base,cls:'info',chip:'Encontrada',txt:'Etiqueta encontrada. Elija el bien según catálogo para validar la familia.'};
  const corr=(REF.corrFam||[]).find(([a,b])=>a===r.blk&&b===blk);
  if(corr) return {...base,cls:'info',chip:'Corrección de familia',txt:`La familia ${r.blk} se corrige a ${blk}: el código viejo va a descargo y el bien se carga en ${blk} con su fecha y valor originales.`};
  if(r.extra && r.ub && norm(r.ub)!==norm(curUbic())) return {...base,cls:'warn',chip:'Otra ubicación',txt:`Código agregado después del corte: está registrado en ${r.ub}. Solo se conserva si el bien está ahí; si se cambió de lugar, avise al administrador.`};
  if(r.blk===blk) return {...base,cls:'ok',chip:'Conserva',txt:r.extra?'🔒 Conserva su código (agregado después del corte).':'🔒 Conserva su código.'};
  return {...base,cls:'warn',chip:'Reetiquetar',one:true,txt:`↺ La etiqueta es de otra familia (${r.blk} ${fam?fam.d:''}). Se reetiqueta como ${blk}; el código viejo queda como evidencia y va a descargo.`};
}
function oldRecHtml(r, u){
  const moved = r.ub && u && norm(r.ub)!==norm(u);
  return `<dl class="oldrec"><dt>Código</dt><dd class="mono">${esc(r.code)}</dd><dt>Bien</dt><dd>${esc(r.desc)}</dd>${(r.marca||r.modelo)?`<dt>Marca</dt><dd>${esc([r.marca,r.modelo].filter(Boolean).join(' · '))}</dd>`:''}${r.serie?`<dt>Serie</dt><dd class="mono">${esc(r.serie)}</dd>`:''}${r.fecha?`<dt>Adquirido</dt><dd>${esc(r.fecha)}</dd>`:''}${r.valor!=null?`<dt>Valor</dt><dd>${money(r.valor)}</dd>`:''}${r.ub?`<dt>Ubicación ant.</dt><dd>${esc(r.ub)}${moved?' · <b>estaba en otra ubicación</b>':''}</dd>`:''}</dl>`;
}
function dupEtq(e, exceptId){ const n=norm(e); if(!n) return []; return [...new Set(allRows().filter(r=>r.id!==exceptId&&norm(r.etq)===n).map(r=>r.ubic))]; }
/* ---------- lista de la familia bajo "Etiqueta que tiene" ---------- */
let SGIDX=[]; const SG={q:'',f:'todos'};
const FAM={blk:'',q:'',f:'todos',sel:new Set()};
function famRango(e,t){
  const rec=INV.get(norm(e)); if(!rec) return null;
  const L=INVLIST.get(rec.blk)||[], i=L.indexOf(rec); if(i<0) return null;
  return L.slice(i,i+Math.max(1,t||1));
}
function famUsados(){
  const m=new Map();
  allRows().forEach(r=>{ if(r.id===editingId) return; const e=String(r.etq||'').trim().toUpperCase(), g=e.match(/^(\d{5})-(\d{4})-(\d{4})$/); if(!g) return;
    const n=Math.max(1,qty(r)||1), rg=famRango(e,n);
    if(rg) rg.forEach(x=>m.set(x.code,r.ubic||''));
    else for(let k=0;k<n;k++) m.set(g[1]+'-'+g[2]+'-'+String(+g[3]+k).padStart(4,'0'),r.ubic||''); });
  return m;
}
function famHl(t,ws){ let h=esc(t||''); if(!h) return '—'; ws.forEach(w=>{ if(w.length<2) return; h=h.replace(new RegExp('('+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+')','ig'),'<mark>$1</mark>'); }); return h; }
function famBlk(){
  const e=norm($('#inEtq').value), g=e.match(/^\d{5}-(\d{4})/);
  if(chosen&&chosen.c&&INVLIST.has(chosen.c)) return chosen.c;
  return g&&INVLIST.has(g[1])?g[1]:'';
}
function renderFam(){
  const box=$('#famLista'); if(!box) return;
  const blk=famBlk();
  if(!blk){ box.hidden=true; box.innerHTML=''; FAM.blk=''; return; }
  const all=INVLIST.get(blk), cat=CAT.get(blk);
  if(FAM.blk!==blk||!box.firstChild){
    FAM.blk=blk; FAM.q=''; FAM.f='todos'; FAM.sel=new Set();
    box.innerHTML=`<details open><summary><b>Familia ${esc(blk)}${cat?' · '+esc(cat.d):''}</b><span class="fm-n" id="famN"></span></summary><div class="fm-fs"><input type="search" id="famQ" placeholder="Filtrar por marca, modelo o serie" autocomplete="off"><span class="fm-cnt" id="famCnt"></span></div><div class="fm-fc" id="famChips"></div><div class="fm-body" id="famBody"></div><div class="fm-bar" id="famBar" hidden></div></details>`;
  }
  box.hidden=false;
  const used=famUsados(), e=norm($('#inEtq').value), pg=e.match(/^\d{5}-(\d{4})-(\d{1,3})$/), pref=(pg&&pg[1]===blk)?e:'';
  const ws=norm(FAM.q).split(' ').filter(Boolean);
  const nUsed=all.filter(r=>used.has(r.code)).length;
  const q0=getQ(), tq=q0.b+q0.r+q0.m, cur=new Set((famRango(e,tq)||[]).map(x=>x.code));
  let L=all.filter(r=>{ const u=used.has(r.code); if(FAM.f==='libres'&&u) return false; if(FAM.f==='usados'&&!u) return false;
    if(pref&&!norm(r.code).startsWith(pref)) return false;
    const k=norm([r.code,r.desc,r.marca,r.modelo,r.serie,r.ub].join(' ')); return ws.every(w=>k.includes(w)); });
  const tot=L.length, MAXF=60; L=L.slice(0,MAXF);
  $('#famN').textContent=`${all.length} en SIGES · ${nUsed} usados`;
  $('#famCnt').textContent=(FAM.q||pref||FAM.f!=='todos')?`${tot} de ${all.length}`:'';
  $('#famChips').innerHTML=[['todos','Todos',all.length],['libres','Libres',all.length-nUsed],['usados','Usados',nUsed]].map(([k,t,n])=>`<button type="button" data-f="${k}" class="${FAM.f===k?'on':''}">${t} ${n}</button>`).join('')+'<button type="button" data-all="1">Marcar libres</button>';
  $('#famBody').innerHTML=L.length?L.map(r=>{ const u=used.has(r.code), sel=cur.has(r.code)||norm(r.code)===e;
    return `<div class="fm-r${u?' u':''}${sel?' sel':''}">${(!u&&!sel)?`<input type="checkbox" class="fm-ck" data-code="${esc(r.code)}"${FAM.sel.has(r.code)?' checked':''} aria-label="Marcar ${esc(r.code.slice(-4))}">`:'<span class="fm-ckx"></span>'}<span class="fm-c">${esc(r.code.slice(-4))}</span><span class="fm-t"><b>${famHl(((r.marca||'')+' '+(r.modelo||'')).trim()||r.desc,ws)}</b><small>S/N ${famHl(r.serie,ws)} · ${esc(r.ub||'—')}${r.valor?' · $'+esc(r.valor):''}${r.fecha?' · '+esc(String(r.fecha).slice(0,4)):''}</small></span>${sel?'<span class="fm-tag ok">Elegido</span>':(u?`<span class="fm-tag">Usado · ${esc(used.get(r.code)||'—')}</span>`:`<button type="button" class="btn sm fm-use" data-code="${esc(r.code)}">Usar</button>`)}</div>`; }).join('')+(tot>MAXF?`<div class="fm-more">Mostrando ${MAXF} de ${tot}: escriba en el filtro para acotar.</div>`:'')
    : '<div class="fm-more">Nada coincide con ese filtro.</div>';
  famBar();
}
function famBar(){
  const b=$('#famBar'); if(!b) return; const n=FAM.sel.size;
  b.hidden=!n; if(n) b.innerHTML=`<span><b>${n}</b> código${n>1?'s':''} marcado${n>1?'s':''}</span><button type="button" class="btn sm" id="famClr">Quitar</button><button type="button" class="btn sm primary" id="famUseSel">Usar los ${n}</button>`;
}
function famUsarSel(){
  const rec=INVLIST.get(FAM.blk)||[], ix=[...FAM.sel].map(c=>rec.findIndex(x=>x.code===c)).filter(i=>i>=0).sort((a,b)=>a-b);
  if(!ix.length) return;
  const gap=ix.findIndex((v,k)=>k&&v!==ix[k-1]+1);
  if(gap>0){ toast('No son seguidos: entre '+rec[ix[gap-1]].code.slice(-4)+' y '+rec[ix[gap]].code.slice(-4)+' hay otros códigos. Haga un registro por cada tramo seguido.'); return; }
  const n=ix.length, q=getQ(); let r=q.r, m=q.m; if(r+m>n){ r=0; m=0; }
  $('#qb').value=n-r-m; $('#qr').value=r; $('#qm').value=m;
  FAM.sel=new Set(); $('#inEtq').value=rec[ix[0]].code; updEtq(); updSerie();
  toast(n+' códigos asignados a este registro: '+rec[ix[0]].code.slice(-4)+(n>1?' a '+rec[ix[n-1]].code.slice(-4):''));
}
function updEtq(){
  const e=$('#inEtq').value, box=$('#etqStatus');
  const v=etqVerdict(e, chosen&&chosen.c);
  if(!v){ box.hidden=true; renderFam(); updQty(); return; }
  const d=dupEtq(e, editingId);
  box.className='status '+v.cls; box.hidden=false;
  box.innerHTML=`<span>${esc(v.txt)}</span>${v.rec?oldRecHtml(v.rec,curUbic())+'<div><button type="button" class="btn sm" id="copyOld">Copiar marca, modelo y serie</button></div>':''}${d.length?`<b>⚠ Esta etiqueta ya se registró en: ${esc(d.join(', '))}.</b>`:''}`;
  renderFam();
  if(v.rec) $('#copyOld').onclick=()=>{ $('#inMarca').value=v.rec.marca||''; $('#inModelo').value=v.rec.modelo||''; $('#inSerie').value=v.rec.serie||''; $('#more').open=true; updSerie(); toast('Datos copiados del inventario anterior'); };
  updQty();
}
function updSerie(){
  const s=$('#inSerie').value, box=$('#serieStatus'), n=norm(s);
  if(!n){ box.hidden=true; return; }
  const parts=[], r=SER.get(n);
  if(r==='DUP') parts.push({c:'warn',h:'Esa serie aparece en varios bienes del inventario anterior.'});
  else if(r){
    if(norm($('#inEtq').value)===norm(r.code)||norm($('#inEtq').value)===n) parts.push({c:'ok',h:`Coincide con ${esc(r.code)}.`});
    else parts.push({c:'info',h:`Esta serie es de <span class="mono">${esc(r.code)}</span> (${esc(r.desc)}) en el inventario anterior. <button type="button" class="btn sm" id="useSer">Usar como etiqueta</button>`});
  }
  const d=[...new Set(allRows().filter(x=>x.id!==editingId&&norm(x.serie)===n).map(x=>x.ubic))];
  if(d.length) parts.push({c:'bad',h:`⚠ Esa serie ya se registró en: ${esc(d.join(', '))}.`});
  if(!parts.length){ box.hidden=true; return; }
  box.className='status '+parts[parts.length-1].c; box.hidden=false; box.innerHTML=parts.map(p=>`<span>${p.h}</span>`).join('');
  const b=$('#useSer'); if(b) b.onclick=()=>{ $('#inEtq').value=r.code; updEtq(); updSerie(); $('#inEtq').scrollIntoView({block:'center',behavior:'smooth'}); };
}
function getQ(){ return {b:Math.max(0,parseInt($('#qb').value)||0), r:Math.max(0,parseInt($('#qr').value)||0), m:Math.max(0,parseInt($('#qm').value)||0)}; }
function updQty(){
  const q=getQ(), t=q.b+q.r+q.m;
  $('#qTot').textContent=t;
  const e=$('#inEtq').value.trim();
  { const rg=(e&&t>1)?famRango(e,t):null;
    $('#rangeHint').textContent = !(e&&t>1)?'':(rg?(rg.length<t?`Solo hay ${rg.length} códigos desde ${e} en esta familia; la cantidad es ${t}`:`Códigos: ${rg.length<=4?rg.map(x=>x.code.slice(-4)).join(', '):rg[0].code.slice(-4)+' a '+rg[rg.length-1].code.slice(-4)} (${t})`):`Rango: ${t} códigos seguidos desde ${e}`); }
  const v=e?etqVerdict(e, chosen&&chosen.c):null, w=$('#qWarn');
  if(v&&v.one&&t!==1){ w.hidden=false; w.textContent='Una etiqueta de otra familia corresponde a un solo bien: registre cantidad 1 por cada etiqueta.'; }
  else if(v&&v.by==='serie'&&t>1){ w.hidden=false; w.textContent='Un número de serie identifica un solo bien: la cantidad debería ser 1.'; }
  else if(t>500){ w.hidden=false; w.textContent='Cantidad muy alta: revise que esté bien escrita.'; }
  else w.hidden=true;
  updReq();
}

/* ---------- reglas obligatorias ---------- */
function requisitos(){
  const out=[]; if(!chosen) return out;
  const q=getQ(), t=q.b+q.r+q.m, e=$('#inEtq').value.trim(), v=e?etqVerdict(e, chosen.c):null, hasT=x=>formFotos.some(f=>f.t===x);
  if(t<=0) out.push('cantidad mayor que cero');
  if(v&&v.one){ if(t!==1) out.push('cantidad 1 (una etiqueta = un bien)'); if(!hasT('ETIQUETA')) out.push('foto de la etiqueta (tipo "Etiqueta")'); }
  if(v&&v.by==='serie'&&t!==1) out.push('cantidad 1 (un número de serie = un bien)');
  if(q.m>0 && !formFotos.length) out.push('una foto (hay bienes en mal estado)');
  if(chosen.free && !formFotos.length) out.push('una foto (bien fuera de catálogo)');
  if(e && dupEtq(e, editingId).length && $('#inJust').value.trim().length<5) out.push('justificación de la etiqueta repetida');
  return out;
}
function updReq(){
  const r=requisitos(), box=$('#reqLine');
  $('#justWrap').hidden = !($('#inEtq').value.trim() && dupEtq($('#inEtq').value, editingId).length);
  if(!r.length){ box.hidden=true; return; }
  box.hidden=false; box.innerHTML='<b>Para guardar falta:</b> '+r.map(esc).join(' · ');
}

/* ---------- formulario ---------- */
function resetForm(){
  editingId=null; formFotos=[];
  $('#frmTitle').textContent='Nuevo registro'; $('#btnCancel').textContent='Limpiar'; $('#btnSave').textContent='Guardar registro';
  choose(null);
  ['#inEtq','#inMarca','#inModelo','#inSerie','#inObs','#inRev','#inJust'].forEach(s=>$(s).value='');
  ['#qb','#qr','#qm'].forEach(s=>$(s).value='0');
  $('#chkRev').checked=false; $('#revWrap').hidden=true; $('#fotoTipo').value='';
  $('#selInst').value=''; $('#frmErr').hidden=true; $('#more').open=false; $('#serieStatus').hidden=true; $('#fotoMsg').textContent='';
  ocrReset(); renderFormFotos(); updEtq(); updQty(); renderItems();
}
function loadRow(r, asCopy){
  ocrReset();
  editingId = asCopy ? null : r.id;
  $('#frmTitle').textContent = asCopy ? 'Nuevo registro (copia)' : 'Editando registro';
  $('#btnCancel').textContent = asCopy ? 'Limpiar' : 'Cancelar edición'; $('#btnSave').textContent = asCopy ? 'Guardar registro' : 'Guardar cambios';
  choose(r.blk ? (CAT.get(r.blk)||{c:r.blk,d:'(fuera de catálogo)'}) : {free:true,d:r.desc||''});
  $('#inEtq').value = asCopy ? '' : (r.etq||'');
  $('#qb').value = asCopy ? 0 : (r.b||0); $('#qr').value = asCopy ? 0 : (r.r||0); $('#qm').value = asCopy ? 0 : (r.m||0);
  $('#inMarca').value=r.marca||''; $('#inModelo').value=r.modelo||''; $('#inSerie').value = asCopy ? '' : (r.serie||'');
  $('#inObs').value = asCopy ? '' : (r.obs||''); $('#chkRev').checked=!!r.revisar && !asCopy; $('#revWrap').hidden=!$('#chkRev').checked; $('#inRev').value = asCopy ? '' : (r.motivo||'');
  if(chosen&&chosen.free){ $('#chkRev').checked=true; $('#revWrap').hidden=false; if(!$('#inRev').value) $('#inRev').value='Bien fuera del catálogo'; }
  $('#selInst').value=r.inst||'';
  formFotos = asCopy ? [] : (r.fotos||[]).map(f=>({...f}));
  $('#more').open=!!(r.marca||r.modelo||r.serie||r.obs||r.revisar||r.inst);
  if(r.fecha && !asCopy) $('#inFecha').value=r.fecha;
  renderFormFotos(); updEtq(); updSerie(); updQty(); renderItems();
  $('#frm').scrollIntoView({behavior:'smooth',block:'start'});
  if(asCopy) setTimeout(()=>$('#qb').focus(),300);
}
function rowPayload(id, u){
  const q=getQ(), s=slug(u);
  const prev=editingId && STATE[s] && STATE[s].items[editingId];
  const etq=$('#inEtq').value.trim().toUpperCase(), v=etq?etqVerdict(etq, chosen.c):null;
  return {id, ubic:u, fecha:$('#inFecha').value||today(), blk:chosen.c||'', desc:chosen.free?chosen.d:'',
    bien: chosen.free ? chosen.d : (chosen.c+' - '+chosen.d), etq, val: v?v.chip:'', ...q,
    marca:$('#inMarca').value.trim(), modelo:$('#inModelo').value.trim(), serie:$('#inSerie').value.trim().toUpperCase(), obs:$('#inObs').value.trim(),
    revisar:$('#chkRev').checked, motivo:$('#chkRev').checked?$('#inRev').value.trim():'',
    fotos:formFotos.map(f=>({id:f.id,n:f.n,t:f.t||'',p:f.p||'',d:f.d||0})), inst:$('#selInst').value||'',
    cont:prev?prev.cont:$('#selCont').value, creado:prev&&prev.creado?prev.creado:Date.now(), editadoPor: prev ? ($('#selCont').value!==prev.cont ? $('#selCont').value : (prev.editadoPor||'')) : ''};
}
async function save(ev){
  ev.preventDefault();
  const err=m=>{ const b=$('#frmErr'); b.textContent=m; b.hidden=false; b.scrollIntoView({block:'center',behavior:'smooth'}); };
  $('#frmErr').hidden=true;
  const u=curUbic(); if(!u) return err('Elija la ubicación.');
  if(locked(u)) return err('Esta ubicación está cerrada: no se pueden agregar ni cambiar registros. Pida a un supervisor que la reabra.');
  if(!$('#selCont').value) return err('Elija quién está contando.');
  if(!chosen) return err('Elija el bien según el catálogo (o regístrelo como fuera de catálogo).');
  if(uploads>0) return err('Espere un momento: se están preparando las fotos.');
  if($('#chkRev').checked && !$('#inRev').value.trim()) return err('Escriba el motivo de la revisión.');
  const req=requisitos(); if(req.length) return err('Falta: '+req.join(' · '));
  const id=editingId||('R'+Date.now().toString(36).toUpperCase()+Math.random().toString(36).slice(2,5).toUpperCase());
  const wasEdit=!!editingId, p=rowPayload(id,u);
  if(dupEtq(p.etq, editingId).length) p.just=$('#inJust').value.trim();
  localSaveRow(p);
  enqueue('api_saveRow',[p], id, (p.blk||'')+' '+(chosen?chosen.d:'')+' · '+u);
  toast(wasEdit?'Cambios guardados':(online?'Registro guardado':'Guardado en el teléfono: se enviará al volver la señal'));
  resetForm(); $('#inBien').focus();
}

/* ---------- ubicación: info, nota, foto general ---------- */
function renderLocInfo(){
  const u=curUbic(), box=$('#locInfo');
  $('#locMore').hidden=!u;
  if(!u){ box.innerHTML=''; return; }
  const x=allUbic().find(v=>v.n===u)||{}, d=STATE[slug(u)]||{};
  const ant=(INVBYUB.get(norm(u))||[]).length, bits=[];
  if(x.t) bits.push(`<span class="chip mut">${esc(x.t)}</span>`);
  if(x.z) bits.push(`<span class="chip mut">${esc(x.z)}</span>`);
  if(x.r) bits.push(`<span class="chip mut">Responsable: ${esc(x.r)}</span>`);
  if(x.nueva) bits.push('<span class="chip warn">Nueva: agregar a CONFIG del Excel</span>');
  bits.push(`<span class="chip info">${ant} bienes en inventario anterior</span>`);
  if(d.cerrada) bits.push('<span class="chip ok">✓ Cerrada</span>');
  else if(d.enRev) bits.push('<span class="chip info">🔔 Esperando revisión</span>');
  if(d.nota) bits.push(`<span>📝 ${esc(d.nota)}</span>`);
  box.innerHTML=bits.join('');
  if(document.activeElement!==$('#locNota')) $('#locNota').value=d.nota||'';
  const fg=d.fotos||[];
  $('#locFotos').innerHTML = fg.length ? fg.map(f=>`<div class="ph">${imgTag(f.id,'',400,f.n)}<small>${esc(f.n)}</small><button type="button" data-rmg="${esc(f.id)}">Quitar</button></div>`).join('') : '<span class="hint">Sin foto general todavía.</span>';
}

/* ---------- Correcciones (supervisor/admin): agregar bienes que faltaron con un rango de correlativos ---------- */
const CORR={busy:false,max:null,ult:null};
const corrQ=k=>{ const e=$('#modalBody [data-ci="'+k+'"]'); return e?e.value:''; };
const corrP=x=>parseInt(String(x||'').replace(/\D/g,''),10)||0, corrPad=n=>String(n).padStart(4,'0');
/* Del / Cantidad / Al coherentes: Al = Del + Cantidad − 1 (con 1 queda igual); si escribe Al se recalcula la cantidad. */
/* Familias del catálogo que coinciden con lo escrito (código o cualquier palabra del nombre). */
const corrFams=q=>{ const t=norm(q).split(' ').filter(Boolean); return t.length?CATL.filter(x=>t.every(w=>x.k.includes(w))):[]; };
const corrBlk=q=>{ q=String(q||'').trim(); const m=q.match(/^\d{4}/); if(m) return m[0]; const r=corrFams(q); return r.length===1?r[0].c:''; };
function corrFamUi(q){ const el=$('#corrFam'); if(!el) return; q=String(q||'').trim(); const m=(!q||/^\d{4}/.test(q))?[]:corrFams(q);
  el.innerHTML=m.slice(0,8).map(x=>`<button type="button" class="btn sm" data-corr="fam" data-c="${esc(x.c)}">${esc(x.c)} · ${esc(x.d)}</button>`).join('')+(m.length>8?`<span class="hint">+${m.length-8} más: siga escribiendo</span>`:''); }
function corrSync(k,auto){
  const g=x=>$('#modalBody [data-ci="'+x+'"]'), F=g('f'), Dd=g('d'), H=g('h'), Q=g('q'); if(!F||!Dd||!H||!Q) return;
  if(k==='f'){ const blk=corrBlk(F.value); if(blk!==CORR.sb){ CORR.sb=blk; if(CORR.dAuto){ Dd.value=''; H.value=''; } } }
  else if(k==='d'&&!auto) CORR.dAuto=false;
  const d=corrP(Dd.value), q=corrP(Q.value)||1;
  if(k==='h'){ const h=corrP(H.value); if(h&&d&&h>=d) Q.value=h-d+1; else if(!H.value) Q.value=1; }
  else if(k==='d'||k==='q'||k==='f') H.value=d?corrPad(d+q-1):'';
}
function corrCalc(){
  const st=$('#corrSt'), btn=$('#corrBtn'); if(!st||!btn) return null;
  const f=corrQ('f').trim(), d=parseInt(corrQ('d').replace(/\D/g,''),10), h=parseInt(corrQ('h').replace(/\D/g,''),10)||d, blk=corrBlk(f);
  corrFamUi(f);
  const mal=t=>{ st.innerHTML=`<span style="color:var(--bad)">${t}</span>`; btn.disabled=true; return null; };
  if(blk!==CORR.blk){ CORR.blk=blk; CORR.max=null; $('#corrInfo').textContent=''; if(blk&&CAT.has(blk)) corrMax(blk); }
  if(!blk||!CAT.has(blk)){ const fm=f&&!/^\d/.test(f)?corrFams(f):null; return mal(!f?'Escriba la familia: el código (1165) o parte del nombre (silla).':fm&&fm.length>1?'Hay varias familias parecidas: toque una de la lista.':fm?'No encontré esa familia. Pruebe con otra palabra del nombre.':'Esa familia no está en el catálogo.'); }
  if(!d) return mal('Escriba el correlativo inicial (o toque “Usar el último disponible”).');
  const n=h-d+1;
  if(d<1||h>9999) return mal('Los correlativos van de 0001 a 9999.');
  if(n<1) return mal('El correlativo final no puede ser menor que el inicial.');
  if(n>500) return mal('Máximo 500 bienes por corrección.');
  const L=(INV.values().next().value||{}).code||'', pre=(String(L).slice(0,5)||'11674')+'-'+blk+'-', codes=[];
  for(let i=d;i<=h;i++) codes.push(pre+String(i).padStart(4,'0'));
  st.innerHTML=`<span style="color:var(--ok)">✓ Se agregarán <b>${n}</b> bien(es) con los códigos <span class="mono">${codes[0]}</span> → <span class="mono">${codes[n-1]}</span>.</span>`;
  btn.disabled=false; btn.textContent=`Agregar ${n} y fijar códigos`;
  return {blk,n,codes};
}
/* Últimos correlativos de TODAS las familias: se piden una vez (al mostrar el botón y al abrir) y se guardan, así elegir la familia es instantáneo. */
(()=>{ try{ const o=LS.get('corrAll',null); if(o&&o.m&&Date.now()-o.t<12*3600e3){ CORR.all=o.m; CORR.allT=o.t; } }catch(e){} })();
function corrWarm(force){
  if(CORR.warm) return CORR.warm;
  if(!online) return Promise.resolve(false);
  if(!force&&CORR.all&&Date.now()-CORR.allT<60000) return Promise.resolve(true);
  if(!force&&Date.now()-(CORR.tryT||0)<30000) return Promise.resolve(false);
  CORR.tryT=Date.now();
  CORR.warm=(async()=>{
    for(let i=0;i<3;i++){
      try{ const r=await rawRunT(30000,'api_g_corrMaxAll',TOKEN); CORR.all=r.max||{}; CORR.allT=Date.now(); LS.set('corrAll',{t:CORR.allT,m:CORR.all}); return true; }
      catch(e){ CORR.err=errMsg(e); if(i<2) await new Promise(r=>setTimeout(r,1200)); }
    }
    return false;
  })().finally(()=>{ CORR.warm=null; });
  return CORR.warm;
}
function corrApply(blk,viejo){
  if(CORR.blk!==blk) return; const m=(CORR.all&&CORR.all[blk])||0; CORR.max=m;
  const Dd=$('#modalBody [data-ci="d"]'); if(Dd&&(!corrP(Dd.value)||CORR.dAuto)){ Dd.value=corrPad(m+1); CORR.dAuto=true; corrSync('d',true); corrCalc(); }
  const i=$('#corrInfo'); if(i) i.innerHTML=`Último correlativo conocido de <b>${blk}</b>: <b class="mono">${corrPad(m)}</b> · siguiente: <b class="mono">${corrPad(m+1)}</b>. <small>(No incluye los que el Excel calcula para registros sin etiqueta; revíselo en Gestión › Conteo.)</small>${viejo?' <small>· actualizando…</small>':''}`;
}
async function corrMax(blk){
  const i=$('#corrInfo'), tenia=!!CORR.all, fresco=tenia&&Date.now()-CORR.allT<60000;
  if(tenia) corrApply(blk,!fresco); else if(i) i.textContent='Consultando el último correlativo…';
  if(fresco) return;
  const ok=await corrWarm(true);
  if(CORR.blk!==blk) return;
  if(ok||CORR.all) corrApply(blk,false);
  else if(i) i.innerHTML='No se pudo consultar el último correlativo ('+esc(CORR.err||'sin respuesta')+'). <button type="button" class="btn sm" data-corr="retry">Reintentar</button>';
}
function corrOpen(){
  const u=curUbic(); if(!u) return;
  CORR.blk=''; CORR.max=null; CORR.sb=''; CORR.dAuto=false;
  $('#modalBody').innerHTML=`<div class="sec-h"><h2>🛠 Correcciones</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>
    <p class="hint">Agrega bienes que faltaron en <b>${esc(u)}</b> y usted elige los códigos (de qué correlativo a cuál). No cambia los registros existentes: crea uno nuevo con los códigos fijados. Luego créelos en SIGES.</p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <label class="f" style="grid-column:1/-1"><span>Familia (escriba el nombre o el código)</span><input data-ci="f" placeholder="Ej.: silla, pizarra, 1165" autocomplete="off"></label>
      <div id="corrFam" style="grid-column:1/-1;display:flex;flex-wrap:wrap;gap:6px;align-items:center"></div>
      <label class="f"><span>Del correlativo</span><input data-ci="d" inputmode="numeric" maxlength="4" placeholder="0408" autocomplete="off"></label>
      <label class="f"><span>Cantidad de bienes</span><input data-ci="q" inputmode="numeric" maxlength="3" value="1" autocomplete="off"></label>
      <label class="f"><span>Al correlativo (se calcula solo)</span><input data-ci="h" inputmode="numeric" maxlength="4" placeholder="igual al inicial" autocomplete="off"></label>
      <label class="f"><span>Estado</span><select data-ci="c"><option value="b">Bueno</option><option value="r">Regular</option></select></label>
      <label class="f" style="grid-column:1/-1"><span>Nota (opcional)</span><input data-ci="n" maxlength="200" placeholder="Ej.: faltaron por contar"></label>
    </div>
    <div class="hint" id="corrInfo" style="margin-top:8px"></div>
    <div id="corrSt" style="margin:8px 0;min-height:22px"></div>
    <div class="row"><button type="button" class="btn" data-corr="sug">Usar el último disponible</button><button type="button" class="btn primary" id="corrBtn" data-corr="ok" disabled>Agregar y fijar códigos</button></div>`;
  $('#modal').hidden=false; $('#modalBody').scrollTop=0; corrCalc(); corrWarm();
}
async function corrGuardar(){
  const r=corrCalc(); if(!r||CORR.busy) return;
  if(!online){ toast('Sin señal: esta corrección necesita conexión.'); return; }
  const u=curUbic(), c=CAT.get(r.blk), btn=$('#corrBtn');
  CORR.busy=true; btn.disabled=true; btn.textContent='Guardando…';
  try{
    const resp=await rawRunT(40000,'api_g_corregir',TOKEN,{ubic:u,blk:r.blk,bien:c?c.d:'',n:r.n,cal:corrQ('c')==='r'?'r':'b',codes:r.codes,nota:corrQ('n')});
    CORR.ult={u,blk:r.blk,d:c?c.d:'',codes:r.codes}; CORR.rot=(resp&&resp.rot)||''; if(CORR.rot==='ok'&&ROT.u===u) run('api_rot_ubic',u).then(d=>{ if(ROT.u===u){ ROT.data=d; rotRender(); } }).catch(()=>{}); try{ const last=parseInt(r.codes[r.n-1].split('-')[2],10)||0; CORR.all=CORR.all||{}; if(last>(CORR.all[r.blk]||0)) CORR.all[r.blk]=last; LS.set('corrAll',{t:CORR.allT||Date.now(),m:CORR.all}); corrWarm(true); }catch(e){}
    $('#modalBody').innerHTML=`<div class="sec-h"><h2>✓ Corrección guardada</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>
      <p>Se agregaron <b>${r.n}</b> bien(es) a <b>${esc(u)}</b> con los códigos <span class="mono">${r.codes[0]}</span> → <span class="mono">${r.codes[r.n-1]}</span>, ya fijados.</p>
      <p class="hint">Créelos en SIGES con esos códigos. En Gestión aparecen como NUEVO en Cargo masivo SIGES.</p>
      <p class="hint">${CORR.rot==='ok'?'✓ Ya aparecen en <b>Rotular</b> de esta aula; no hay que republicar nada.':CORR.rot&&CORR.rot.indexOf('cerrada')===0?'⚠ El aula está '+(CORR.rot==='cerrada:completada'?'cerrada':'en revisión')+': los códigos ya están en su plan, pero reábrala en Rotular para escribirlos.':CORR.rot==='sin plan'?'Esta aula aún no está publicada en Rotular: saldrán al publicarla en Gestión › Rotulado.':'Se guardó, pero no se pudo agregar a Rotular al instante: aparecerá cuando Gestión republique el aula (Gestión › Rotulado).'}</p>
      <div class="row"><button type="button" class="btn" data-corr="copy">Copiar códigos</button><button type="button" class="btn" data-corr="csv">Descargar CSV</button><button type="button" class="btn primary" data-close>Listo</button></div>`;
    sync().catch(()=>{});
  }catch(e){ toast(errMsg(e)); btn.disabled=false; corrCalc(); }
  finally{ CORR.busy=false; }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-corr]'); if(!b) return; const a=b.dataset.corr;
  if(a==='open') corrOpen();
  else if(a==='fam'){ const F=$('#modalBody [data-ci="f"]'), x=CAT.get(b.dataset.c); if(!F) return; F.value=b.dataset.c+' · '+(x?x.d:''); corrSync('f'); corrCalc(); }
  else if(a==='retry'){ if(CORR.blk) corrMax(CORR.blk); }
  else if(a==='sug'){ if(!CORR.blk){ toast('Primero escriba la familia.'); return; } if(CORR.max==null){ toast('Consultando el último correlativo…'); corrMax(CORR.blk); return; } const d=$('#modalBody [data-ci="d"]'); d.value=String(CORR.max+1).padStart(4,'0'); CORR.dAuto=true; corrSync('d',true); corrCalc(); }
  else if(a==='ok') corrGuardar();
  else if(a==='copy'){ (navigator.clipboard?navigator.clipboard.writeText(CORR.ult.codes.join('\n')):Promise.reject()).then(()=>toast('Códigos copiados'),()=>toast('No se pudo copiar. Use Descargar CSV.')); }
  else if(a==='csv'){ const q=s=>'"'+String(s).replace(/"/g,'""')+'"', u=CORR.ult, rows=[['Código','Descripción','Ubicación']].concat(u.codes.map(c=>[c,u.d,u.u]));
    const x=document.createElement('a'); x.href=URL.createObjectURL(new Blob(['﻿'+rows.map(r=>r.map(q).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})); x.download='correccion_'+u.blk+'_'+u.codes[0].slice(-4)+'-'+u.codes[u.codes.length-1].slice(-4)+'.csv'; x.click(); setTimeout(()=>URL.revokeObjectURL(x.href),4000); }
});
document.addEventListener('input',e=>{ if(e.target.closest('#modalBody [data-ci]')){ corrSync(e.target.dataset.ci); corrCalc(); } });
document.addEventListener('change',e=>{ if(e.target.closest('#modalBody [data-ci]')){ corrSync(e.target.dataset.ci); corrCalc(); } });
document.addEventListener('click',e=>{ const t=e.target.closest('.rt-th'); if(!t) return; e.preventDefault();
  $('#modalBody').innerHTML=`<div class="sec-h"><h2>Foto</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>${imgTag(t.dataset.big,'',1200,'')}`; $('#modal').hidden=false; });
/* ---------- lista de registros ---------- */
function renderItems(){
  const u=curUbic(), s=slug(u);
  $('#hdrLoc').textContent = u || 'Captura de Conteo';
  let list=u?rowsOf(s).sort((a,b)=>(a.creado||0)-(b.creado||0)):[];
  const st=STATE[s]; const cerr=!!(st&&st.cerrada);
  $('#listTitle').textContent = u ? 'Registros en '+u : 'Registros de la ubicación';
  const sup=(ME&&ME.lvl||1)>=2, lk=locked(u);
  renderRevBox(u);
  $('#corrBox').innerHTML = (u&&sup) ? '<div class="row" style="margin-top:14px"><button type="button" class="btn" data-corr="open" title="Agregar bienes que faltaron y elegir sus códigos">🛠 Correcciones</button></div>' : '';
  if(u&&sup) corrWarm();
  $('#lockLine').hidden=!lk; $('#btnSave').disabled=lk;
  const tot=list.reduce((a,r)=>({b:a.b+(+r.b||0),r:a.r+(+r.r||0),m:a.m+(+r.m||0)}),{b:0,r:0,m:0});
  const nRev=list.filter(r=>r.revisar).length, nFot=list.reduce((a,r)=>a+(r.fotos||[]).length,0);
  $('#listMeta').textContent = u ? (list.length+' registros'+(cerr?' · cerrada':(st&&st.enRev?' · esperando revisión':''))) : '';
  $('#kpis').innerHTML = u ? `<div class="kpi"><b>${tot.b+tot.r+tot.m}</b>bienes</div><div class="kpi b"><b>${tot.b}</b>buenos</div><div class="kpi r"><b>${tot.r}</b>regulares</div><div class="kpi m"><b>${tot.m}</b>malos</div><div class="kpi"><b>${nFot}</b>fotos</div>${nRev?`<div class="kpi"><b style="color:var(--warn)">${nRev}</b>por revisar</div>`:''}` : '';
  const al=[], byBlk={};
  list.forEach(r=>{ if(!r.etq&&r.blk) (byBlk[r.blk]=byBlk[r.blk]||[]).push(r); });
  Object.entries(byBlk).forEach(([k,l])=>{ if(l.length>1){ const c=CAT.get(k); al.push(`<div class="status warn">⚠ ${k} ${esc(c?c.d:'')} está registrado ${l.length} veces sin etiqueta. Si es el mismo bien, súmelos en un solo registro.</div>`); }});
  $('#locAlerts').innerHTML=al.join('');
  $('#inFiltro').hidden = list.length<6;
  const f=norm($('#inFiltro').value);
  if(f) list=list.filter(r=>norm([r.blk,bienDesc(r),r.etq,r.serie,r.marca,r.modelo,r.obs,r.motivo].join(' ')).includes(f));
  const dels=u?MINEDEL.filter(d=>d.ubic===u && canEdit(d)):[];
  $('#locAlerts').insertAdjacentHTML('beforeend', dels.length?`<details class="more"><summary>Eliminados en esta ubicación que puede restaurar (${dels.length})</summary><div style="display:flex;flex-direction:column;gap:6px">${dels.map(d=>`<div class="delrow"><span class="mono">${esc(d.blk||'¿?')}</span><span style="flex:1;min-width:0">${esc(d.blk?((CAT.get(d.blk)||{}).d||''):d.desc)} · ${d.cant} u.<br><span class="hint">${esc(d.del)}</span></span><button type="button" class="btn sm" data-restore="${esc(d.id)}">Restaurar</button></div>`).join('')}</div></details>`:'');
  if(!u){ $('#items').innerHTML='<div class="empty">Elija una ubicación para empezar.</div>'; return; }
  if(!list.length){ $('#items').innerHTML=`<div class="empty">${f?'Nada coincide con el filtro.':'Aún no hay registros aquí. Busque el primer bien arriba.'}</div>`; return; }
  const itemHTML=r=>{
    const v=r.etq?etqVerdict(r.etq,r.blk):null, d=r.etq?dupEtq(r.etq,r.id):[], chips=[];
    if(r.etq) chips.push(`<span class="chip ${v?v.cls:'mut'} mono">${esc(r.etq)}</span>`, v?`<span class="chip ${v.cls}">${esc(v.chip)}</span>`:'');
    else chips.push('<span class="chip mut">Sin etiqueta · código lo asigna el Excel</span>');
    if(d.length) chips.push(`<span class="chip bad">Etiqueta repetida: ${esc(d.join(', '))}</span>`);
    if(r.revisar) chips.push(`<span class="chip warn">Revisar: ${esc(r.motivo||'')}</span>`);
    if(r.inst) chips.push(`<span class="chip info">Inst. ${esc(r.inst)}</span>`);
    if(r.ref) chips.push(`<span class="chip ok">✓ Referencia validada</span>`);
    const mm=[r.marca,r.modelo].filter(Boolean).join(' · ')+(r.serie?' · S/N '+r.serie:'');
    if(r._p) chips.unshift('<span class="chip warn">⏳ Por enviar</span>');
    return `<div class="item${r.id===editingId?' editing':''}${r.revisar?' rev':''}${r._p?' pend':''}">
      <div class="t"><span class="mono">${esc(r.blk||'¿?')}</span><span class="d">${esc(bienDesc(r))}</span>${mm?`<div class="hint">${esc(mm)}</div>`:''}${r.obs?`<div class="hint">“${esc(r.obs)}”</div>`:''}</div>
      <div class="q"><span class="qb">${r.b||0}</span><span class="qr">${r.r||0}</span><span class="qm">${r.m||0}</span><span class="qt">${qty(r)}</span></div>
      ${(r.fotos||[]).length?`<div class="thumbs" style="grid-column:1/-1" data-refid="${esc(r.id)}" title="Ver en Referencias">${r.fotos.map(f=>imgTag(f.id,'',200,f.n)).join('')}</div>`:''}
      <div class="sub">${chips.join('')}<span>· ${esc((r.cont||'').split(' ')[0])}${r.editadoPor?' (editó '+esc(r.editadoPor.split(' ')[0])+')':''} · ${esc(r.fecha||'')}</span></div>
      <div class="acts" data-id="${esc(r.id)}"><button class="btn sm" data-a="copy" type="button">Duplicar</button>${canEdit(r)?'<button class="btn sm" data-a="edit" type="button">Editar</button><button class="btn sm danger" data-a="del" type="button">Eliminar</button>':`<span class="hint">${lk?'🔒 Ubicación cerrada: solo un supervisor puede reabrirla':'🔒 Solo quien lo registró (el mismo día) o un supervisor puede cambiarlo'}</span>`}</div>
    </div>`;
  };
  $('#items').innerHTML=agruparItems(list, itemHTML, !!f);
}
/* ---------- subtotal por rubro y familia ---------- */
const FAMOPEN=new Set(), FAMCLOSED=new Set();
function agruparItems(list, itemHTML, todoAbierto){
  const fam=new Map();
  list.forEach(r=>{ const k=r.blk||'¿?'; if(!fam.has(k)) fam.set(k,[]); fam.get(k).push(r); });
  const rub=new Map();
  [...fam.entries()].forEach(([k,rs])=>{ const c=CAT.get(k), ru=String((c&&c.r)||(k==='¿?'?'Fuera de catálogo':'Sin rubro')).trim(); if(!rub.has(ru)) rub.set(ru,[]); rub.get(ru).push([k,rs,c]); });
  const sum=rs=>rs.reduce((a,r)=>({b:a.b+(+r.b||0),r:a.r+(+r.r||0),m:a.m+(+r.m||0)}),{b:0,r:0,m:0});
  const pills=t=>`<span class="pill pb">${t.b}</span><span class="pill pr">${t.r}</span><span class="pill pm">${t.m}</span><span class="pill pt">${t.b+t.r+t.m}</span>`;
  const actual=chosen&&chosen.c, edit=editingId&&(list.find(r=>r.id===editingId)||{}).blk;
  return [...rub.entries()].sort((a,b)=>(a[0]==='Fuera de catálogo')-(b[0]==='Fuera de catálogo')||a[0].localeCompare(b[0],'es')).map(([ru,fs])=>{
    const t=sum(fs.flatMap(x=>x[1]));
    return `<div class="rgrp"><div class="rhead"><span>${esc(ru)}</span><span class="pills">${pills(t)}</span></div>`+fs.sort((a,b)=>a[0].localeCompare(b[0],'es',{numeric:true})).map(([k,rs,c])=>{
      const op=todoAbierto||FAMOPEN.has(k)||((k===actual||k===edit)&&!FAMCLOSED.has(k)), st=sum(rs), d=c?c.d:(k==='¿?'?'Bienes fuera de catálogo':bienDesc(rs[0]));
      return `<div class="fgrp${op?' open':''}"><button type="button" class="fhead" data-fam="${esc(k)}" aria-expanded="${op}"><span class="car">${op?'▾':'▸'}</span><span class="mono">${esc(k)}</span><b>${esc(d)}</b><span class="hint">${rs.length} reg.</span><span class="pills">${pills(st)}</span></button>${op?`<div class="items fitems">${rs.map(itemHTML).join('')}</div>`:''}</div>`;
    }).join('')+'</div>';
  }).join('');
}
async function onItemAct(e){
  const h=e.target.closest('button[data-fam]');
  if(h){ const k=h.dataset.fam; if(h.getAttribute('aria-expanded')==='true'){ FAMOPEN.delete(k); if(chosen&&chosen.c===k||(editingId&&(ROWS.get(editingId)||{}).blk===k)) FAMCLOSED.add(k); } else { FAMOPEN.add(k); FAMCLOSED.delete(k); } renderItems(); return; }
  const b=e.target.closest('button[data-a]'); if(!b) return;
  const id=b.parentElement.dataset.id, u=curUbic(), s=slug(u), r=(STATE[s]&&STATE[s].items[id]); if(!r) return;
  if((b.dataset.a==='edit'||b.dataset.a==='del') && !canEdit(r)){ toast('No puede cambiar este registro'); return; }
  if(b.dataset.a==='edit') return loadRow(r,false);
  if(b.dataset.a==='copy') return loadRow(r,true);
  if(b.dataset.a==='del'){
    if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='¿Seguro? Toque otra vez'; setTimeout(()=>{ if(b.isConnected){ b.dataset.armed=''; b.textContent='Eliminar'; } },3500); return; }
    const row=ROWS.get(id); if(row){ row.del='Eliminado · '+ME.nombre; row._p=1; }
    enqueue('api_deleteRow',[id], id, 'Eliminar '+(r.blk||'')+' '+bienDesc(r));
    if(editingId===id) resetForm();
    saveCache(); refreshUI();
    toast('Registro eliminado','Deshacer',()=>restoreLocal(id));
  }
}

/* ---------- ficha ---------- */
function seenSet(){
  const S=new Set();
  allRows().forEach(r=>{
    if(r.etq){ const L=lookupEtq(r.etq); if(L&&L.rec){ const t=qty(r);
      if(t>1 && L.by==='código'){ const [i,bk,c]=L.rec.code.split('-'); const w=c.length; for(let k=0;k< t;k++) S.add(norm(`${i}-${bk}-${String(+c+k).padStart(w,'0')}`)); }
      else S.add(norm(L.rec.code)); } }
    if(r.serie){ const x=SER.get(norm(r.serie)); if(x&&x!=='DUP') S.add(norm(x.code)); }
  });
  return S;
}
function renderFicha(){
  const u=curUbic(); $('#fichaTitle').textContent = u ? 'Ficha de '+u : 'Ficha — elija una ubicación';
  const ant={}, cnt={}, antL=INVBYUB.get(norm(u))||[];
  antL.forEach(r=>ant[r.blk]=(ant[r.blk]||0)+1);
  rowsOf(slug(u)).forEach(r=>{ const k=r.blk||'¿?'; cnt[k]=(cnt[k]||0)+qty(r); });
  const ks=[...new Set([...Object.keys(ant),...Object.keys(cnt)])].sort();
  const tC=Object.values(cnt).reduce((a,b)=>a+b,0);
  $('#fichaKpis').innerHTML = u ? `<div class="kpi"><b>${antL.length}</b>en inventario anterior</div><div class="kpi"><b>${tC}</b>contados</div><div class="kpi"><b>${ks.filter(k=>(cnt[k]||0)!==(ant[k]||0)).length}</b>bloques con diferencia</div>` : '';
  $('#fichaBody').innerHTML = !u ? '<tr><td colspan="5">Elija una ubicación en Capturar.</td></tr>' : (ks.length ? ks.map(k=>{ const a=ant[k]||0, c=cnt[k]||0, d=c-a, x=CAT.get(k);
    return `<tr class="${d>0?'diff-pos':d<0?'diff-neg':''}"><td class="mono">${k}</td><td>${esc(x?x.d:k==='¿?'?'Fuera de catálogo':'')}</td><td class="n">${a}</td><td class="n">${c}</td><td class="n dv">${d>0?'+':''}${d||'—'}</td></tr>`; }).join('') : '<tr><td colspan="5">Sin datos todavía.</td></tr>');
  const S=seenSet(), f=norm($('#antFiltro').value);
  let L=antL.slice().sort((a,b)=>a.code.localeCompare(b.code));
  $('#antMeta').textContent = u ? `${L.filter(r=>S.has(norm(r.code))).length} de ${L.length} vistos` : '';
  if(f) L=L.filter(r=>norm([r.code,r.desc,r.marca,r.modelo,r.serie].join(' ')).includes(f));
  $('#antBody').innerHTML = !u ? '' : (L.length ? L.slice(0,400).map(r=>`<tr><td class="mono">${esc(r.code)}</td><td>${esc(r.desc)}</td><td>${esc([r.marca,r.modelo].filter(Boolean).join(' '))}${r.serie?`<br><span class="mono hint">${esc(r.serie)}</span>`:''}</td><td>${esc((r.fecha||'').slice(0,10))}</td><td>${S.has(norm(r.code))?'<span class="chip ok">Sí</span>':'<span class="chip mut">No</span>'}</td></tr>`).join('') : '<tr><td colspan="5">Sin códigos anteriores en esta ubicación.</td></tr>');
}

/* ---------- avance ---------- */
function renderAvance(){
  const solo=$('#chkSoloAct').checked, U=allUbic(), L=U.filter(u=>!solo||u.a||u.nueva||u.huerfana), act=U.filter(u=>u.a||u.nueva);
  const st=s=>STATE[s]||{};
  const closed=act.filter(u=>st(slug(u.n)).cerrada).length, withData=act.filter(u=>rowsOf(slug(u.n)).length).length;
  const R=allRows(), nB=R.reduce((a,r)=>a+qty(r),0), nRev=R.filter(r=>r.revisar).length, nNew=U.filter(u=>u.nueva).length;
  const enRev=act.filter(u=>st(slug(u.n)).enRev).length;
  $('#avMeta').textContent=`${closed} de ${act.length} ubicaciones cerradas`;
  $('#avBar').style.width=(act.length?Math.round(100*closed/act.length):0)+'%';
  $('#avKpis').innerHTML=`<div class="kpi"><b>${closed}</b>cerradas</div><div class="kpi"><b style="color:var(--info)">${enRev}</b>esperando revisión</div><div class="kpi"><b>${Math.max(0,withData-closed-enRev)}</b>en proceso</div><div class="kpi"><b>${R.length}</b>registros</div><div class="kpi"><b>${nB}</b>bienes</div><div class="kpi"><b>${nRev}</b>por revisar</div>${nNew?`<div class="kpi"><b>${nNew}</b>ubicaciones nuevas</div>`:''}`;
  const P={}; R.forEach(r=>{ const k=r.cont||'(sin nombre)'; P[k]=P[k]||{n:0,b:0,f:0,v:0}; P[k].n++; P[k].b+=qty(r); P[k].f+=(r.fotos||[]).length; P[k].v+=r.revisar?1:0; });
  $('#avPers').innerHTML=Object.entries(P).sort((a,b)=>b[1].b-a[1].b).map(([k,p])=>`<tr><td>${esc(k)}</td><td class="n">${p.n}</td><td class="n">${p.b}</td><td class="n">${p.f}</td><td class="n">${p.v}</td></tr>`).join('')||'<tr><td colspan="5">Sin registros todavía.</td></tr>';
  $('#locList').innerHTML=L.map(u=>{ const s=slug(u.n), l=rowsOf(s), q=l.reduce((a,r)=>a+qty(r),0);
    const chip= st(s).cerrada?'<span class="chip ok">✓ Cerrada</span>': st(s).enRev?'<span class="chip info">🔔 Esperando revisión</span>': l.length?'<span class="chip warn">En proceso</span>':'<span class="chip mut">Pendiente</span>';
    return `<div class="locrow"><div class="nm">${esc(u.n)}${u.nueva?' <span class="chip warn">Nueva</span>':''}<small>${esc([u.t,u.z].filter(Boolean).join(' · '))} · ${l.length} reg. · ${q} bienes</small></div>${chip}<button class="btn sm" type="button" data-go="${esc(u.n)}">Abrir</button></div>`; }).join('');
}
async function doExport(){
  const msg=$('#expMsg'); msg.textContent='Generando…'; $('#btnExport').disabled=true;
  try{
    const r=await run('api_export');
    msg.textContent=`Hoja PEGAR_EN_CONTEO lista con ${r.n} registros.`+(r.nuevas.length?` Ubicaciones nuevas: ${r.nuevas.join(', ')}.`:'');
    $('#expLinks').innerHTML=`<a href="${esc(r.xlsx)}" target="_blank" rel="noopener">⬇ Descargar la hoja completa en Excel (.xlsx)</a><a href="https://docs.google.com/spreadsheets/d/${esc(REF.ssId)}/edit" target="_blank" rel="noopener">Abrir la hoja de Google</a><a href="${esc(REF.fotosUrl)}" target="_blank" rel="noopener">Abrir la carpeta de fotos</a>`;
  }catch(e){ msg.textContent='No se pudo generar: '+errMsg(e); }
  finally{ $('#btnExport').disabled=false; }
}

/* ---------- referencias: lo ya registrado como guía para todos ---------- */
const REFF={f:'all', blk:'', lim:40}; let refSig='';
const TIPOF={'':'Bien',ETIQUETA:'Etiqueta',SERIE:'Placa / serie',DANO:'Daño'};
function refsFor(c){ if(!c) return []; return allRows().filter(r=>r.id!==editingId && (r.fotos||[]).length && (c.free ? (!r.blk && norm(r.desc)===norm(c.d)) : r.blk===c.c)); }
const mainFoto = r => (r.fotos||[]).find(f=>!f.t) || (r.fotos||[])[0];
function refList(){
  const q=norm($('#refQ').value), solo=$('#refSoloFoto').checked;
  let L=allRows();
  if(solo) L=L.filter(r=>(r.fotos||[]).length);
  if(REFF.blk) L=L.filter(r=>REFF.blk==='¿?' ? !r.blk : r.blk===REFF.blk);
  const f=REFF.f;
  if(f==='val') L=L.filter(r=>r.ref);
  if(f==='rev') L=L.filter(r=>r.revisar);
  if(f==='sincat') L=L.filter(r=>!r.blk);
  if(f==='dano') L=L.filter(r=>(+r.m||0)>0 || (r.fotos||[]).some(x=>x.t==='DANO'));
  if(f==='reet') L=L.filter(r=>{ const v=r.etq?etqVerdict(r.etq,r.blk):null; return v&&v.one; });
  if(q){ const ws=q.split(' '); L=L.filter(r=>{ const c=CAT.get(r.blk)||{}; const k=norm([r.blk,c.d,c.r,r.desc,r.etq,r.marca,r.modelo,r.serie,r.obs,r.motivo,r.ubic,r.cont,r.ref&&r.ref.nota].join(' ')); return ws.every(w=>k.includes(w)); }); }
  return L.sort((a,b)=>(!!b.ref-!!a.ref) || ((b.ref&&b.ref.t||0)-(a.ref&&a.ref.t||0)) || ((b.creado||0)-(a.creado||0)));
}
function renderRefs(force){
  const L=refList();
  const sig=[L.length, L.slice(0,REFF.lim).map(r=>r.id+(r.ts||0)+(r.ref?1:0)+(r._p?1:0)+(r.fotos||[]).map(f=>f.id).join()).join('|'), REFF.lim].join('#');
  const all=allRows(), nF=all.filter(r=>(r.fotos||[]).length).length, nV=all.filter(r=>r.ref).length;
  $('#refMeta').textContent=`${nF} ${nF===1?'bien':'bienes'} con foto · ${nV} ${nV===1?'validado':'validados'}`;
  $$('#refFil .rf').forEach(b=>b.setAttribute('aria-pressed', b.dataset.rf===REFF.f));
  const bn=$('#refBlkNote');
  if(REFF.blk){ const c=CAT.get(REFF.blk); bn.hidden=false; bn.innerHTML=`<span>Mostrando solo <b>${esc(REFF.blk==='¿?'?'fuera de catálogo':REFF.blk+' '+(c?c.d:''))}</b> · ${L.length} resultado${L.length===1?'':'s'} <button type="button" class="btn sm ghost" id="refBlkX">Quitar filtro</button></span>`; $('#refBlkX').onclick=()=>{ REFF.blk=''; renderRefs(true); }; }
  else bn.hidden=true;
  if(!force && sig===refSig) return; refSig=sig;
  const V=L.slice(0,REFF.lim);
  $('#refGrid').innerHTML = V.length ? V.map(r=>{
    const c=CAT.get(r.blk)||{}, mf=mainFoto(r), n=(r.fotos||[]).length, v=r.etq?etqVerdict(r.etq,r.blk):null, ch=[];
    if(!r.blk) ch.push('<span class="chip warn">Fuera de catálogo</span>');
    if(v) ch.push(`<span class="chip ${v.cls}">${esc(v.chip)}</span>`);
    if(+r.m>0) ch.push(`<span class="chip bad">${r.m} malo${+r.m===1?'':'s'}</span>`);
    if(r.revisar) ch.push('<span class="chip warn">Por revisar</span>');
    if(r._p) ch.push('<span class="chip warn">⏳</span>');
    return `<button type="button" class="rcard${r.ref?' val':''}" data-refid="${esc(r.id)}">
      <div class="rimg">${mf?imgTag(mf.id,'',600,mf.n):'<span class="noimg">Sin foto</span>'}${r.ref?'<span class="vb">✓ Validada</span>':''}${n>1?`<span class="nf">${n} fotos</span>`:''}</div>
      <div class="rb"><div class="t"><span class="mono">${esc(r.blk||'¿?')}</span>${esc(bienDesc(r))}</div>
      ${ch.length?`<div class="chips">${ch.join('')}</div>`:''}
      <small>${esc(r.ubic)} · ${esc((r.cont||'').split(' ').slice(0,2).join(' '))} · ${esc(r.fecha||'')}${[r.marca,r.modelo].filter(Boolean).length?'<br>'+esc([r.marca,r.modelo].filter(Boolean).join(' · ')):''}</small></div></button>`;
  }).join('') : `<div class="empty" style="grid-column:1/-1">${all.length?'Nada coincide con la búsqueda o el filtro.':'Todavía no hay registros. A medida que el equipo registre bienes con foto, aparecerán aquí.'}</div>`;
  $('#refMore').hidden = L.length<=REFF.lim; $('#refMore').textContent=`Ver más (${L.length-REFF.lim} restantes)`;
}
function goRefs(blk, q){ REFF.blk=blk||''; REFF.f='all'; REFF.lim=40; $('#refQ').value=q||''; closeModal(); showTab('refs'); renderRefs(true); window.scrollTo({top:0}); }
let RV={id:null,i:0};
function openRef(id, i){
  const r=allRows().find(x=>x.id===id); if(!r){ toast('Ese registro ya no está disponible'); return; }
  RV={id, i:i||0};
  const F=r.fotos||[], f=F[RV.i], c=CAT.get(r.blk), v=r.etq?etqVerdict(r.etq,r.blk):null;
  const linkify=t=>esc(t).replace(/\b(\d{4})\b/g,(m,k)=>CAT.has(k)?`<button type="button" class="lnk" data-ficha="${k}">${k}</button>`:m);
  const crit = c ? [['Definición',c.def],['Rasgo que decide',c.ras],['No confundir con',c.noc],['Registrar',c.reg],['Medidas típicas',c.med]].filter(x=>x[1]) : [];
  const same = r.blk ? allRows().filter(x=>x.blk===r.blk && (x.fotos||[]).length).length : allRows().filter(x=>!x.blk && norm(x.desc)===norm(r.desc) && (x.fotos||[]).length).length;
  const datos=[['Ubicación',esc(r.ubic)],['Fecha',esc(r.fecha||'')],['Contado por',esc(r.cont||'')],r.editadoPor?['Editado por',esc(r.editadoPor)]:null,
    ['Etiqueta', r.etq?`<span class="mono">${esc(r.etq)}</span>${v?` <span class="chip ${v.cls}">${esc(v.chip)}</span>`:''}`:'Sin etiqueta (código lo asigna el Excel)'],
    ['Cantidades',`<span style="color:var(--b)">${r.b||0} buenos</span> · <span style="color:var(--r)">${r.r||0} regulares</span> · <span style="color:var(--m)">${r.m||0} malos</span>`],
    (r.marca||r.modelo||r.serie)?['Marca / modelo / serie',esc([r.marca,r.modelo].filter(Boolean).join(' · ')+(r.serie?' · S/N '+r.serie:''))]:null,
    r.inst?['Institución',esc(r.inst)]:null, r.obs?['Observaciones',esc(r.obs)]:null, r.revisar?['Revisión',`<span class="chip warn">${esc(r.motivo||'Por revisar')}</span>`]:null].filter(Boolean);
  const sup=ME&&(ME.lvl||1)>=2;
  const valHtml = r.ref
    ? `<div class="status ok"><b>✓ Referencia validada</b><span>Por ${esc(r.ref.por)} · ${fdt(r.ref.t)}</span>${r.ref.nota?`<span><b>Criterio:</b> ${esc(r.ref.nota)}</span>`:''}</div>${sup?'<div class="row"><button type="button" class="btn sm ghost" id="refUnval">Quitar validación</button></div>':''}`
    : (sup ? `<label class="f"><span>Criterio usado (opcional, lo verán todos)</span><textarea id="refNota" placeholder="Ej.: es 1154 y no 1153 porque la paleta es fija; medir el asiento"></textarea></label><div class="row"><button type="button" class="btn primary" id="refVal" style="flex:1">✓ Validar como referencia</button></div>`
           : '<span class="hint">Aún no está validada por un supervisor: úsela como guía con cuidado.</span>');
  $('#modalBody').innerHTML=`<div class="sec-h"><h2><span class="mono" style="color:var(--warn)">${esc(r.blk||'¿?')}</span> ${esc(bienDesc(r))}</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>
    ${F.length?`<div class="rview">${imgTag(f.id,'',1600,f.n)}${F.length>1?'<button type="button" class="nav p" data-rv="-1" aria-label="Foto anterior">‹</button><button type="button" class="nav n" data-rv="1" aria-label="Foto siguiente">›</button>':''}</div>
    <div class="rcap"><span><b>${esc(TIPOF[f.t||'']||f.t)}</b> · foto ${RV.i+1} de ${F.length} · tomada por <b>${esc(f.p||r.cont||'')}</b>${f.d?' · '+fdt(f.d):(r.fecha?' · '+esc(r.fecha):'')}${String(f.id).startsWith('local:')?' · ⏳ sin subir':''}</span><span class="mono">${esc(f.n)}</span></div>
    ${F.length>1?`<div class="rstrip">${F.map((x,k)=>`<button type="button" data-rvi="${k}" aria-current="${k===RV.i}">${imgTag(x.id,'',200,x.n)}</button>`).join('')}</div>`:''}`:'<div class="empty">Este registro no tiene fotos.</div>'}
    <div class="rsec"><h3>Validación</h3>${valHtml}</div>
    <div class="rsec"><h3>Criterio del catálogo</h3>${c?`<div class="rcrit">${c.img?imgTag(c.img,'',600,c.d).replace('<img','<img data-ficha="'+c.c+'" title="Abrir ficha"'):''}<div style="min-width:0"><b><span class="mono" style="color:var(--warn)">${esc(c.c)}</span> ${esc(c.d)}</b><br><span class="hint">${esc(c.r||'')}</span>${crit.length?`<dl class="fdl" style="margin-top:8px">${crit.map(([k,x])=>`<dt>${k}</dt><dd>${linkify(x)}</dd>`).join('')}</dl>`:''}</div></div>`
      : '<div class="status warn">Fuera del catálogo: se registró con descripción libre y queda para que el encargado le asigne bloque.</div>'}</div>
    <div class="rsec"><h3>Datos del registro</h3><dl class="fdl">${datos.map(([k,x])=>`<dt>${k}</dt><dd>${x}</dd>`).join('')}</dl></div>
    <div class="row"><button type="button" class="btn primary" id="refUse" style="flex:1 1 200px">Registrar uno igual</button>${same>1?`<button type="button" class="btn" id="refSame" style="flex:1 1 200px">Ver las ${same} referencias de este bien</button>`:''}<button type="button" class="btn ghost" id="refLoc" style="flex:1 1 200px">Ir a ${esc(r.ubic)}</button></div>`;
  $('#modal').hidden=false; $('#modalBody').scrollTop=0;
  const mb=$('#modalBody');
  mb.querySelectorAll('[data-rv]').forEach(b=>b.onclick=()=>{ const k=(RV.i+(+b.dataset.rv)+F.length)%F.length; openRef(id,k); });
  mb.querySelectorAll('[data-rvi]').forEach(b=>b.onclick=()=>openRef(id,+b.dataset.rvi));
  const bv=$('#refVal'); if(bv) bv.onclick=()=>{ setRef(id,true,$('#refNota').value.trim()); openRef(id,RV.i); toast('Referencia validada: todos la verán con ✓'); };
  const bu=$('#refUnval'); if(bu) bu.onclick=()=>{ if(bu.dataset.armed!=='1'){ bu.dataset.armed='1'; bu.textContent='¿Quitar la validación? Toque otra vez'; setTimeout(()=>{ if(bu.isConnected){ bu.dataset.armed=''; bu.textContent='Quitar validación'; } },3500); return; } setRef(id,false,''); openRef(id,RV.i); toast('Validación quitada'); };
  $('#refUse').onclick=()=>{ closeModal(); showTab('cap'); if(editingId) resetForm(); choose(r.blk?(CAT.get(r.blk)||{c:r.blk,d:r.desc}):{free:true,d:r.desc}); $('#frm').scrollIntoView({behavior:'smooth'}); setTimeout(()=>$('#inEtq').focus(),300); toast('Bien elegido igual que la referencia'); };
  const bs=$('#refSame'); if(bs) bs.onclick=()=>r.blk?goRefs(r.blk,''):goRefs('¿?',r.desc);
  $('#refLoc').onclick=()=>{ closeModal(); $('#selUbic').value=r.ubic; LS.set('ubic',r.ubic); showTab('cap'); window.scrollTo({top:0}); };
}
function setRef(id,on,nota){
  const row=ROWS.get(id); if(row){ row.ref = on?{por:ME.nombre,t:Date.now(),nota}:null; row._p=1; }
  enqueue('api_setRef',[id,on,nota], id, (on?'Validar referencia ':'Quitar validación ')+(row?(row.blk||'')+' '+bienDesc(row):''));
  saveCache(); refreshUI(); renderRefs(true);
}
function wireRefs(){
  let qT; $('#refQ').oninput=()=>{ clearTimeout(qT); qT=setTimeout(()=>{ REFF.lim=40; renderRefs(true); },150); };
  $('#refSoloFoto').onchange=()=>renderRefs(true);
  $('#refFil').onclick=e=>{ const b=e.target.closest('[data-rf]'); if(!b) return; REFF.f=b.dataset.rf; REFF.lim=40; renderRefs(true); };
  $('#refMore').onclick=()=>{ REFF.lim+=40; renderRefs(true); };
  document.addEventListener('click',e=>{
    const g=e.target.closest('[data-refgo]'); if(g&&chosen){ e.preventDefault(); chosen.free?goRefs('¿?',chosen.d):goRefs(chosen.c,''); return; }
    const c=e.target.closest('[data-refid]'); if(c && !e.target.closest('#modal')){ e.preventDefault(); openRef(c.dataset.refid,0); }
  });
}

/* ---------- revisión de ubicaciones: el contador la pide, el supervisor la atiende y la cierra ---------- */
const ago = t => { if(!t) return ''; const m=Math.round((Date.now()-t)/60000); return m<1?'hace un momento':m<60?`hace ${m} min`:m<1440?`hace ${Math.floor(m/60)} h ${m%60} min`:fdt(t); };
const first2 = n => String(n||'').split(' ').slice(0,2).join(' ');
function locRev(u, accion, nota){
  let l=LOCS.find(x=>x.n===u); if(!l){ l={n:u,t:'',z:'',a:true,nueva:true,fotos:[],i:LOCS.length}; LOCS.push(l); }
  const now=Date.now(), me={por:ME.nombre,t:now};
  if(accion==='solicitar'){ l.enRev=true; l.rev={sol:{...me,uid:ME.id,nota}}; }
  if(accion==='cancelar'){ l.enRev=false; l.rev={...(l.rev||{}),res:{tipo:'cancelada',...me,nota}}; }
  if(accion==='atender'){ l.rev={...(l.rev||{}),ate:me}; }
  if(accion==='devolver'){ l.enRev=false; l.cerrada=false; l.rev={...(l.rev||{}),res:{tipo:'devuelta',...me,nota}}; }
  if(accion==='cerrar'){ const r0=l.rev&&l.rev.sol&&!l.rev.res?l.rev:{sol:null}; l.enRev=false; l.cerrada=true; l.rev={...r0,res:{tipo:'cerrada',...me,nota}}; }
  if(accion==='reabrir'){ l.cerrada=false; l.rev={...(l.rev||{}),res:{tipo:'reabierta',...me,nota}}; }
  const lbl={solicitar:'Solicitar revisión',cancelar:'Cancelar solicitud',atender:'Voy para allá',devolver:'Devolver',cerrar:'Cerrar',reabrir:'Reabrir'}[accion]||accion;
  enqueue('api_revision',[u,accion,nota||''],'',lbl+' · '+u);
  markSeen(revKeys(l)); saveCache(); refreshUI();
}
function renderRevBox(u){
  const box=$('#revBox'); if(!u||!ME){ box.hidden=true; return; }
  const st=STATE[slug(u)]||{}, rv=st.rev||{}, sup=(ME.lvl||1)>=2, mine=!!(rv.sol&&rv.sol.uid===ME.id);
  const mode=box.dataset.mode||'', h=[];
  if(st.cerrada){
    const r=rv.res||{};
    h.push(`<div class="status ok"><b>✓ Ubicación cerrada</b><span>${r.por?'Revisada y cerrada por '+esc(r.por)+' · '+esc(ago(r.t)):'Cerrada'}${rv.sol?' · revisión pedida por '+esc(first2(rv.sol.por)):''}</span>${r.nota?`<span>“${esc(r.nota)}”</span>`:''}</div>`);
    if(sup) h.push(`<div class="row"><button type="button" class="btn sm" data-rva="reabrir">Reabrir ubicación</button></div>`);
  } else if(st.enRev){
    const s0=rv.sol||{};
    h.push(`<div class="status info"><b>🔔 Esperando revisión</b><span>Pedida por ${esc(s0.por||'')} · ${esc(ago(s0.t))}</span>${s0.nota?`<span>“${esc(s0.nota)}”</span>`:''}<span>${rv.ate?`🚶 <b>${esc(rv.ate.por)}</b> va en camino (${esc(ago(rv.ate.t))})`:'Todavía nadie la atiende.'}</span></div>`);
    if(sup) h.push(`<div class="row">${rv.ate&&rv.ate.por===ME.nombre?'':'<button type="button" class="btn sm" data-rva="atender">🚶 Voy para allá</button>'}<button type="button" class="btn sm primary" data-rva="cerrar">✓ Cerrar (revisada)</button><button type="button" class="btn sm" data-rva="devolver-open">↩ Devolver con observaciones</button></div>`);
    else if(mine) h.push(`<div class="row"><button type="button" class="btn sm ghost" data-rva="cancelar">Cancelar solicitud</button></div><span class="hint">Mientras espera puede seguir corrigiendo. Cuando el supervisor la cierre, ya no se podrá cambiar.</span>`);
  } else {
    const r=rv.res;
    if(r && r.tipo==='devuelta') h.push(`<div class="status warn"><b>↩ Devuelta por ${esc(r.por)}</b><span>${esc(ago(r.t))}</span><span>Corregir: “${esc(r.nota)}”</span></div>`);
    if(r && r.tipo==='reabierta') h.push(`<div class="status info"><span>Reabierta por ${esc(r.por)} · ${esc(ago(r.t))}${r.nota?' · “'+esc(r.nota)+'”':''}</span></div>`);
    if(sup) h.push(`<div class="row"><button type="button" class="btn sm primary" data-rva="cerrar">✓ Cerrar ubicación (revisada)</button></div>`);
    else h.push(`<div class="row"><button type="button" class="btn sm primary" data-rva="solicitar-open">🔔 Solicitar revisión</button></div><span class="hint">Cuando termine de contar aquí, pida la revisión: le llega al supervisor y él la cierra.</span>`);
  }
  if(mode){
    const t={solicitar:['Nota para el supervisor (opcional)','Ej.: falta abrir el armario con llave; 3 bienes fuera de catálogo','Enviar solicitud'],devolver:['Qué hay que corregir (obligatorio)','Ej.: faltan las sillas del fondo; revisar etiqueta del proyector','Devolver al contador']}[mode];
    if(t) h.push(`<div class="panel"><label class="f"><span>${t[0]}</span><textarea id="revNota" placeholder="${esc(t[1])}"></textarea></label><div class="row"><button type="button" class="btn sm primary" data-rva="send">${t[2]}</button><button type="button" class="btn sm ghost" data-rva="close">Cancelar</button></div></div>`);
  }
  const html=h.join(''); if(box.__h!==html+mode){ const keep=$('#revNota')?$('#revNota').value:''; box.innerHTML=html; box.__h=html+mode; if($('#revNota')){ $('#revNota').value=keep; } }
  box.hidden=false;
}
function wireRev(){
  $('#revBox').addEventListener('click',e=>{
    const b=e.target.closest('[data-rva]'); if(!b) return; const u=curUbic(); if(!u) return; const a=b.dataset.rva, box=$('#revBox');
    if(a==='solicitar-open'){ box.dataset.mode='solicitar'; renderRevBox(u); setTimeout(()=>$('#revNota')&&$('#revNota').focus(),50); return; }
    if(a==='devolver-open'){ box.dataset.mode='devolver'; renderRevBox(u); setTimeout(()=>$('#revNota')&&$('#revNota').focus(),50); return; }
    if(a==='close'){ box.dataset.mode=''; renderRevBox(u); return; }
    if(a==='send'){ const n=($('#revNota').value||'').trim(), m=box.dataset.mode;
      if(m==='devolver' && n.length<3){ toast('Escriba qué hay que corregir'); return; }
      box.dataset.mode=''; locRev(u, m, n); toast(m==='solicitar'?'Revisión solicitada: se avisó a los supervisores':'Ubicación devuelta al contador'); return; }
    if((a==='cerrar'||a==='reabrir'||a==='cancelar') && b.dataset.armed!=='1'){ const t=b.textContent; b.dataset.armed='1'; b.textContent=a==='cerrar'?'¿Cerrar? Los contadores ya no podrán cambiarla. Toque otra vez':a==='reabrir'?'¿Reabrir? Toque otra vez':'¿Cancelar la solicitud? Toque otra vez'; setTimeout(()=>{ if(b.isConnected&&b.dataset.armed==='1'){ b.dataset.armed=''; b.textContent=t; } },4000); return; }
    locRev(u, a, ''); toast({cerrar:'Ubicación cerrada',reabrir:'Ubicación reabierta',cancelar:'Solicitud cancelada',atender:'Se avisó que va en camino'}[a]||'Listo');
  });
  $('#btnBell').onclick=openBell;
  chWire();
  $('#revAlert').addEventListener('click',e=>{
    const b=e.target.closest('[data-ra]'); if(!b) return; const k=b.dataset.k, u=b.dataset.u, a=b.dataset.ra;
    markSeen([k]);
    if(a==='go'){ locRev(u,'atender',''); goLoc(u); toast('Se avisó que va en camino'); }
    if(a==='ver') goLoc(u);
    if(a==='rver'){ showTab('rot'); rotOpen(u); }
    if(a==='ayok'){ run('api_g_rotAyudaOk',u,b.dataset.id).then(rotPollSup).catch(e=>toast(errMsg(e))); }
    revNotices();
  });
  setInterval(rotPollSup,60000); setTimeout(rotPollSup,2500);
  const unlock=()=>{ try{ const C=window.__ac||(window.__ac=new (window.AudioContext||window.webkitAudioContext)()); if(C.state==='suspended') C.resume(); }catch(e){} };
  document.addEventListener('pointerdown',unlock,{once:true});
}
function goLoc(u){ closeModal(); $('#selUbic').value=u; LS.set('ubic',u); showTab('cap'); setTimeout(()=>{ const b=$('#revBox'); if(b&&!b.hidden) b.scrollIntoView({behavior:'smooth',block:'center'}); },150); }
const pendingRevs = () => LOCS.filter(l=>l.enRev && !l.cerrada && l.rev && l.rev.sol).sort((a,b)=>a.rev.sol.t-b.rev.sol.t);
function openBell(){
  const P=pendingRevs();
  $('#modalBody').innerHTML=`<div class="sec-h"><h2>🔔 Solicitudes de revisión</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>
    ${P.length?P.map(l=>{ const r=l.rev; return `<div class="rqi"><div class="row"><b style="font-size:16px">${esc(l.n)}</b><span class="hint">${esc(ago(r.sol.t))}</span></div>
      <span>Pedida por <b>${esc(r.sol.por)}</b>${r.sol.nota?' · “'+esc(r.sol.nota)+'”':''}</span>
      <span class="hint">${r.ate?'🚶 '+esc(r.ate.por)+' va en camino ('+esc(ago(r.ate.t))+')':'Nadie la atiende todavía'}</span>
      <div class="row">${r.ate&&r.ate.por===ME.nombre?'':`<button type="button" class="btn sm primary" data-bl="go" data-u="${esc(l.n)}">🚶 Voy para allá</button>`}<button type="button" class="btn sm" data-bl="ver" data-u="${esc(l.n)}">Abrir ${esc(l.n)}</button></div></div>`; }).join('')
      :(RPEND.length?'':'<div class="empty">No hay ubicaciones esperando revisión.</div>')}
    ${RPEND.length?`<h3 style="margin:12px 0 6px">🏷 Rotulado</h3>`+RPEND.map(x=>`<div class="rqi"><div class="row"><b style="font-size:16px">${esc(x.u)}</b><span class="hint">${esc(ago(x.t))}</span></div><span>${x.tipo==='ayu'?'🆘 Pide ayuda':'✅ Pide revisión'}: <b>${esc(x.p||'')}</b>${x.n?' · “'+esc(x.n)+'”':''}</span><div class="row"><button type="button" class="btn sm primary" data-bl="rot" data-u="${esc(x.u)}">Abrir ${esc(x.u)}</button>${x.tipo==='ayu'?`<button type="button" class="btn sm" data-bl="ayok" data-u="${esc(x.u)}" data-id="${esc(x.id)}">✓ Atendida</button>`:''}</div></div>`).join(''):''}`;
  $('#modal').hidden=false;
  $('#modalBody').querySelectorAll('[data-bl]').forEach(b=>b.onclick=()=>{ const u=b.dataset.u;
    if(b.dataset.bl==='rot'){ closeModal(); showTab('rot'); rotOpen(u); return; }
    if(b.dataset.bl==='ayok'){ run('api_g_rotAyudaOk',u,b.dataset.id).then(async()=>{ await rotPollSup(); openBell(); }).catch(e=>toast(errMsg(e))); return; } const l=LOCS.find(x=>x.n===u); markSeen(l?revKeys(l):[]); if(b.dataset.bl==='go'){ locRev(u,'atender',''); toast('Se avisó que va en camino'); } goLoc(u); });
}
/* avisos: el supervisor ve solicitudes nuevas; el contador ve cuando lo atienden, lo devuelven o lo cierran */
const seenKey = () => 'revSeen:'+(ME?ME.id:'');
function seenSet2(){ return new Set(LS.get(seenKey(),[])); }
function markSeen(keys){ if(!keys||!keys.length) return; const S=seenSet2(); keys.forEach(k=>S.add(k)); LS.set(seenKey(),[...S].slice(-300)); }
function revKeys(l){ const r=l.rev||{}, k=[]; if(r.sol) k.push(l.n+'|s|'+r.sol.t); if(r.ate) k.push(l.n+'|a|'+r.ate.t); if(r.res) k.push(l.n+'|r|'+r.res.t); return k; }
const RANG=new Set(); let revInit=false;
/* Avisos de Rotulado para el encargado: quienes rotulan piden revisión o ayuda y le llega a la campana a todo supervisor/administrador */
let RPEND=[];
async function rotPollSup(){
  if(!ME||(ME.lvl||1)<2||document.visibilityState!=='visible') return;
  try{ const r=await run('api_rot_estado'), L=[];
    (r.ubics||[]).forEach(e=>{ if(e.rev&&e.rev.e==='revision'&&e.rev.pid!==ME.id) L.push({k:'rot|'+e.u+'|r|'+e.rev.t,u:e.u,tipo:'rev',p:e.rev.p,n:e.rev.n,t:e.rev.t});
      (e.ayu||[]).forEach(a=>{ if(a.pid!==ME.id) L.push({k:'rot|'+a.id,u:e.u,tipo:'ayu',p:a.p,n:a.n,t:a.t,id:a.id}); }); });
    RPEND=L; revNotices(); }catch(e){}
}
function revNotices(){
  if(!ME||!LOCS.length) return;
  const sup=(ME.lvl||1)>=2, S=seenSet2(), items=[];
  if(!LS.get(seenKey(),null) && !revInit){ // primera vez en este dispositivo: no avisar lo viejo del contador
    const old=[]; LOCS.forEach(l=>revKeys(l).forEach(k=>{ if(!(sup && l.enRev && k.includes('|s|'))) old.push(k); })); LS.set(seenKey(),old);
  }
  revInit=true;
  const P=pendingRevs();
  if(sup){
    const bd=$('#bellBadge'); bd.hidden=!P.length; bd.textContent=P.length;
    bd.hidden=!(P.length+RPEND.length); bd.textContent=P.length+RPEND.length;
    RPEND.forEach(x=>{ if(S.has(x.k)) return; items.push({k:x.k,u:x.u,cls:x.tipo==='ayu'?'warn':'',rot:1,id:x.id||'',ayu:x.tipo==='ayu',h:x.tipo==='ayu'?`🆘 ${esc(x.u)}: ${esc((x.p||'').split(' ')[0])} pide ayuda (rotulado)`:`🏷 ${esc(x.u)} pide revisión (rotulado)`,b:`${esc(x.p||'')} · ${esc(ago(x.t))}${x.n?' · “'+esc(x.n)+'”':''}`}); });
    P.forEach(l=>{ const r=l.rev, k=l.n+'|s|'+r.sol.t; if(!S.has(k) && r.sol.uid!==ME.id) items.push({k,u:l.n,cls:'',h:`🔔 ${esc(l.n)} solicita revisión`,b:`${esc(r.sol.por)} · ${esc(ago(r.sol.t))}${r.sol.nota?' · “'+esc(r.sol.nota)+'”':''}${r.ate?'<br>🚶 '+esc(r.ate.por)+' ya va en camino':''}`,go:!r.ate}); });
  }
  LOCS.forEach(l=>{ const r=l.rev; if(!r||!r.sol||r.sol.uid!==ME.id) return;
    if(r.ate && l.enRev){ const k=l.n+'|a|'+r.ate.t; if(!S.has(k) && r.ate.por!==ME.nombre) items.push({k,u:l.n,cls:'ok',h:`🚶 ${esc(r.ate.por)} va en camino a ${esc(l.n)}`,b:esc(ago(r.ate.t))}); }
    if(r.res && (r.res.tipo==='devuelta'||r.res.tipo==='cerrada') && r.res.por!==ME.nombre){ const k=l.n+'|r|'+r.res.t; if(!S.has(k)) items.push({k,u:l.n,cls:r.res.tipo==='devuelta'?'warn':'ok',h:r.res.tipo==='devuelta'?`↩ ${esc(l.n)} fue devuelta por ${esc(r.res.por)}`:`✓ ${esc(l.n)} fue revisada y cerrada por ${esc(r.res.por)}`,b:(r.res.nota?'“'+esc(r.res.nota)+'” · ':'')+esc(ago(r.res.t))}); }
  });
  const box=$('#revAlert');
  if(!items.length){ box.hidden=true; box.innerHTML=''; return; }
  box.innerHTML=items.map(x=>`<div class="ra ${x.cls}"><b class="h">${x.h}</b><span>${x.b}</span><div class="row">${x.go?`<button type="button" class="btn sm primary" data-ra="go" data-k="${esc(x.k)}" data-u="${esc(x.u)}">🚶 Voy para allá</button>`:''}${x.ayu?`<button type="button" class="btn sm" data-ra="ayok" data-k="${esc(x.k)}" data-u="${esc(x.u)}" data-id="${esc(x.id)}">✓ Atendida</button>`:''}<button type="button" class="btn sm" data-ra="${x.rot?'rver':'ver'}" data-k="${esc(x.k)}" data-u="${esc(x.u)}">${x.rot?'Abrir':'Ver'} ${esc(x.u)}</button><button type="button" class="btn sm ghost" data-ra="ok" data-k="${esc(x.k)}" data-u="${esc(x.u)}">Entendido</button></div></div>`).join('');
  box.hidden=false;
  const fresh=items.filter(x=>!RANG.has(x.k)); fresh.forEach(x=>RANG.add(x.k));
  if(fresh.length) ping();
}
function ping(){
  try{ navigator.vibrate && navigator.vibrate([250,120,250,120,250]); }catch(e){}
  try{ const C=window.__ac||(window.__ac=new (window.AudioContext||window.webkitAudioContext)()); if(C.state==='suspended') C.resume();
    [0,.28].forEach(d=>{ const o=C.createOscillator(), g=C.createGain(); o.type='sine'; o.frequency.value=d?1175:880; const t0=C.currentTime+d; g.gain.setValueAtTime(.0001,t0); g.gain.exponentialRampToValueAtTime(.35,t0+.02); g.gain.exponentialRampToValueAtTime(.0001,t0+.25); o.connect(g); g.connect(C.destination); o.start(t0); o.stop(t0+.27); }); }catch(e){}
  const b=$('#btnBell'); if(b&&!b.hidden){ b.classList.remove('ring'); void b.offsetWidth; b.classList.add('ring'); }
}

/* ---------- Chat de trabajo: un canal para todo el equipo, con mensajes y fotos ---------- */
const CH={msgs:[],del:new Set(),last:0,mas:false,loaded:false,files:[],sending:false,busy:false,env:null,v:'',act:Date.now(),prev:'cap'};
const chSeenKey=()=>'chatSeen:'+(ME?ME.id:'');
const chAbierto=()=>!$('#tab-chat').hidden;
const chDia=t=>{ const d=new Date(t), h=new Date(), a=new Date(h.getFullYear(),h.getMonth(),h.getDate()-1); const f=x=>x.toDateString(); return f(d)===f(h)?'Hoy':f(d)===f(a)?'Ayer':d.toLocaleDateString('es-SV',{weekday:'long',day:'numeric',month:'long'}); };
const chHora=t=>new Date(t).toLocaleTimeString('es-SV',{hour:'2-digit',minute:'2-digit'});
const chTxt=x=>esc(x).replace(/(https?:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
function chBadge(){
  const seen=LS.get(chSeenKey(),0), n=CH.msgs.filter(m=>m.t>seen&&ME&&m.pid!==ME.id&&!CH.del.has(m.id)).length, b=$('#chBadge');
  b.hidden=!n||chAbierto(); b.textContent=n>99?'99+':n;
}
function chVisto(){ if(CH.last) LS.set(chSeenKey(),CH.last); chBadge(); }
function chRender(abajo){
  const box=$('#chList'); if(!box) return;
  const nearBottom=box.scrollHeight-box.scrollTop-box.clientHeight<120;
  let dia='', h=[];
  if(CH.mas) h.push('<button type="button" class="btn sm ghost ch-more" data-ch="mas">Ver mensajes anteriores</button>');
  const L=CH.msgs.filter(m=>!CH.del.has(m.id));
  if(!L.length&&!CH.env) h.push(`<div class="empty">${CH.loaded?'Todavía no hay mensajes. Escriba el primero.':'Cargando…'}</div>`);
  const una=(m,env)=>{ const me=ME&&m.pid===ME.id, puede=!env&&(me||(ME&&(ME.lvl||1)>=2));
    return `<div class="ch-m${me?' me':''}${env?' env':''}" data-id="${esc(m.id)}">${me?'':`<span class="ch-n">${esc(m.p)} <i>· ${esc(m.rol||'')}</i></span>`}${m.x?chTxt(m.x):''}${(m.f||[]).map(id=>imgTag(id,'ch-img',600,'foto')).join('')}<small><span>${env?'⏳ enviando…':chHora(m.t)}</span>${puede?`<button type="button" data-ch="del" data-id="${esc(m.id)}" title="Borrar">🗑</button>`:''}</small></div>`; };
  L.forEach(m=>{ const d=chDia(m.t); if(d!==dia){ dia=d; h.push(`<div class="ch-day">${esc(d)}</div>`); } h.push(una(m,false)); });
  if(CH.env) h.push(una(CH.env,true));
  box.innerHTML=h.join('');
  if(abajo||nearBottom) box.scrollTop=box.scrollHeight;
}
async function chLoad(){
  if(CH.busy||!ME) return; CH.busy=true;
  try{
    const ini=!CH.loaded, r=await run('api_chat_list',ini?0:CH.last,0); CH.v=r.v||'';
    r.del.forEach(id=>CH.del.add(id));
    const ya=new Set(CH.msgs.map(m=>m.id)), nuevos=r.msgs.filter(m=>!ya.has(m.id));
    if(ini){ CH.msgs=r.msgs; CH.mas=r.mas; CH.loaded=true; if(!LS.get(chSeenKey(),0)&&r.msgs.length) LS.set(chSeenKey(),r.msgs[r.msgs.length-1].t); }
    else CH.msgs=CH.msgs.concat(nuevos);
    if(CH.msgs.length) CH.last=Math.max(CH.last,CH.msgs[CH.msgs.length-1].t);
    const ajenos=nuevos.filter(m=>ME&&m.pid!==ME.id&&!CH.del.has(m.id));
    if(ajenos.length) CH.act=Date.now();
    if(!ini&&ajenos.length&&!chAbierto()){ ping(); const m=ajenos[ajenos.length-1]; toast('💬 '+(m.p||'').split(' ')[0]+': '+(m.x?m.x.slice(0,60):'📷 foto')); }
    if(chAbierto()){ chRender(ini||!!ajenos.length); chVisto(); } else chBadge();
  }catch(e){ if(!CH.loaded&&chAbierto()) $('#chList').innerHTML=`<div class="empty">${esc(errMsg(e))}</div>`; }
  finally{ CH.busy=false; }
}
function chOpen(){ CH.act=Date.now(); chRender(true); chVisto(); chLoad().then(()=>{ const b=$('#chList'); if(b) b.scrollTop=b.scrollHeight; }); }
function chPrev(){
  const p=$('#chPrev'); p.hidden=!CH.files.length;
  p.innerHTML=CH.files.map((f,i)=>`<div><img src="${esc(f.url)}" alt="foto"><button type="button" data-ch="quitar" data-i="${i}" aria-label="Quitar">✕</button></div>`).join('');
}
async function chEnviar(){
  if(CH.sending) return;
  const tx=$('#chTx'), texto=tx.value.trim(), fotos=CH.files.slice();
  if(!texto&&!fotos.length) return;
  CH.sending=true; CH.act=Date.now(); $('#chSend').disabled=true;
  const rid='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  CH.env={id:rid,t:Date.now(),pid:ME.id,p:ME.nombre,rol:ME.rol,x:texto,f:[]};
  tx.value=''; tx.style.height=''; CH.files=[]; chPrev(); chRender(true);
  try{
    const ids=[]; for(const f of fotos){ const r=await run('api_chat_foto',f.data,'chat.jpg'); ids.push(r.id); }
    const r=await run('api_chat_send',rid,texto,ids);
    CH.env=null; if(!CH.msgs.some(m=>m.id===r.msg.id)) CH.msgs.push(r.msg); CH.last=Math.max(CH.last,r.msg.t); chRender(true); chVisto();
  }catch(e){
    CH.env=null; tx.value=texto; CH.files=fotos; chPrev(); chRender(true); toast('No se envió: '+errMsg(e));   // el texto y las fotos quedan en el cuadro para reintentar
  }finally{ CH.sending=false; $('#chSend').disabled=false; }
}
function chWire(){
  const tx=$('#chTx');
  $('#chForm').addEventListener('submit',e=>{ e.preventDefault(); chEnviar(); });
  tx.addEventListener('input',()=>{ CH.act=Date.now(); tx.style.height='auto'; tx.style.height=Math.min(120,tx.scrollHeight)+'px'; });
  tx.addEventListener('keydown',e=>{ if(e.key==='Enter'&&!e.shiftKey&&!matchMedia('(pointer:coarse)').matches){ e.preventDefault(); chEnviar(); } });
  $('#chFile').addEventListener('change',async e=>{
    const fs=[...e.target.files]; e.target.value='';
    for(const f of fs){ if(CH.files.length>=6){ toast('Máximo 6 fotos por mensaje.'); break; }
      try{ const data=await toJpegDataUrl(f); CH.files.push({data,url:data}); }catch(err){ toast('No se pudo preparar la foto: '+errMsg(err)); } }
    chPrev();
  });
  $('#tab-chat').addEventListener('click',async e=>{
    const img=e.target.closest('.ch-img'); if(img){ $('#modalBody').innerHTML=`<div class="sec-h"><h2>Foto</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>${imgTag(img.dataset.fid,'ch-big',1600,'foto')}`; $('#modal').hidden=false; return; }
    const b=e.target.closest('[data-ch]'); if(!b) return; const a=b.dataset.ch;
    if(a==='quitar'){ CH.files.splice(+b.dataset.i,1); chPrev(); }
    else if(a==='mas'){ b.disabled=true; try{ const r=await run('api_chat_list',0,CH.msgs[0]?CH.msgs[0].t:0); r.del.forEach(id=>CH.del.add(id)); CH.msgs=r.msgs.concat(CH.msgs); CH.mas=r.mas; const l=$('#chList'), h0=l.scrollHeight; chRender(false); l.scrollTop=l.scrollHeight-h0; }catch(er){ toast(errMsg(er)); b.disabled=false; } }
    else if(a==='del'){
      if(b.dataset.armed!=='1'){ b.dataset.armed='1'; const t=b.textContent; b.textContent='¿Borrar? Toque otra vez'; setTimeout(()=>{ if(b.isConnected){ b.dataset.armed=''; b.textContent=t; } },4000); return; }
      try{ await run('api_chat_del',b.dataset.id); CH.del.add(b.dataset.id); chRender(false); chBadge(); }catch(er){ toast(errMsg(er)); }
    }
  });
  $('#btnChat').onclick=()=>{ if(chAbierto()) chVolver(); else{ CH.prev=LS.get('tab','cap')||'cap'; showTab('chat'); } };
  $('#chBack').onclick=chVolver;
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') chRefrescar(); });
  setTimeout(chBucle,3000);
}
function chVolver(){ const p=(CH.prev&&CH.prev!=='chat')?CH.prev:'cap'; showTab(ME&&ME.rol==='Rotulador'&&(p==='cap'||p==='avance')?'rot':p); }
/* Casi tiempo real: una consulta mínima (solo pregunta si hay cambios) cada 2,5 s mientras se conversa, y más espaciada si no hay movimiento */
function chEspera(){
  if(!ME||document.visibilityState!=='visible') return 15000;
  if(!chAbierto()) return 40000;
  const q=Date.now()-CH.act; return q<120000?2500:q<600000?6000:15000;
}
async function chRefrescar(){
  if(!ME||CH.busy||CH.sending) return;
  if(!CH.loaded) return chLoad();
  try{ const p=await run('api_chat_ping',CH.v); if(p.cambio) await chLoad(); else CH.v=p.v; }catch(e){}
}
async function chBucle(){ try{ await chRefrescar(); }catch(e){} const est=$('#chEst'); if(est) est.textContent=chAbierto()&&CH.loaded?'● en vivo':''; setTimeout(chBucle,chEspera()); }

/* ---------- pestañas y eventos ---------- */
/* ---------- buscador de SIGES anterior: pestaña + hoja flotante ---------- */
function sgBox(id){ return `<div class="sg-in"><input type="search" class="sg-q" data-sg="q" placeholder="Descripción, marca, modelo, serie, ubicación o código" autocomplete="off" value="${esc(SG.q)}"></div><div class="sg-ch" data-sg="chips"></div><div class="sg-cnt" data-sg="cnt"></div><div data-sg="list"></div>`; }
function sgRender(){
  if(!REF) return;
  const ws=norm(SG.q).split(' ').filter(Boolean), used=famUsados();
  const base=SGIDX.filter(r=>ws.every(w=>r.k.includes(w)));
  const n99=base.filter(r=>r.blk.endsWith('99')), nUs=base.filter(r=>used.has(r.code));
  const L0=SG.f==='n99'?n99:SG.f==='usados'?nUs:SG.f==='libres'?base.filter(r=>!used.has(r.code)):base;
  const L=L0.slice(0,60);
  const chips=[['todos','Todos',base.length],['n99','Solo bloques 99',n99.length],['libres','Libres',base.length-nUs.length],['usados','Usados',nUs.length]].map(([k,t,n])=>`<button type="button" data-sgf="${k}" class="${SG.f===k?'on':''}">${t}<i>${n}</i></button>`).join('');
  const cnt=`${L0.length} código${L0.length===1?'':'s'} de ${SGIDX.length.toLocaleString('es')} en SIGES anterior`;
  const list=L.length?L.map(r=>{ const u=used.get(r.code), is99=r.blk.endsWith('99');
    return `<div class="sg-r${u!==undefined?' u':''}"><div class="t"><span class="cd">${esc(r.code)}</span><b>${famHl(r.desc.slice(0,120),ws)}</b><small>${is99?'<span class="sg-tg sg-99">Bloque 99</span>':''}${u!==undefined?`<span class="sg-tg sg-u">Usado · ${esc(u||'—')}</span>`:''}${famHl(r.marca,ws)} · ${famHl(r.modelo,ws)} · S/N ${famHl(r.serie,ws)}<br>${famHl(r.ub||'—',ws)}${r.valor?' · $'+esc(r.valor):''}${r.fecha?' · '+esc(String(r.fecha).slice(0,4)):''}</small></div>${u!==undefined?'':`<button type="button" class="sg-bt" data-sguse="${esc(r.code)}">Usar</button>`}</div>`; }).join('')+(L0.length>60?`<div class="fm-more">Mostrando 60 de ${L0.length}: escriba más para acotar.</div>`:'')
    : '<div class="fm-more">Nada coincide. Pruebe con otra palabra, la marca o parte de la serie.</div>';
  $$('.sg-wrap').forEach(w=>{ const q=w.querySelector('[data-sg=q]'); if(q&&q!==document.activeElement) q.value=SG.q;
    w.querySelector('[data-sg=chips]').innerHTML=chips; w.querySelector('[data-sg=cnt]').textContent=cnt; w.querySelector('[data-sg=list]').innerHTML=list; });
}
function sgUse(code){
  const r=INV.get(norm(code)); if(!r) return;
  sgClose(); showTab('cap'); if(editingId) resetForm();
  choose(CAT.get(r.blk)||{free:true,d:r.desc});
  $('#inEtq').value=r.code; updEtq(); updSerie();
  $('#inEtq').scrollIntoView({block:'center',behavior:'smooth'});
  toast('Etiqueta '+r.code+' puesta'+($('#copyOld')?' · toque "Copiar marca, modelo y serie" si coincide':''));
}
function sgFabDrag(){
  const f=$('#sgFab'); let mv=false, d=null;
  const put=(x,y)=>{ const W=innerWidth-f.offsetWidth-4, H=innerHeight-f.offsetHeight-4; x=Math.max(4,Math.min(W,x)); y=Math.max(4,Math.min(H,y)); f.style.left=x+'px'; f.style.top=y+'px'; f.style.right='auto'; f.style.bottom='auto'; return [x,y]; };
  try{ const p=JSON.parse(LS.get('sgFab')||'null'); if(p&&p.length===2){ f.hidden=false; put(p[0],p[1]); f.hidden=true; } }catch(e){}
  f.style.touchAction='none';
  f.addEventListener('pointerdown',e=>{ const r=f.getBoundingClientRect(); d={x:e.clientX,y:e.clientY,l:r.left,t:r.top}; mv=false; try{f.setPointerCapture(e.pointerId);}catch(_){} });
  f.addEventListener('pointermove',e=>{ if(!d) return; const dx=e.clientX-d.x, dy=e.clientY-d.y; if(!mv&&Math.abs(dx)+Math.abs(dy)<8) return; mv=true; put(d.l+dx,d.t+dy); });
  f.addEventListener('pointerup',()=>{ if(!d) return; const was=mv; d=null; if(was){ const r=f.getBoundingClientRect(); LS.set('sgFab',JSON.stringify([Math.round(r.left),Math.round(r.top)])); } else sgOpen(); });
  f.addEventListener('pointercancel',()=>{ d=null; });
  f.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); sgOpen(); } });
  addEventListener('resize',()=>{ if(f.style.left){ const r=f.getBoundingClientRect(); put(r.left,r.top); } });
}
function sgOpen(){ $('#sgSheet').hidden=false; $('#sgFab').hidden=true; sgRender(); setTimeout(()=>{ const q=$('#sgSheet .sg-q'); if(q) q.focus(); },60); }
function sgClose(){ $('#sgSheet').hidden=true; sgFabShow(); }
function sgFabShow(){ const f=$('#sgFab'); if(f) f.hidden=!(REF&&!$('#tab-cap').hidden&&$('#sgSheet').hidden); }

/* ===================== ROTULAR (v9.37) =====================
 * Escribir los códigos definitivos en físico, por aula. El plan lo publica Gestión; aquí cada persona reserva
 * un tramo de códigos de un grupo de bienes iguales (el servidor no se lo da a nadie más) y lo marca al escribirlo. */
const ROT={og:LS.get('rotOg',{}),est:null,u:'',data:null,open:'',busy:false,pend:LS.get('rotPend',[]),tm:0};
const rotSplit=c=>{ const m=/^(\d+-\d+-)(\d+)$/.exec(c); return m?[m[1],m[2]]:[c,'']; };
const rotCode=c=>{ const a=rotSplit(c); return `<span style="color:var(--muted);font-weight:400">${esc(a[0])}</span>${esc(a[1])}`; };
const rotLbl={escribir:['es','Escribir'],verificar:['ve','Verificar'],cambiar:['ca','Cambiar etiqueta']};
const rotTime=t=>{ const m=Math.round((Date.now()-t)/60000); return m<1?'ahora':m<60?'hace '+m+' min':'hace '+Math.round(m/60)+' h'; };
async function rotLoad(){
  const box=$('#rotBox');
  if(ROT.u){ rotRender(); try{ ROT.data=await run('api_rot_ubic',ROT.u); }catch(e){} return rotRender(); }
  try{ ROT.est=await run('api_rot_estado'); }catch(e){ if(!ROT.est){ box.innerHTML=`<div class="empty">${esc(errMsg(e))}</div>`; return; } }
  rotRender();
}
async function rotOpen(u){
  ROT.u=u; ROT.open=''; ROT.data=null; rotRender();
  try{ ROT.data=await run('api_rot_ubic',u); }catch(e){ toast(errMsg(e)); ROT.u=''; }
  rotRender();
}
function rotStats(g){
  const av=ROT.data.av, yo=ROT.data.yo, S={hechos:0,mias:[],otros:{},libres:0,escr:[]};
  g.c.forEach(c=>{ const a=av[c];
    if(!a){ S.libres++; return; }
    if(a.e==='escrito'||a.e==='verificado'){ S.hechos++; if(a.pid===yo||ROT.data.sup) S.escr.push(c); }
    else if(a.e==='reservado'){ if(a.pid===yo) S.mias.push(c); else S.otros[a.p]=(S.otros[a.p]||0)+1; }
    else S.libres++; });
  return S;
}
/* Aulas ordenadas por edificio / zona y luego por tipo de lugar (igual que Conteo en Gestión), con encabezado por grupo */
const ROT_TIPO=[[/oficina|administ/i,'Oficinas'],[/bodega/i,'Bodegas'],[/laborat|taller|c[oó]mputo/i,'Laboratorios y talleres'],[/[aá]rea com|servic/i,'Áreas comunes'],[/aula/i,'Otras aulas'],[/sede/i,'Otra sede']];
function rotGrp(x){
  const z=String(x.z||'').trim(); if(z) return {o:0,i:0,n:z};
  const k=ROT_TIPO.findIndex(r=>r[0].test(x.tp||'')); return k<0?{o:2,i:0,n:'Otras'}:{o:1,i:k,n:ROT_TIPO[k][1]};
}
function rotToggle(e){ const d=e.target; if(d&&d.classList&&d.classList.contains('rt-esc')){ ROT.eo=d.open?ROT.open:''; return; } if(!d||!d.classList||!d.classList.contains('rt-dg')) return; ROT.og[d.dataset.g]=d.open; LS.set('rotOg',ROT.og); }
function rotAgrupa(L){
  const A=L.map((x,i)=>({x,i,g:rotGrp(x)}));
  A.sort((a,b)=>a.g.o-b.g.o||(a.g.o===0?a.g.n.localeCompare(b.g.n,'es',{numeric:true}):a.g.i-b.g.i)||a.x.u.localeCompare(b.x.u,'es',{numeric:true}));
  const T={}; A.forEach(a=>{ const t=T[a.g.n]=T[a.g.n]||{n:0,h:0,t:0,p:0}; t.n++; t.h+=a.x.hechos; t.t+=a.x.n; if(a.x.rev&&a.x.rev.e==='revision') t.p++; });
  let last=''; A.forEach(a=>{ if(a.g.n!==last){ const t=T[a.g.n]; a.h=(last?'</details>':'')+`<details class="rt-dg" data-g="${esc(a.g.n)}"${ROT.og[a.g.n]?' open':''}><summary class="rt-grp"><b>${esc(a.g.n)}</b> <span class="hint">· ${t.n} ${t.n===1?'aula':'aulas'} · ${t.t?Math.round(t.h*100/t.t):0}%${t.p?' · <b style="color:var(--warn,#E0A100)">'+t.p+' por revisar</b>':''}</span></summary>`; last=a.g.n; } });
  return A;
}
function rotRender(){
  const box=$('#rotBox'); if(!box||$('#tab-rot').hidden) return;
  if(!ROT.u){
    const L=(ROT.est&&ROT.est.ubics)||[];
    if(!ROT.est){ box.innerHTML='<div class="empty">Cargando…</div>'; return; }
    box.innerHTML=`<div class="sec-h"><h2>Rotular: escribir los códigos</h2><button class="btn" id="rotRef" type="button" style="margin-left:auto;min-height:36px">↻ Actualizar</button></div>
      ${(()=>{ if(!L.length) return ''; const n=L.length, cer=L.filter(x=>x.rev&&x.rev.e==='completada').length, cod=L.reduce((a,x)=>a+x.n,0), hec=L.reduce((a,x)=>a+x.hechos,0), pc=n?Math.round(cer*100/n):0, pk=cod?Math.round(hec*100/cod):0;
        return `<div class="rt-tot"><div class="rt-top"><b>${cer} de ${n} aulas cerradas</b><span class="hint">${pc} %</span></div><div class="prog"><div style="width:${pc}%"></div></div><div class="hint">${hec} de ${cod} códigos escritos · ${pk} %</div></div>`; })()}
      <p class="hint" style="margin:0">Elija el aula. Cada persona toma su tramo de códigos y nadie más lo recibe, así no se repiten números aunque haya dos personas en la misma aula.</p>`+
      (L.length?rotAgrupa(L).map(({x,i,h})=>{ const pc=x.n?Math.round(x.hechos*100/x.n):0, en=(x.activos||[]).map(a=>esc(a.p.split(' ')[0])+' ('+a.n+')').join(', ');
        return (h||'')+`<button class="rt-u" data-u="${i}" type="button"><div class="rt-top"><b>${esc(x.u)}</b><span class="hint">${x.hechos} de ${x.n} códigos${x.rev&&x.rev.e==='completada'?' · 🔒 cerrada':x.rev&&x.rev.e==='revision'?' · ⏳ en revisión':x.rev&&x.rev.e==='devuelta'?' · ↩ devuelta':x.hechos>=x.n?' · ✓ completa':''}${x.nf?' · 📷 '+x.nf:''}${x.an?' · 📝 nota':''}</span></div><div class="prog"><div style="width:${pc}%"></div></div>${en?`<span class="hint">En curso: ${en}</span>`:''}${x.rev&&x.rev.n&&x.rev.e!=='libre'?`<div class="rt-cn${/^⚠/.test(x.rev.n)?' rt-cp':''}">📝 ${esc(x.rev.n)}</div>`:''}</button>`; }).join('')+'</details>':'<div class="empty">Todavía no hay aulas publicadas para rotular. El encargado debe publicarlas desde Gestión › Rotulado.</div>');
    $('#rotRef').onclick=()=>{ ROT.est=null; rotRender(); rotLoad(); };
    box.addEventListener('toggle',rotToggle,true);
    $$('#rotBox .rt-u').forEach(b=>b.onclick=()=>rotOpen(ROT.est.ubics[+b.dataset.u].u));
    return;
  }
  const D=ROT.data;
  if(!D){ box.innerHTML=`<div class="rt-top"><button class="btn" id="rotBack" type="button" style="min-height:36px">← Aulas</button><h2>${esc(ROT.u)}</h2></div><div class="empty">Cargando plan…</div>`; $('#rotBack').onclick=rotBack; return; }
  let tot=0,hh=0; D.groups.forEach(g=>{ const S=rotStats(g); tot+=g.c.length; hh+=S.hechos; });
  const ord=D.groups.map((g,i)=>({g,i,S:rotStats(g)})).sort((a,b)=>String(a.g.b).localeCompare(String(b.g.b),'es',{numeric:true})||String(a.g.c[0]).localeCompare(String(b.g.c[0]),'es',{numeric:true})||(a.i-b.i));   // familias de menor a mayor bloque/código
  box.innerHTML=`<div class="rt-top"><button class="btn" id="rotBack" type="button" style="min-height:36px">← Aulas</button><h2>${esc(D.u)}</h2>${(ME&&ME.lvl||1)>=2?'<button class="btn" id="rotAct" type="button" style="min-height:36px;margin-left:auto" title="Carga las correcciones hechas en Gestión a esta aula">🔄 Actualizar</button>':''}<span class="hint" style="${(ME&&ME.lvl||1)>=2?'':'margin-left:auto'}">${hh} de ${tot}</span></div>
    <div class="prog"><div style="width:${tot?Math.round(hh*100/tot):0}%"></div></div>
    <div class="hint" id="rotPendMsg"></div>
    ${rotRevBox(tot,hh)}
    ${rotFotoBox()}
    ${ord.map(({g,S})=>rotGroup(g,S)).join('')}`;
  $('#rotBack').onclick=rotBack; if($('#rotAct')) $('#rotAct').onclick=rotActualizar;
  box.addEventListener('toggle',rotToggle,true); box.onclick=rotClick; box.onchange=e=>{ const i=e.target.closest('[data-rotfoto]'); if(i) rotFotoInput(i); };
  rotPendMsg();
}
/** Supervisor/admin: pide a Gestión que republique esta aula con las correcciones y espera el plan nuevo (Gestión debe estar abierta en algún equipo). */
async function rotActualizar(){
  const u=ROT.u; if(!u||ROT.upd) return;
  if(!online){ toast('Sin señal: no se puede actualizar ahora.'); return; }
  const lbl=t=>{ const b=$('#rotAct'); if(b){ b.textContent=t; b.disabled=t!=='🔄 Actualizar'; } };
  ROT.upd=true; lbl('Pidiendo…');
  const t0=(ROT.data&&ROT.data.t)||0;
  try{
    await rawRunT(20000,'api_rot_pedirAct',TOKEN,u);
    for(let i=1;i<=30;i++){
      lbl('Actualizando… '+(i*3)+' s');
      await new Promise(r=>setTimeout(r,3000));
      if(ROT.u!==u) return;
      const d=await rawRunT(20000,'api_rot_ubic',TOKEN,u);
      if(d.t!==t0){ ROT.data=d; toast('✓ Aula actualizada con las últimas correcciones'); rotRender(); return; }
    }
    toast('Gestión no respondió. Debe estar abierta en algún equipo (computadora o celular) para cargar la corrección; ábrala y toque Actualizar otra vez.');
  }catch(e){ toast(errMsg(e)); }
  finally{ ROT.upd=false; lbl('🔄 Actualizar'); }
}
function rotBack(){ ROT.u=''; ROT.data=null; ROT.est=null; rotRender(); rotLoad(); }
function rotGroup(g,S){
  const n=g.c.length, done=S.hechos>=n, open=ROT.open===g.k, lb=rotLbl[g.a]||rotLbl.escribir;
  const otros=Object.keys(S.otros).map(p=>esc(p.split(' ')[0])+' ('+S.otros[p]+')').join(', ');
  const head=`<button class="rt-gh" data-act="tog" data-k="${esc(g.k)}" type="button"><span class="t"><b>${esc(g.d)}</b><span class="hint">${esc(g.b)}${g.q?' · '+esc(g.q):''}${g.m?' · <b style="color:var(--bad)">MALO</b>':''}${otros?' · Lo lleva: '+otros:''}</span></span><span class="rt-ch ${lb[0]}">${lb[1]}</span><span class="rt-n">${S.hechos}/${n}</span></button>`;
  if(!open) return `<div class="rt-g${g.m?' malo':''}${done?' done':''}">${head}</div>`;
  const mine=S.mias, ver=g.a==='verificar', est=ver?'verificado':'escrito';
  const rng=g.c.length>1?`${esc(g.c[0])} → ${esc(g.c[g.c.length-1])}`:esc(g.c[0]);
  const body=[];
  if(g.f) body.push(imgTag(g.f,'rt-img',700,g.d));
  if(g.x) body.push(`<div class="rt-x"><b>📋 Qué es este bien (según el conteo)</b><span>${esc(g.x)}</span></div>`);
  body.push(`<div class="hint">${ver?'Ya tienen su código: solo compruebe que la etiqueta sea legible y coincida.':g.a==='cambiar'?'Tienen otra etiqueta: tápela o reetiquétela con el código nuevo.':'Escriba el código en cada bien con marcador permanente.'}${g.m?' <b style="color:var(--bad)">Calidad MALO: rotúlelos aparte, van al descargo.</b>':''} Serie completa del grupo: <b>${rng}</b></div>`);
  // último código ya escrito de este grupo (el más avanzado en el orden de la serie): ayuda a retomar justo donde se quedó
  let ult=''; g.c.forEach(c=>{ const a=ROT.data.av[c]; if(a&&(a.e==='escrito'||a.e==='verificado')) ult=c; });
  if(ult&&!done) body.push(`<div class="rt-last"><span class="cd">${rotCode(ult)}</span><span class="rt-ya">✓ ya escrito</span></div><div class="rt-dots">⋮</div>`);
  if(mine.length){
    body.push(mine.map((c,j)=>{
      const sg=j===0?'<span class="rt-sg">SIGUIENTE</span>':'', btn=`<button class="btn primary" data-act="ok" data-c="${esc(c)}" data-e="${est}" type="button">${ver?'✓ Verificado':'✓ Escrito'}</button>`;
      const dt=x=>({s:(g.s&&g.s[x])||'',o:(g.o&&g.o[x])||'',h:(g.h&&g.h[x])||'',n:(g.n&&g.n[x])||''}), d=dt(c), pv=j>0?dt(mine[j-1]):null;
      const ant=g.p&&g.p[c]?`<small>antes: ${esc(g.p[c])}</small>`:'';
      if(!(d.s||d.o||d.n)) return `<div class="rt-c${j===0?' sig':''}" data-c="${esc(c)}">${sg}<div class="cd">${rotCode(c)}${ant}</div>${btn}</div>`;
      const nv=!pv||pv.s!==d.s||pv.o!==d.o;   // el detalle se repite solo cuando cambia respecto al código anterior
      const th='';   // una sola foto por grupo (arriba): las miniaturas por pieza tardaban demasiado en cargar
      return `<div class="rt-c rt-k${j===0?' sig':''}" data-c="${esc(c)}">${sg}<div class="rt-kt">${th}<div class="rt-ki"><b>${esc(g.d)}${d.n?' · '+esc(d.n):''}</b>${nv&&d.s?`<span class="rt-tag">${esc(d.s)}</span>`:''}${nv&&d.o?`<span class="rt-ob">📝 ${esc(d.o)}</span>`:''}</div></div><div class="rt-kb"><div class="cd">${rotCode(c)}${ant}</div>${btn}</div></div>`;
    }).join(''));
    body.push(`<div class="row"><button class="btn primary" data-act="all" data-e="${est}" type="button">Marcar los ${mine.length} como ${ver?'verificados':'escritos'}</button><button class="btn" data-act="free" type="button">Soltar los que no use</button></div>`);
  } else if(done){
    body.push('<div class="status ok">✓ Este grupo está completo.</div>');
  } else if(S.libres){
    body.push(`<button class="btn primary" data-act="take" data-n="10" type="button">Tomar los siguientes ${Math.min(10,S.libres)} códigos</button>`);
    if(S.libres>10) body.push(`<div class="row"><button class="btn" data-act="take" data-n="5" type="button">Tomar 5</button><button class="btn" data-act="take" data-n="20" type="button">Tomar 20</button></div>`);
  } else body.push('<div class="hint">Todos los códigos restantes los tienen otras personas en este momento.</div>');
  if(S.escr.length) body.push(`<details class="rt-esc"${ROT.eo===g.k?' open':''}><summary class="hint" style="cursor:pointer">¿Se equivocó? Corregir códigos ya marcados (${S.escr.length})</summary>${S.escr.map(c=>{ const a=ROT.data.av[c], mio=a.pid===ROT.data.yo; return `<div class="rt-c" data-c="${esc(c)}"><div class="cd">${rotCode(c)}<small>${a.e==='verificado'?'verificado':'escrito'}${mio?'':' por '+esc((a.p||'').split(' ')[0])}</small></div><button class="btn" data-act="undo" data-c="${esc(c)}" data-m="${mio?1:0}" type="button">↩ Deshacer</button></div>`; }).join('')}</details>`);
  body.push(`<div class="row"><button class="btn" data-act="nota" data-t="tenia" type="button">Ya tiene código</button><button class="btn" data-act="nota" data-t="faltan" type="button">Faltan bienes</button><button class="btn" data-act="nota" data-t="sobran" type="button">Sobran bienes</button></div>`);
  return `<div class="rt-g${g.m?' malo':''}">${head}<div class="rt-gb">${body.join('')}</div></div>`;
}
function rotPendMsg(){ const el=$('#rotPendMsg'); if(el) el.textContent=ROT.pend.length?`⏳ ${ROT.pend.reduce((a,x)=>a+x.items.length,0)} marca(s) por enviar: se enviarán al volver la señal.`:''; }
function rotApply(items,pid,nombre){
  const av=ROT.data.av;
  items.forEach(it=>{ if(it.e==='libre') delete av[it.c]; else av[it.c]={e:it.e,pid,p:nombre,t:Date.now()}; });
}
async function rotFlush(){
  if(ROT.busy) return; ROT.busy=true;
  try{
    while(ROT.pend.length){
      const x=ROT.pend[0];
      try{
        const r=await run('api_rot_marcar',x.u,x.items);
        ROT.pend.shift(); LS.set('rotPend',ROT.pend);
        if(r.conflictos&&r.conflictos.length){ toast(r.conflictos.length+' código(s) ya los marcó otra persona ('+(r.conflictos[0].p||'')+'). Se actualizó la lista.'); if(ROT.u===x.u){ try{ ROT.data=await run('api_rot_ubic',x.u); }catch(_){} } }
      }catch(e){
        if(/VAL\|/.test(e&&e.message||'')){ ROT.pend.shift(); LS.set('rotPend',ROT.pend); toast(errMsg(e)); continue; }
        break;
      }
    }
  } finally { ROT.busy=false; rotRender(); }
}
function rotMarcar(items){
  const me=ME||{}; rotApply(items,me.id,me.nombre);
  const last=ROT.pend[ROT.pend.length-1];
  if(last&&last.u===ROT.u&&!ROT.busy) last.items.push(...items); else ROT.pend.push({u:ROT.u,items});
  LS.set('rotPend',ROT.pend); rotRender(); rotFlush();
}
async function rotClick(ev){
  const b=ev.target.closest('button[data-act]'); if(!b) return;
  const D=ROT.data, a=b.dataset.act, g=D.groups.find(x=>x.k===(a==='tog'?b.dataset.k:ROT.open));
  if(a.indexOf('rv')===0) return rotRev(a);
  if(a==='fdel') return rotFotoDel(b.dataset.id);
  if(a==='tog'){ ROT.open=ROT.open===b.dataset.k?'':b.dataset.k; rotRender(); if(ROT.open) setTimeout(()=>{ const h=$('#rotBox .rt-gb'); if(h) h.parentElement.scrollIntoView({behavior:'smooth',block:'start'}); },50); return; }
  if(!g) return;
  const S=rotStats(g);
  if(a==='ok') rotMarcar([{c:b.dataset.c,e:b.dataset.e}]);
  else if(a==='all') rotMarcar(S.mias.map(c=>({c,e:b.dataset.e})));
  else if(a==='free') rotMarcar(S.mias.map(c=>({c,e:'libre'})));
  else if(a==='undo'){ ROT.eo=g.k; rotMarcar([{c:b.dataset.c,e:b.dataset.m==='1'?'reservado':'libre'}]); }
  else if(a==='take'){
    b.disabled=true; b.textContent='Reservando… (puede tardar unos segundos)';
    const lim=new Promise((_,no)=>setTimeout(()=>no(new Error('TIEMPO')),40000));   // si el servidor no responde, la pantalla ya no se queda congelada
    try{ const r=await Promise.race([run('api_rot_tomar',D.u,g.k,+b.dataset.n),lim]); ROT.data=r.datos||await Promise.race([run('api_rot_ubic',D.u),lim]); if(!r.codes.length) toast('No quedan códigos libres en este grupo.'); }
    catch(e){
      if(e&&e.message==='TIEMPO'){ toast('Tardó demasiado. Pruebe de nuevo: si ya se reservaron, aparecerán sus códigos.'); run('api_rot_ubic',D.u).then(d=>{ if(ROT.u===D.u){ ROT.data=d; rotRender(); } }).catch(()=>{}); }
      else toast(errMsg(e));
    }
    rotRender();
  }
  else if(a==='nota') rotNota(g,b.dataset.t);
}
/* Evidencia: varias fotos por aula (se guardan en el teléfono y se suben solas; funciona sin señal) */
function rotFotoBox(){
  const D=ROT.data, fs=D.fotos||[], pend=OUTBOX.filter(o=>o.fn==='api_rot_foto'&&o.args[0]===ROT.u);
  const th=fs.map(f=>`<div class="rt-ph">${imgTag(f.id,'',400,f.n)}<small>${esc((f.p||'').split(' ')[0])} · ${rotTime(f.t)}</small>${(f.pid===D.yo||D.sup)?`<button type="button" class="rt-x" data-act="fdel" data-id="${esc(f.id)}" aria-label="Quitar foto">✕</button>`:''}</div>`).join('')
    +pend.map(o=>`<div class="rt-ph">${imgTag('local:'+o.args[1],'',400,'')}<small>⏳ por enviar</small></div>`).join('');
  return `<div class="card" style="margin:10px 0;padding:10px 12px"><div class="rt-top"><b>📷 Evidencia del aula</b><span class="hint">${fs.length}${pend.length?' + '+pend.length+' por enviar':''} foto(s)</span></div>
    <div class="row" style="margin-top:8px"><label class="btn primary" style="flex:1;justify-content:center">📷 Tomar foto<input type="file" accept="image/*" capture="environment" data-rotfoto hidden></label><label class="btn" style="flex:1;justify-content:center">🖼 Elegir varias<input type="file" accept="image/*" multiple data-rotfoto hidden></label></div>
    <div class="hint" style="margin-top:4px">Tome las que necesite (aula completa, etiquetas pegadas, detalles). Quedan guardadas aunque no haya señal.</div>
    ${th?`<div class="rt-pg">${th}</div>`:''}</div>`;
}
async function rotFotoInput(input){
  const files=[...input.files]; input.value=''; if(!files.length||!ROT.u) return;
  const u=ROT.u; let n=0;
  for(const f of files){
    try{
      const dataUrl=await toJpegDataUrl(f), lid=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
      const nm='ROT_'+fileSafe(u)+'_'+today().replace(/-/g,'')+'_'+lid.slice(-5)+'.jpg';
      await fotoPut(lid,dataUrl); PREV['local:'+lid]=dataUrl;
      enqueue('api_rot_foto',[u,lid,nm],'','Foto de '+u); n++;
      if(ROT.u===u) rotRender();
    }catch(err){ toast('No se pudo preparar la foto: '+errMsg(err)); }
  }
  if(n) toast(n+' foto(s) guardada(s)'+(online?'':' · se subirán al volver la señal'));
}
async function rotAfterFoto(u){
  if(ROT.u!==u) return;
  try{ ROT.data=await run('api_rot_ubic',u); }catch(_){}
  rotRender();
}
function rotFotoDel(id){
  $('#modalBody').innerHTML=`<h2 style="margin:0 0 6px">¿Quitar esta foto?</h2><p class="hint" style="margin:0 0 10px">Deja de aparecer en la evidencia de ${esc(ROT.u)}.</p>
    <div class="row"><button class="btn primary" id="rtfOk" type="button" style="flex:1">Quitar</button><button class="btn" id="rtfNo" type="button">Cancelar</button></div>`;
  $('#modal').hidden=false; $('#rtfNo').onclick=closeModal;
  $('#rtfOk').onclick=async()=>{ $('#rtfOk').disabled=true; try{ await run('api_rot_fotoDel',ROT.u,id); closeModal(); ROT.data=await run('api_rot_ubic',ROT.u); rotRender(); }catch(e){ toast(errMsg(e)); $('#rtfOk').disabled=false; } };
}
/* Terminar el aula: pedir revisión (el encargado la completa o la devuelve) y pedir ayuda */
function rotRevBox(tot,hh){
  const D=ROT.data, rv=D.rev, sup=D.sup, ay=D.ayu||[], mine=rv&&rv.pid===D.yo, h=[];
  if(D.an&&D.an.t) h.push(`<div class="status" style="border-color:var(--warn,#E0A100);white-space:pre-wrap">📝 <b>Nota del encargado:</b> ${esc(D.an.t)}</div>`);
  if(rv&&rv.e==='completada'){ h.push(`<div class="status ok">✓ Aula cerrada por ${esc(rv.p)} · ${rotTime(rv.t)}${rv.n?' · '+esc(rv.n):''}</div>`); if(sup) h.push('<button class="btn" data-act="rvRe" type="button">Reabrir para corregir</button>'); }
  else if(rv&&rv.e==='revision'){ h.push(`<div class="status">⏳ En revisión: la pidió ${esc(rv.p)} ${rotTime(rv.t)}${rv.n?' · '+esc(rv.n):''}</div>`);
    if(sup) h.push('<div class="row"><button class="btn primary" data-act="rvOk" type="button">🔒 Cerrar aula</button><button class="btn" data-act="rvDev" type="button">↩ Devolver</button></div>');
    if(sup||mine) h.push('<button class="btn" data-act="rvCan" type="button">Cancelar la solicitud</button>'); }
  else { if(rv&&rv.e==='devuelta') h.push(`<div class="status" style="border-color:var(--bad)">↩ Devuelta por ${esc(rv.p)}: ${esc(rv.n)}</div>`);
    if(hh>=tot) h.push(sup?'<button class="btn primary" data-act="rvCer" type="button">🔒 Cerrar aula</button>':'<button class="btn primary" data-act="rvSol" type="button">✅ Terminé el aula: pedir revisión</button>');
    else if(sup) h.push('<button class="btn" data-act="rvCerP" type="button">🔒 Cerrar con pendientes</button>'); }   // el encargado no pide revisión: cierra
  h.push('<button class="btn" data-act="rvAyu" type="button">🆘 Pedir ayuda</button>');
  if(ay.length) h.push('<div class="hint">Avisos de ayuda pendientes: '+ay.map(x=>esc(x.p.split(' ')[0])+(x.n?' ("'+esc(x.n)+'")':'')+' '+rotTime(x.t)).join(' · ')+'</div>');
  return `<div class="rt-rv" style="display:flex;flex-direction:column;gap:8px;margin:10px 0">${h.join('')}</div>`;
}
function rotRevModal(tit,txt,ph,req,ok,fn){
  $('#modalBody').innerHTML=`<h2 style="margin:0 0 6px">${tit}</h2><p class="hint" style="margin:0 0 10px">${esc(ROT.u)}${txt?' · '+txt:''}</p>
    <label class="f"><span>${req?'Detalle':'Detalle (opcional)'}</span><input type="text" id="rtvT" maxlength="180" placeholder="${ph}"></label>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="rtvOk" type="button" style="flex:1">${ok}</button><button class="btn" id="rtvNo" type="button">Cancelar</button></div>`;
  $('#modal').hidden=false; $('#rtvNo').onclick=closeModal;
  $('#rtvOk').onclick=async()=>{ const t=$('#rtvT').value.trim(); if(req&&!t){ toast('Escriba el detalle'); return; } $('#rtvOk').disabled=true; try{ await fn(t); closeModal(); }catch(e){ toast(errMsg(e)); $('#rtvOk').disabled=false; } };
}
async function rotRevRun(acc,nota,msg,forzar){
  await run('api_rot_revision',ROT.u,acc,nota||'',forzar===true);
  try{ ROT.data=await run('api_rot_ubic',ROT.u); }catch(_){}
  rotRender(); toast(msg);
}
function rotRev(a){
  if(a==='rvSol'){ if(ROT.pend.some(x=>x.u===ROT.u)){ toast('Espere a que se envíen las marcas pendientes'); return; }
    rotRevModal('Pedir revisión','El encargado revisará el aula y la dará por completada.','Algo que deba saber (opcional)',false,'Pedir revisión',t=>rotRevRun('solicitar',t,'Revisión solicitada. Se le avisó al encargado.')); }
  else if(a==='rvCan') rotRevRun('cancelar','','Solicitud cancelada').catch(e=>toast(errMsg(e)));
  else if(a==='rvRe') rotRevRun('reabrir','','Ubicación reabierta').catch(e=>toast(errMsg(e)));
  else if(a==='rvCer') rotRevModal('Cerrar aula','Ya no se podrá modificar desde Captura (se puede reabrir).','Comentario (opcional)',false,'Cerrar aula',t=>rotRevRun('cerrar',t,'Aula cerrada'));
  else if(a==='rvCerP'){
    let tot=0,hh=0; ROT.data.groups.forEach(g=>{ const S=rotStats(g); tot+=g.c.length; hh+=S.hechos; });
    $('#modalBody').innerHTML=`<h2 style="margin:0 0 6px">Cerrar con pendientes</h2><p class="hint" style="margin:0 0 10px">${esc(ROT.u)} · quedan ${tot-hh} código(s) sin marcar. El aula se cierra y la nota queda visible en la lista de aulas (se puede reabrir).</p>
      <label class="f"><span>Cantidad de ítems pendientes</span><input type="number" id="rtpN" min="0" max="9999" inputmode="numeric" value="${tot-hh}"></label>
      <label class="f"><span>Motivo</span><select id="rtpM"><option>Faltan bienes</option><option>No se encontró el bien</option><option>El bien está en otra ubicación</option><option>Bien dañado o sin acceso</option><option>Otro motivo</option></select></label>
      <label class="f"><span>Detalle (opcional)</span><input type="text" id="rtpT" maxlength="110" placeholder="Ej.: faltan 2 sillas, las tiene el docente"></label>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="rtpOk" type="button" style="flex:1">Cerrar aula con pendientes</button><button class="btn" id="rtpNo" type="button">Cancelar</button></div>`;
    $('#modal').hidden=false; $('#rtpNo').onclick=closeModal;
    $('#rtpOk').onclick=async()=>{ const n=Math.max(0,parseInt($('#rtpN').value,10)||0), t=$('#rtpT').value.trim(); $('#rtpOk').disabled=true;
      try{ await rotRevRun('cerrar',`⚠ Cerrada con ${n} pendiente${n===1?'':'s'} · ${$('#rtpM').value}${t?': '+t:''}`,'Aula cerrada con pendientes',true); closeModal(); }catch(e){ toast(errMsg(e)); $('#rtpOk').disabled=false; } }; }
  else if(a==='rvOk') rotRevModal('Cerrar aula','Ya no se podrá modificar desde Captura (se puede reabrir).','Comentario (opcional)',false,'Cerrar aula',t=>rotRevRun('completar',t,'Aula cerrada'));
  else if(a==='rvDev') rotRevModal('Devolver para corregir','','Qué hay que corregir',true,'Devolver',t=>rotRevRun('devolver',t,'Devuelta con tu comentario'));
  else if(a==='rvAyu') rotRevModal('Pedir ayuda','Le llegará un aviso al encargado.','¿Qué necesita?',false,'Pedir ayuda',async t=>{ await run('api_rot_ayuda',ROT.u,t); try{ ROT.data=await run('api_rot_ubic',ROT.u); }catch(_){} rotRender(); toast('Aviso enviado al encargado'); });
}
function rotNota(g,t){
  const tit={tenia:'Ya tiene código puesto',faltan:'Faltan bienes (no están en el aula)',sobran:'Sobran bienes (hay más de los contados)'}[t];
  $('#modalBody').innerHTML=`<h2 style="margin:0 0 6px">${tit}</h2><p class="hint" style="margin:0 0 10px">${esc(g.d)} · ${esc(g.b)} · ${esc(ROT.u)}</p>
    <label class="f"><span>${t==='tenia'?'Cuántos':'Cuántos bienes'}</span><input type="number" id="rtnN" min="1" max="999" value="1" inputmode="numeric"></label>
    <label class="f"><span>Detalle (opcional)</span><input type="text" id="rtnT" maxlength="180" placeholder="${t==='tenia'?'Código que tiene puesto':'Qué pasó'}"></label>
    <div class="row" style="margin-top:12px"><button class="btn primary" id="rtnOk" type="button" style="flex:1">Avisar al encargado</button><button class="btn" id="rtnNo" type="button">Cancelar</button></div>`;
  $('#modal').hidden=false;
  $('#rtnNo').onclick=closeModal;
  $('#rtnOk').onclick=async()=>{ const n=+$('#rtnN').value||1, tx=$('#rtnT').value; $('#rtnOk').disabled=true;
    try{ await run('api_rot_nota',ROT.u,g.k,t,n,tx); closeModal(); toast('Aviso enviado al encargado'); }catch(e){ toast(errMsg(e)); $('#rtnOk').disabled=false; } };
}
addEventListener('online',()=>{ if(ROT.pend.length) rotFlush(); });
function showTab(t){
  if(ME&&ME.rol==='Rotulador'&&(t==='cap'||t==='avance')) t='rot';   // rol Rotulador: solo consulta y rotula
  $$('nav.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===t));
  ['cap','cat','sg','refs','ficha','rot','equipo','avance','chat'].forEach(x=>$('#tab-'+x).hidden=x!==t);
  LS.set('tab',t); renderAll(); sgFabShow();
  if(t==='equipo') loadAdmin();
  if(t==='rot') rotLoad();
  if(t==='chat') chOpen();
}
function renderAll(){
  if(!REF) return;
  renderLocInfo(); renderItems();
  if(!$('#tab-cat').hidden && !$('#catGrid').childElementCount) renderCat();
  if(!$('#tab-ficha').hidden) renderFicha();
  if(!$('#tab-sg').hidden) sgRender();
  if(!$('#tab-refs').hidden) renderRefs();
  if(!$('#tab-avance').hidden) renderAvance();
  if(!$('#tab-equipo').hidden) renderEquipo();
}
async function onPhotoInput(input, forLoc){
  const files=[...input.files]; input.value=''; if(!files.length) return;
  const msgEl = forLoc ? $('#locFotoMsg') : $('#fotoMsg');
  const u=curUbic(); if(!u){ msgEl.textContent='Elija primero la ubicación.'; return; }
  if(locked(u)){ msgEl.textContent='Ubicación cerrada: pida a un supervisor que la reabra.'; return; }
  if(!forLoc && !chosen){ msgEl.textContent='Elija primero el bien: el nombre de la foto lleva su bloque.'; return; }
  for(const f of files){
    uploads++; msgEl.textContent='Preparando foto…';
    try{
      const dataUrl=await toJpegDataUrl(f);
      const want = forLoc ? locPhotoName(u,$('#inFecha').value) : nextPhotoName(u, chosen.c, $('#inFecha').value, $('#fotoTipo').value);
      const lid=Date.now().toString(36)+Math.random().toString(36).slice(2,8);
      await fotoPut(lid, dataUrl); PREV['local:'+lid]=dataUrl;
      enqueue('api_uploadPhoto',[lid, want],'', 'Foto '+want);
      const ref={id:'local:'+lid, n:want};
      if(forLoc){ window.__locPatch(u,{fotoAdd:ref},'Foto general de '+u); msgEl.textContent='Foto guardada: '+want; }
      else { formFotos.push({...ref, t:$('#fotoTipo').value, p:ME?ME.nombre:'', d:Date.now()}); renderFormFotos(); if($('#fotoTipo').value==='SERIE') leerPlaca(dataUrl, f, ref.id); msgEl.textContent='Lista: '+want+(online?'':' · se subirá al volver la señal'); }
    }catch(err){ msgEl.textContent='No se pudo preparar la foto: '+errMsg(err); }
    finally{ uploads--; }
  }
}
function wire(){
  $$('nav.tabs button').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
  $('#selUbic').onchange=()=>{
    if($('#selUbic').value==='__new'){ $('#newLoc').hidden=false; $('#nlNombre').focus(); return; }
    $('#newLoc').hidden=true; LS.set('ubic',curUbic()); if(editingId) resetForm(); else choose(chosen&&chosen.free?chosen:chosen); renderAll();
  };
  $('#nlOk').onclick=addLoc;
  $('#nlCancel').onclick=()=>{ $('#newLoc').hidden=true; $('#selUbic').value=LS.get('ubic',''); renderAll(); };
  $('#inFecha').onchange=updFotoNext; $('#fotoTipo').onchange=updFotoNext;
  const ib=$('#inBien');
  const pick=x=>{ const raw=ib.value; choose(x); if(/^\d{5}-\d{4}-\d+/.test(norm(raw))&&!$('#inEtq').value){ $('#inEtq').value=raw.trim().toUpperCase(); updEtq(); } $('#inEtq').focus(); };
  ib.oninput=()=>{ sList=searchCat(ib.value); sIdx=sList.length?0:-1; renderSugg(); };
  ib.onkeydown=e=>{
    if(e.key==='ArrowDown'){ sIdx=Math.min(sIdx+1,sList.length-1); renderSugg(); e.preventDefault(); }
    else if(e.key==='ArrowUp'){ sIdx=Math.max(sIdx-1,0); renderSugg(); e.preventDefault(); }
    else if(e.key==='Enter'){ e.preventDefault(); if(sList[sIdx]) pick(sList[sIdx]); }
    else if(e.key==='Escape'){ sList=[]; renderSugg(); }
  };
  ib.onblur=()=>setTimeout(()=>{ sList=[]; renderSugg(); },180);
  $('#lsBien').onmousedown=e=>{ const li=e.target.closest('li'); if(!li||li.dataset.i===undefined) return; e.preventDefault(); pick(sList[+li.dataset.i]); };
  $('#goCat').onclick=()=>showTab('cat');
  $('#sgTabBox').innerHTML=sgBox(); $('#sgSheetBox').innerHTML=sgBox(); sgFabDrag();
  $('#sgSheet').addEventListener('click',e=>{ if(e.target.id==='sgSheet'||e.target.closest('#sgClose')) sgClose(); });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&!$('#sgSheet').hidden) sgClose(); });
  $$('.sg-wrap').forEach(w=>{
    w.addEventListener('input',e=>{ if(e.target.dataset.sg==='q'){ SG.q=e.target.value; sgRender(); } });
    w.addEventListener('click',e=>{ const f=e.target.closest('[data-sgf]'); if(f){ SG.f=f.dataset.sgf; sgRender(); return; } const u=e.target.closest('[data-sguse]'); if(u) sgUse(u.dataset.sguse); });
  });
  const fl=$('#famLista');
  fl.addEventListener('input',e=>{ if(e.target.id==='famQ'){ FAM.q=e.target.value; renderFam(); } });
  fl.addEventListener('click',e=>{
    const c=e.target.closest('[data-f]'); if(c){ FAM.f=c.dataset.f; renderFam(); return; }
    const al=e.target.closest('[data-all]'); if(al){ const used=famUsados(); (INVLIST.get(FAM.blk)||[]).forEach(r=>{ if(!used.has(r.code)) FAM.sel.add(r.code); }); renderFam(); return; }
    if(e.target.closest('#famClr')){ FAM.sel=new Set(); renderFam(); return; }
    if(e.target.closest('#famUseSel')){ famUsarSel(); return; }
    const u=e.target.closest('.fm-use'); if(u){ const t=(()=>{ const q=getQ(); return q.b+q.r+q.m; })(); $('#inEtq').value=u.dataset.code; updEtq(); updSerie(); const b=$('#copyOld'); toast(t>1?('Se asignan '+t+' códigos seguidos desde '+u.dataset.code.slice(-4)):('Etiqueta '+u.dataset.code+' puesta'+(b?' · toque "Copiar marca, modelo y serie" si coincide':''))); }
  });
  fl.addEventListener('change',e=>{ const c=e.target.closest('.fm-ck'); if(!c) return; if(c.checked) FAM.sel.add(c.dataset.code); else FAM.sel.delete(c.dataset.code); famBar(); });
  $('#inEtq').oninput=e=>{ fmtEtq(e.target); updEtq(); }; $('#inSerie').oninput=()=>{ ocrLimpiar('#inSerie'); updSerie(); }; $('#inMarca').addEventListener('input',()=>ocrLimpiar('#inMarca')); $('#inModelo').addEventListener('input',()=>ocrLimpiar('#inModelo'));
  $$('.pm button').forEach(b=>b.onclick=()=>{ const i=$('#q'+b.dataset.k); i.value=Math.max(0,(parseInt(i.value)||0)+(+b.dataset.d)); updQty(); });
  ['#qb','#qr','#qm'].forEach(s=>{ const i=$(s); i.oninput=updQty; i.onfocus=()=>setTimeout(()=>i.select(),0); i.onblur=()=>{ i.value=Math.max(0,parseInt(i.value)||0); updQty(); }; });
  $('#chkRev').onchange=()=>{ $('#revWrap').hidden=!$('#chkRev').checked; if($('#chkRev').checked) $('#inRev').focus(); };
  $('#frm').onsubmit=save;
  $('#btnCancel').onclick=()=>resetForm();
  $('#items').onclick=onItemAct;
  $('#inFiltro').oninput=renderItems; $('#antFiltro').oninput=renderFicha;
  $('#catQ').oninput=renderCat; $('#catSoloImg').onchange=renderCat;
  $$('input[data-frmfoto]').forEach(i=>i.onchange=()=>onPhotoInput(i,false));
  $$('input[data-locfoto]').forEach(i=>i.onchange=()=>onPhotoInput(i,true));
  $('#frmFotos').onclick=e=>{ const b=e.target.closest('button[data-rm]'); if(!b) return; formFotos.splice(+b.dataset.rm,1); renderFormFotos(); };
  const locPatch=(u,patch,label)=>{ let l=LOCS.find(x=>x.n===u); if(!l){ l={n:u,t:'',z:'',a:true,nueva:true,fotos:[],i:LOCS.length}; LOCS.push(l); }
    if('nota' in patch) l.nota=patch.nota; if('cerrada' in patch) l.cerrada=patch.cerrada;
    if(patch.fotoAdd) l.fotos=[...(l.fotos||[]), patch.fotoAdd]; if(patch.fotoDel) l.fotos=(l.fotos||[]).filter(f=>f.id!==patch.fotoDel);
    enqueue('api_setLoc',[u,patch],'',label); saveCache(); refreshUI(); };
  $('#locFotos').onclick=e=>{ const b=e.target.closest('button[data-rmg]'); if(!b) return; if(locked(curUbic())){ toast('Ubicación cerrada: pida a un supervisor que la reabra'); return; } locPatch(curUbic(),{fotoDel:b.dataset.rmg},'Quitar foto general'); };
  $('#locNotaSave').onclick=()=>{ const u=curUbic(); if(!u) return; if(locked(u)){ toast('Ubicación cerrada: pida a un supervisor que la reabra'); return; } locPatch(u,{nota:$('#locNota').value.trim()},'Nota de '+u); $('#locNotaMsg').textContent='Nota guardada'; setTimeout(()=>$('#locNotaMsg').textContent='',2500); };
  wireRev();
  window.__locPatch=locPatch;
  $('#chkSoloAct').onchange=renderAvance;
  $('#locList').onclick=e=>{ const b=e.target.closest('button[data-go]'); if(!b) return; $('#selUbic').value=b.dataset.go; LS.set('ubic',b.dataset.go); showTab('cap'); window.scrollTo({top:0}); };
  $('#btnExport').onclick=doExport;
  wireEquipo(); wireRefs();
  $('#btnSync').onclick=()=>{ if(!OUTBOX.length){ sync(); toast('Actualizando…'); return; } sync(); toast(online?'Enviando cambios pendientes…':'Sin señal: se enviarán al volver la conexión'); };
  $('#inJust').oninput=updReq;
  document.addEventListener('click',e=>{
    const f=e.target.closest('[data-ficha]'); if(f){ e.preventDefault(); openFicha(f.dataset.ficha); return; }
    const use=e.target.closest('[data-use]'); if(use){ closeModal(); showTab('cap'); choose(CAT.get(use.dataset.use)); $('#frm').scrollIntoView({behavior:'smooth'}); setTimeout(()=>$('#inEtq').focus(),300); return; }
    if(e.target.closest('[data-close]') || e.target===$('#modal')) closeModal();
  });
  document.addEventListener('keydown',e=>{ if(e.key==='Escape' && !$('#modal').hidden) closeModal(); });
  document.addEventListener('visibilitychange',()=>{ if(!document.hidden) poll(); });
}

function setMe(me){
  const changed = !ME || ME.id!==me.id || ME.rol!==me.rol || ME.nombre!==me.nombre || ME.vence!==me.vence;
  ME=me;
  if(!changed) return;
  $('#selCont').innerHTML=`<option>${esc(me.nombre)}</option>`; $('#selCont').value=me.nombre;
  $('#btnUser').hidden=false; $('#uName').textContent=me.nombre.split(' ').slice(0,2).join(' ');
  $('#uRole').textContent=me.rol+(me.vence?' · hasta '+new Date(me.vence).toLocaleTimeString('es-SV',{hour:'2-digit',minute:'2-digit'}):'');
  const rotor = me.rol==='Rotulador'; document.body.classList.toggle('rotor',rotor);
  $('#tabCap').hidden = rotor; $('#tabAvance').hidden = rotor;
  if(rotor && (!$('#tab-cap').hidden || !$('#tab-avance').hidden)) showTab('rot');
  $('#tabEquipo').hidden = (me.lvl||1)<3;
  $('#btnBell').hidden = (me.lvl||1)<2; $('#btnChat').hidden=false;
  if(CH.uid!==me.id){ CH.uid=me.id; CH.msgs=[]; CH.del=new Set(); CH.last=0; CH.mas=false; CH.loaded=false; CH.env=null; setTimeout(chLoad,800); }   // chat: al cambiar de persona se vuelve a cargar
  $('#cardExport').hidden = (me.lvl||1)<2;
  $('#cardGestion').hidden = (me.lvl||1)<2;
  { const u=(window.APP_URL&&!/^<\?/.test(window.APP_URL))?window.APP_URL:''; $('#lnkGestion').href=u+'?gestion'; }
  if((me.lvl||1)<3 && !$('#tab-equipo').hidden) showTab('cap');
}
const dayOf = ms => { const d=new Date(ms); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const locked = u => !!ME && (ME.lvl||1)<2 && !!u && !!(STATE[slug(u)]&&STATE[slug(u)].cerrada);
function canEdit(r){ return !!ME && !locked(r.ubic) && ((ME.lvl||1)>=2 || (r.uid && r.uid===ME.id && dayOf(r.creado)===today())); }

let started=false, pollT=null;
function showLogin(msg){
  window.__ready=true;
  $('#login').hidden=false; $('#devInfo').textContent='Este dispositivo: '+DEVNAME;
  const m=$('#loginMsg'); if(msg){ m.hidden=false; m.textContent=msg; } else m.hidden=true;
  setTimeout(()=>$('#inCode').focus(),100);
}
function onAuthFail(msg){
  TOKEN=''; LS.set('tok',''); ME=null; ADM=null; ROWS.clear(); STATE={};
  if(pollT){ clearInterval(pollT); pollT=null; }
  $('#btnUser').hidden=true; $('#btnBell').hidden=true; $('#btnChat').hidden=true; $('#revAlert').hidden=true;
  showLogin(msg);
}
async function doLogin(ev){
  ev.preventDefault();
  const code=$('#inCode').value.trim(), m=$('#loginMsg'), b=$('#btnLogin');
  if(code.replace(/[^A-Za-z0-9]/g,'').length<6){ m.hidden=false; m.className='status warn'; m.textContent='Escriba los 6 caracteres de su código.'; return; }
  b.disabled=true; m.hidden=false; m.className='status info'; m.textContent='Verificando…';
  try{
    const r=await rawRun('api_login', code, DEV, DEVNAME);
    if(r.pending){ m.className='status warn'; m.textContent=r.msg; return; }
    TOKEN=r.token; LS.set('tok',TOKEN); $('#inCode').value=''; m.hidden=true;
    $('#login').hidden=true; setMe(r.me); startApp();
  }catch(e){ m.className='status bad'; m.textContent=errMsg(e); }
  finally{ b.disabled=false; }
}
async function startApp(){
  loadOutbox(); await loadLocalPreviews();
  const cachedRef=LS.get('ref',null);
  if(cachedRef && cachedRef.cat && !REF){ loadRef(cachedRef); }
  if(ME && loadCache()){ window.__ready=true; if(!started){ resetForm(); showTab(LS.get('tab','cap')); started=true; } refreshUI(); }
  setSync('busy', REF?'Actualizando…':'Cargando catálogo…');
  try{
    const R=await rawRunT(60000, 'api_getRef', TOKEN, cachedRef?cachedRef.refVer:null);
    if(R.me) setMe(R.me);
    if(!R.same){ if(!R.cat) throw {message:'El servidor devolvió datos vacíos. En Apps Script ejecute la función probar.'}; try{ const c={...R}; delete c.me; localStorage.setItem('ref', JSON.stringify(c)); }catch(e){} loadRef(R); }
    online=true;
  }catch(e){
    if(isAuthErr(e)){ onAuthFail(errMsg(e)); return; }
    if(!REF){ window.__ready=true; setSync('off','Sin conexión'); window.__bootShow('<b>No se pudieron cargar los datos:</b> '+esc(errMsg(e))+'<br>La primera vez necesita conexión.'); return; }
    online=false;
  }
  if(ME && !ROWS.size) loadCache();
  if(!started){ resetForm(); showTab(LS.get('tab','cap')); started=true; }
  window.__ready=true;
  refreshUI(); showRejected();
  await sync();
  if(ME && ME.lvl>=3) loadAdmin();
  if(!pollT) pollT=setInterval(poll, 12000);
}
window.addEventListener('online', ()=>{ online=true; sync(); });
window.addEventListener('offline', ()=>{ online=false; updSyncUI(); });

/* ---------- panel Equipo (administrador) ---------- */
const fdt = ms => ms ? new Date(ms).toLocaleString('es-SV',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : '';
const toLocalInput = ms => { if(!ms) return ''; const d=new Date(ms), p=n=>String(n).padStart(2,'0'); return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };
async function loadAdmin(){ if(!ME||ME.lvl<3) return; try{ ADM=await run('api_admin_list'); renderEquipo(); }catch(e){} }
async function adm(fn, ...a){
  try{ ADM=await run(fn, ...a); renderEquipo(); if(ADM.code) showCode(ADM.codeFor, ADM.code, ADM.self); return ADM; }
  catch(e){ if(!isAuthErr(e)) toast(errMsg(e)); return null; }
}
function showCode(nombre, code, self){
  $('#modalBody').innerHTML=`<div class="sec-h"><h2>Código de ${esc(nombre)}</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>
    <div class="codebox" id="codeTxt">${esc(code)}</div>
    <div class="status warn">Anótelo o cópielo ahora y entrégueselo en persona: <b>no se vuelve a mostrar</b>. Si se pierde, genere uno nuevo.</div>
    ${self?'<div class="status info">Cambió su propio código: tendrá que volver a entrar con el código nuevo.</div>':''}
    <div class="row"><button type="button" class="btn primary" id="copyCode" style="flex:1">Copiar código</button></div>`;
  $('#modal').hidden=false;
  $('#copyCode').onclick=()=>{ const t=code; (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>toast('Código copiado')).catch(()=>{ const r=document.createRange(); r.selectNodeContents($('#codeTxt')); const s=getSelection(); s.removeAllRanges(); s.addRange(r); toast('Seleccionado: cópielo con Copiar'); }); };
}
const EQ={tab:'personas',rol:'',q:'',open:''};
function eqTab(t){ if(t) EQ.tab=t; $$('#eqTabs [data-eqt]').forEach(b=>b.classList.toggle('on',b.dataset.eqt===EQ.tab)); ['personas','disp','jornada','elim','log'].forEach(x=>{ const el=$('#eqP-'+x); if(el) el.hidden=x!==EQ.tab; }); }
function renderEquipo(){
  eqTab();
  if(!ADM){ $('#eqUsers').innerHTML='<div class="empty">Cargando…</div>'; return; }
  const U=ADM.users||[], reqs=[]; U.forEach(u=>(u.reqs||[]).forEach(d=>reqs.push({u,d})));
  const bd=$('#eqBadge'); bd.hidden=!reqs.length; bd.textContent=reqs.length;
  $('#eqReqs').innerHTML=reqs.map(({u,d})=>`<div class="dev"><b>${esc(u.nombre)}</b><span>${esc(d.n)} · ${fdt(d.t)}</span><span class="spacer"></span><button type="button" class="btn sm primary" data-dev="aprobar" data-id="${esc(u.id)}" data-d="${esc(d.id)}">Aprobar</button><button type="button" class="btn sm danger" data-dev="rechazar" data-id="${esc(u.id)}" data-d="${esc(d.id)}">Rechazar</button></div>`).join('');
  if(!reqs.length) $('#eqReqs').innerHTML='<div class="empty">No hay solicitudes de dispositivo pendientes.</div>';
  const b2=$('#eqBadge2'); b2.hidden=!reqs.length; b2.textContent=reqs.length;
  const al=$('#eqAlert'); al.hidden=!reqs.length||EQ.tab!=='personas'; $('#eqAlertTx').textContent=reqs.length+(reqs.length===1?' solicitud de dispositivo':' solicitudes de dispositivo');
  const cont=U.filter(u=>u.rol==='Contador'&&u.estado!=='Baja'), act=cont.filter(u=>u.estado==='Activo').length;
  $('#eqJorMeta').textContent=`${act} de ${cont.length} contadores activos`;
  const showB=$('#eqBajas').checked, base=U.filter(u=>showB||u.estado!=='Baja');
  const RL=[['','Todos',()=>true],['Contador','Contadores',u=>u.rol==='Contador'],['Rotulador','Rotuladores',u=>u.rol==='Rotulador'],['Supervisor','Supervisores',u=>u.rol==='Supervisor'],['Administrador','Admin',u=>u.rol==='Administrador']];
  $('#eqRoles').innerHTML=RL.map(([k,t,f])=>`<button type="button" class="btn sm${EQ.rol===k?' primary':''}" data-eqrol="${k}">${t} <b>${base.filter(f).length}</b></button>`).join('');
  const pq=norm(EQ.q), L=base.filter(u=>(!EQ.rol||u.rol===EQ.rol)&&(!pq||norm(u.nombre).includes(pq))).sort((a,b)=>(a.estado==='Baja')-(b.estado==='Baja')||(ROLEORD[b.rol]-ROLEORD[a.rol])||a.nombre.localeCompare(b.nombre));
  $('#eqMeta').textContent=`${U.filter(u=>u.estado==='Activo').length} activas · ${U.filter(u=>u.estado==='Inactivo').length} inactivas`;
  $('#eqUsers').innerHTML=(L.length?`<div class="eqh"><span></span><span>Nombre</span><span>Rol</span><span class="c-d">Disp.</span><span class="c-a">Acceso hasta</span><span class="c-u">Último ingreso</span><span></span></div>`:'')+L.map(u=>{
    const vencido=u.vence&&Date.now()>u.vence, me=ME&&u.id===ME.id, open=EQ.open===u.id&&u.estado!=='Baja';
    const dot=u.estado==='Baja'?'m':u.estado!=='Activo'?'r':vencido?'y':'g';
    const acc=u.estado==='Baja'?'':vencido?'<span class="chip warn">vencido</span>':u.vence?fdt(u.vence):'sin vencimiento';
    const head=`<div class="eqr" data-eqx="${esc(u.id)}"><span class="dot ${dot}"></span><span class="nm"><b>${esc(u.nombre)}</b>${me?' <span class="chip info">Usted</span>':''}${u.estado==='Baja'?' <span class="chip mut">Baja</span>':u.estado!=='Activo'?' <span class="chip bad">Inactivo</span>':''}</span><span><span class="chip mut">${esc(u.rol)}</span></span><span class="c-d">${(u.devs||[]).length} / ${u.max}</span><span class="c-a hint">${acc}</span><span class="c-u hint">${u.ultimo?fdt(u.ultimo):'nunca'}</span><span class="ch">${u.estado==='Baja'?'':open?'▾':'▸'}</span></div>`;
    if(!open) return `<div class="eqrow${u.estado!=='Activo'?' off':''}" data-uid="${esc(u.id)}">${head}</div>`;
    return `<div class="eqrow open${u.estado!=='Activo'?' off':''}" data-uid="${esc(u.id)}">${head}<div class="eqx">
      <div class="grid3">
        <label class="f"><span>Rol</span><select data-f="rol" ${me?'disabled':''}>${['Contador','Rotulador','Supervisor','Administrador'].map(r=>`<option${r===u.rol?' selected':''}>${r}</option>`).join('')}</select></label>
        <label class="f"><span>Dispositivos permitidos</span><input type="number" min="1" max="10" data-f="max" value="${u.max}"></label>
        <label class="f"><span>Acceso hasta</span><input type="datetime-local" data-f="vence" value="${toLocalInput(u.vence)}"></label>
      </div>
      <div class="devs">${(u.devs||[]).length?(u.devs||[]).map(d=>`<div class="dev">📱 ${esc(d.n)} <span class="hint">desde ${fdt(d.t)}</span><span class="spacer"></span><button type="button" class="btn sm ghost" data-dev="quitar" data-id="${esc(u.id)}" data-d="${esc(d.id)}">Quitar</button></div>`).join(''):'<span class="hint">Aún no ha entrado desde ningún dispositivo.</span>'}</div>
      <div class="row">
        <button type="button" class="btn sm primary" data-u="guardar">Guardar cambios</button>
        ${me?'':`<button type="button" class="btn sm ${u.estado==='Activo'?'danger':'primary'}" data-u="${u.estado==='Activo'?'desactivar':'activar'}">${u.estado==='Activo'?'Desactivar':'Activar'}</button>`}
        <button type="button" class="btn sm" data-u="codigo">Nuevo código</button>
        <span class="spacer"></span>
        ${me?'':'<button type="button" class="btn sm ghost" data-u="baja" style="color:var(--bad)">Dar de baja</button>'}
      </div></div></div>`; }).join('')||'<div class="empty">No hay personas con ese filtro.</div>';
  const D=MINEDEL;
  const allDel=$('#eqDel').dataset.all==='1', DV=allDel?D:D.slice(0,8);
  $('#eqDel').innerHTML=D.length?DV.map(d=>`<div class="delrow"><span class="mono">${esc(d.blk||'¿?')}</span><span style="flex:1;min-width:0"><b>${esc(d.ubic)}</b> · ${esc(d.blk?((CAT.get(d.blk)||{}).d||''):d.desc)} · ${d.cant} u. · registró ${esc((d.cont||'').split(' ')[0])}<br><span class="hint">Eliminado: ${esc(d.del)}</span></span><button type="button" class="btn sm" data-restore="${esc(d.id)}">Restaurar</button></div>`).join('')+(D.length>8?`<button type="button" class="btn sm ghost" id="eqDelMore">${allDel?'Ver menos':'Ver los '+D.length+' eliminados'}</button>`:''):'<div class="empty">No hay registros eliminados.</div>';
  const q=norm($('#eqLogQ').value);
  const lg=(ADM.log||[]).filter(r=>!q||norm(r.join(' ')).includes(q));
  $('#eqLog').innerHTML=lg.map(r=>`<div class="logi${/BLOQUEO|fallido/i.test(r[3])?' alert':''}"><div class="h"><b class="a">${esc(r[3])}</b><span>${esc(r[1])}</span><span class="hint">${esc(r[0])}</span></div>${r[5]||r[4]?`<div class="d">${esc(r[5])}${r[4]?' · <span class="mono">'+esc(r[4])+'</span>':''}</div>`:''}</div>`).join('')||'<div class="empty">Sin acciones.</div>';
}
const ROLEORD={Contador:1,Rotulador:1,Supervisor:2,Administrador:3};
function wireEquipo(){
  $('#eqBajas').onchange=renderEquipo; $('#eqLogQ').oninput=renderEquipo; $('#eqQ').oninput=e=>{ EQ.q=e.target.value; renderEquipo(); };
  $('#tab-equipo').addEventListener('click', async e=>{
    const tb=e.target.closest('[data-eqt]'); if(tb){ eqTab(tb.dataset.eqt); renderEquipo(); return; }
    const rb=e.target.closest('[data-eqrol]'); if(rb){ EQ.rol=rb.dataset.eqrol; renderEquipo(); return; }
    const xr=e.target.closest('[data-eqx]'); if(xr){ EQ.open=EQ.open===xr.dataset.eqx?'':xr.dataset.eqx; renderEquipo(); return; }
    if(e.target.id==='eqDelMore'){ const el=$('#eqDel'); el.dataset.all=el.dataset.all==='1'?'':'1'; renderEquipo(); return; }
    const dv=e.target.closest('[data-dev]'); if(dv){ dv.disabled=true; await adm('api_admin_device', dv.dataset.id, dv.dataset.d, dv.dataset.dev); return; }
    const ub=e.target.closest('[data-u]'); if(!ub) return;
    const card=ub.closest('[data-uid]'), id=card.dataset.uid, a=ub.dataset.u;
    if(a==='guardar'){
      const v=card.querySelector('[data-f="vence"]').value;
      await adm('api_admin_update', id, {rol:card.querySelector('[data-f="rol"]').value, max:+card.querySelector('[data-f="max"]').value||1, vence: v?new Date(v).getTime():null});
      toast('Cambios guardados'); return;
    }
    if(a==='activar'||a==='desactivar'){ await adm('api_admin_update', id, {estado:a==='activar'?'Activo':'Inactivo'}); toast(a==='activar'?'Persona activada':'Persona desactivada: ya no puede registrar'); return; }
    if(a==='codigo'||a==='baja'){
      if(ub.dataset.armed!=='1'){ ub.dataset.armed='1'; const t=ub.textContent; ub.textContent=a==='baja'?'¿Dar de baja para siempre? Toque otra vez':'¿Generar otro? Desconecta sus dispositivos'; setTimeout(()=>{ if(ub.isConnected){ ub.dataset.armed=''; ub.textContent=t; } },4000); return; }
      if(a==='codigo') await adm('api_admin_newCode', id); else { await adm('api_admin_update', id, {estado:'Baja'}); toast('Persona dada de baja'); }
    }
  });
  $('#btnFin').onclick=async e=>{ const b=e.currentTarget; if(b.dataset.armed!=='1'){ b.dataset.armed='1'; b.textContent='¿Desactivar a todos los contadores? Toque otra vez'; setTimeout(()=>{ b.dataset.armed=''; b.textContent='Terminar jornada'; },4000); return; } b.dataset.armed=''; b.textContent='Terminar jornada'; const r=await adm('api_admin_jornada','terminar',null); if(r) toast(`Jornada terminada: ${r.n} contadores desactivados`); };
  $('#btnIni').onclick=async()=>{ const h=$('#inHasta').value; let v=null; if(h){ const [hh,mm]=h.split(':').map(Number); const d=new Date(); d.setHours(hh,mm,0,0); if(d.getTime()<Date.now()) d.setDate(d.getDate()+1); v=d.getTime(); } const r=await adm('api_admin_jornada','iniciar',v); if(r) toast(`Jornada iniciada: ${r.n} contadores activos`+(v?' hasta '+h:'')); };
  $('#btnNu').onclick=async()=>{ const n=$('#nuNombre').value.trim(); if(n.length<3){ $('#nuMsg').textContent='Escriba el nombre completo.'; return; } const v=$('#nuVence').value; $('#nuMsg').textContent='';
    const r=await adm('api_admin_addUser',{nombre:n,rol:$('#nuRol').value,max:+$('#nuMax').value||1,vence:v?new Date(v).getTime():null}); if(r){ $('#nuNombre').value=''; $('#nuVence').value=''; $('#eqAdd').open=false; } };
  document.addEventListener('click', e=>{ const b=e.target.closest('[data-restore]'); if(!b) return; restoreLocal(b.dataset.restore); });
  $('#btnUser').onclick=()=>{
    $('#modalBody').innerHTML=`<div class="sec-h"><h2>${esc(ME.nombre)}</h2><span class="spacer"></span><button type="button" class="btn ghost sm" data-close>Cerrar</button></div>
      <dl class="fdl"><dt>Rol</dt><dd>${esc(ME.rol)}</dd><dt>Acceso</dt><dd>${ME.vence?'hasta '+fdt(ME.vence):'sin vencimiento'}</dd><dt>Dispositivo</dt><dd>${esc(DEVNAME)}</dd></dl>
      <div class="status info">Todo lo que registre en este dispositivo queda a su nombre. Si alguien más lo usa, cierre sesión.</div>
      <div class="row"><button type="button" class="btn danger" id="btnLogout" style="flex:1">Cerrar sesión</button></div>`;
    $('#modal').hidden=false;
    $('#btnLogout').onclick=async()=>{ try{ await run('api_logout'); }catch(e){} closeModal(); onAuthFail('Sesión cerrada. Ingrese su código para volver.'); };
  };
  $('#loginForm').onsubmit=doLogin;
  $('#inCode').oninput=e=>{ let v=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6); if(v.length>3) v=v.slice(0,3)+'-'+v.slice(3); e.target.value=v; };
}

function init(){
  wire();
  if(TOKEN) startApp(); else showLogin();
}
init();
})();
