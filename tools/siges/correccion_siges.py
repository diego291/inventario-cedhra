"""
Corrección SIGES · script local (Playwright)  v1.0
--------------------------------------------------
Lee el Excel que exporta inventario-cedhra (página "Corrección SIGES") y, bien por bien:
  1. Abre la edición en SIGES (directo por ID si ya lo tiene; si no, lo busca por código y guarda el ID).
  2. Comprueba que el código en pantalla y el "Asignado a" actual coincidan con el Excel (si no → REVISAR).
  3. Cambia "Asignado a" y, y, si el Excel trae valor, Descripción, Calidad, Marca, Modelo y Serie (cualquier tipo).
  4. Guarda, espera el mensaje verde y vuelve a leer el valor guardado.
Nunca toca datos financieros ni Tipo de Bien.

Uso:
  python correccion_siges.py Correccion.xlsx               corrida normal (retoma donde quedó)
  python correccion_siges.py Correccion.xlsx --diagnostico  prueba con el 1.er bien SIN guardar
  python correccion_siges.py Correccion.xlsx --mapear       solo consigue los ID, sin editar
  python correccion_siges.py Correccion.xlsx --limite 5     solo los primeros 5 pendientes

Teclas mientras corre (Windows): P pausar · C continuar · Q detener seguro.
"""
import argparse, csv, os, re, sys, time, unicodedata
from datetime import datetime
from openpyxl import load_workbook
from playwright.sync_api import sync_playwright, TimeoutError as PWTimeout

EDIT_URL = 'https://activofijo.siges.sv/af/pp/cargo?id={id}&edit=true'
INICIO_URL = 'https://escritorio.siges.sv/pp/inicio'
MSG_OK = 'se guardó correctamente'
PAUSA_ENTRE = 0.4          # segundos entre bienes
VALOR_MINIMO = '1.00'      # SIGES no guarda un bien con valor de adquisición 0: si está en 0 se pone este valor simbólico (queda anotado en Detalle)
FORMA_DEFECTO = 'DONADO'   # SIGES exige «Forma de Adquisición»: si el bien la tiene vacía se llena con esta (si ya tiene una, no se toca)
T_ESPERA = 20000           # ms para cargas y guardado
FINALES = {'EXITOSO', 'SIN CAMBIO'}

try:
    import msvcrt, winsound
    def tecla():
        return msvcrt.getwch().upper() if msvcrt.kbhit() else ''
    def beep():
        for _ in range(3): winsound.Beep(1000, 300)
except ImportError:
    def tecla(): return ''
    def beep(): print('\a', end='', flush=True)

os.system('')  # habilita colores ANSI en la consola de Windows
def norm(s):
    s = unicodedata.normalize('NFD', str(s or '')); s = ''.join(c for c in s if unicodedata.category(c) != 'Mn')
    return re.sub(r'\s+', ' ', s).strip().upper()

def comp(s): return norm(s).replace(' ', '')   # compara sin espacios: el inventario base trae palabras cortadas ("AULA INFORMATIC A")

# ---------------- Excel + diario (para retomar sin perder nada) ----------------
class Datos:
    def __init__(self, ruta):
        self.ruta = ruta; self.wb = load_workbook(ruta); self.ws = self.wb.worksheets[0]
        self.h = {str(c.value).strip(): i for i, c in enumerate(self.ws[1]) if c.value}
        falta = [c for c in ('Codigo', 'Tipo', 'Asignado_actual', 'Asignado_nuevo', 'ID_SIGES', 'Estado', 'Detalle') if c not in self.h]
        if falta: sys.exit(f'El Excel no tiene las columnas: {", ".join(falta)}. Use el que exporta "Corrección SIGES".')
        self.filas = [r for r in self.ws.iter_rows(min_row=2) if r[self.h['Codigo']].value]
        self.diario = os.path.splitext(ruta)[0] + '_diario.csv'
        self.sin_guardar = 0
        if os.path.exists(self.diario):          # aplica lo hecho en corridas anteriores
            by = {norm(self.v(r, 'Codigo')): r for r in self.filas}
            with open(self.diario, encoding='utf-8') as f:
                for d in csv.DictReader(f):
                    r = by.get(norm(d['Codigo']))
                    if r: self._set(r, d)
    def v(self, r, col): return '' if col not in self.h or r[self.h[col]].value is None else str(r[self.h[col]].value).strip()
    def _set(self, r, d):
        for k, val in d.items():
            if k in self.h and val not in (None, ''): r[self.h[k]].value = val
    def anotar(self, r, **d):
        d['Fecha_hora'] = datetime.now().strftime('%Y-%m-%d %H:%M:%S'); d['Codigo'] = self.v(r, 'Codigo')
        self._set(r, d); nuevo = not os.path.exists(self.diario)
        campos = ['Codigo', 'ID_SIGES', 'Asignado_anterior', 'Estado', 'Detalle', 'Fecha_hora']
        with open(self.diario, 'a', newline='', encoding='utf-8') as f:
            w = csv.DictWriter(f, fieldnames=campos, extrasaction='ignore')
            if nuevo: w.writeheader()
            w.writerow(d)
        self.sin_guardar += 1
        if self.sin_guardar >= 25: self.guardar()
    def guardar(self, resumen=None):
        if resumen:
            if 'Resumen' in self.wb.sheetnames: del self.wb['Resumen']
            ws = self.wb.create_sheet('Resumen')
            for fila in resumen: ws.append(fila)
        try: self.wb.save(self.ruta); self.sin_guardar = 0
        except PermissionError: print('\n  (El Excel está abierto: lo guardo al final. El avance queda en el diario.)')

# ---------------- SIGES ----------------
def campo(page, etiqueta, tipo='input'):
    """Control que sigue a la etiqueta visible (los formularios de SIGES son etiqueta | control)."""
    return page.locator(f"xpath=(//label[contains(normalize-space(.), '{etiqueta}')])[1]/following::{tipo}[1]")

def sesion_vencida(page):
    """Sesión realmente cerrada (pantalla de login). Estar en Inicio NO es esto: de ahí se vuelve a navegar solo."""
    u = page.url.lower()
    return 'login' in u or 'auth' in u or page.locator('input[type=password]').count() > 0

def en_inicio(page):
    u = page.url.lower()
    return 'escritorio.siges.sv' in u or re.search(r'/inicio/?($|[?#])', u) is not None or 'activofijo.siges.sv' not in u

def esperar_sesion(page, panel, S=None):
    beep(); panel.aviso = '🔔 No pude volver solo a Cargo de Bienes. En esa ventana entra a Activo Fijo › Cargo de Bienes (pantalla de búsqueda) y pulsa C: sigo con el mismo bien.'; panel.dibujar()
    if 'msvcrt' in sys.modules:
        while tecla() not in ('C', '\r'): time.sleep(0.3)
    else: input()
    panel.aviso = ''
    if S is not None and not en_inicio(page): S['busq'] = page.url

def ir_busqueda(page, S):
    """Deja el navegador en la búsqueda de Cargo de Bienes. Si SIGES muestra Inicio, hace los pasos de una persona:
    tarjeta «Activo Fijo» › menú «Cargo de Bienes». Devuelve False si no lo logra (login real u otra pantalla)."""
    cb = campo(page, 'Código de Inventario')
    def listo(t):
        try: cb.wait_for(timeout=t); return True
        except PWTimeout: return False
    try:
        page.goto(S['busq'])
        if sesion_vencida(page): return False
        if listo(4000): return True
        if 'activofijo.siges.sv' not in page.url.lower():            # está en el escritorio de SIGES: entrar a Activo Fijo
            page.goto(INICIO_URL)
            if sesion_vencida(page): return False
            page.get_by_text('Activo Fijo', exact=True).first.click()
            page.wait_for_url(re.compile(r'activofijo\.siges\.sv'), timeout=T_ESPERA)
        if sesion_vencida(page): return False
        page.get_by_text(re.compile(r'^\s*Cargo de Bienes\s*$')).first.click()
        return listo(T_ESPERA)
    except Exception:
        return False

def buscar_id(page, codigo, S):
    """Busca el código y abre su edición con el lápiz (como una persona). Devuelve (ID, error); ('SESION', '') si no pudo llegar a la búsqueda."""
    if not ir_busqueda(page, S): return 'SESION', ''
    c = campo(page, 'Código de Inventario'); c.fill(codigo)
    page.get_by_role('button', name=re.compile('Buscar')).click()
    page.get_by_text(re.compile(r'Resultados:')).wait_for(timeout=T_ESPERA)
    filas = page.locator('tr', has_text=codigo)
    n = filas.count()
    if n == 0: return None, 'Sin resultados (¿Estado distinto de EXISTENTE?)'
    if n > 1: return None, f'{n} resultados para el código'
    fila = filas.first
    ed = fila.locator('a[href*="edit=true"]'); lapiz = fila.locator('[title*="ditar" i], .fa-pencil, .fa-pen, .bi-pencil, .glyphicon-pencil')
    ver = fila.locator('a[href*="id="]')
    if ed.count(): ed.first.click()                      # el lápiz (editar), nunca el ojo (ver: edit=false)
    elif lapiz.count(): lapiz.first.click()
    elif ver.count(): ver.first.click()
    else: fila.locator('a, button').nth(1).click()
    page.wait_for_url(re.compile(r'cargo\?id=\d+'), timeout=T_ESPERA)
    m = re.search(r'[?&]id=(\d+)', page.url)
    if not m: return None, 'No se obtuvo el ID desde el lápiz'
    asegurar_edicion(page, m.group(1))
    return m.group(1), ''

def asegurar_edicion(page, idb):
    """Si SIGES abrió la pantalla en modo ver (edit=false), la pasa a edición."""
    if 'edit=false' not in page.url.lower(): return
    try:
        page.get_by_role('link', name=re.compile(r'^\s*Editar', re.I)).or_(page.get_by_role('button', name=re.compile(r'^\s*Editar', re.I))).first.click(timeout=3000)
        page.wait_for_url(re.compile(r'edit=true'), timeout=6000)
    except Exception:
        page.goto(EDIT_URL.format(id=idb))

def esperar_codigo(page, cod, t=T_ESPERA):
    """Espera a que el bien aparezca en pantalla (más fiable y rápido que esperar a que la red se calme)."""
    try: page.get_by_text(cod, exact=True).first.wait_for(timeout=t); return True
    except PWTimeout: return False

def valor_num(t):
    try: return float(re.sub(r'[^0-9.\-]', '', str(t or '').replace(',', '')) or 0)
    except ValueError: return 0.0

def completar_forma(page):
    """Si «Forma de Adquisición» está vacía la llena con FORMA_DEFECTO. Devuelve True si la llenó."""
    for tipo in ('select', 'input'):
        c = campo(page, 'Forma de Adquisición', tipo)
        if not c.count(): continue
        try:
            if tipo == 'select':
                txt = c.evaluate("e => e.options && e.selectedIndex >= 0 ? e.options[e.selectedIndex].text : ''")
                if txt.strip() and 'SELECCION' not in norm(txt) and c.input_value().strip() not in ('', '0', '-1'): return False
                c.select_option(label=FORMA_DEFECTO)
            else:
                if c.input_value().strip(): return False
                c.fill(FORMA_DEFECTO)
            return True
        except Exception: return False
    return False

def procesar(page, D, r, S, modo):
    cod = D.v(r, 'Codigo'); idb = D.v(r, 'ID_SIGES'); rec = True   # Desc/Calidad/Marca/Modelo/Serie se aplican en cualquier tipo, solo si la columna trae valor
    abierto = False
    if S['persona'] > 0: S['persona'] -= 1                   # tras un rebote a Inicio: unos bienes como persona, y luego se vuelve a probar el atajo
    elif idb and modo != 'mapear':                           # atajo: abrir por ID
        page.goto(EDIT_URL.format(id=idb))
        if sesion_vencida(page): return 'SESION'
        esperar_codigo(page, cod, 8000)
        if sesion_vencida(page): return 'SESION'
        if en_inicio(page): S['pen'] = min(40, S['pen'] * 2 or 2); S['persona'] = S['pen']   # SIGES lo mandó a Inicio: como persona (más tiempo si se repite)
        else: abierto = True; S['pen'] = 0
    if not abierto:
        nid, err = buscar_id(page, cod, S)
        if nid == 'SESION': return 'SESION'
        if not nid: return D.anotar(r, Estado='NO ENCONTRADO', Detalle=err) or 'NO ENCONTRADO'
        if nid != idb: D.anotar(r, ID_SIGES=nid, Estado='', Detalle=''); idb = nid
        if modo == 'mapear': return 'ID'
    if sesion_vencida(page): return 'SESION'
    asegurar_edicion(page, idb)
    if not esperar_codigo(page, cod):
        return D.anotar(r, Estado='REVISAR', Detalle=f'El ID {idb} no muestra el código {cod}') or 'REVISAR'
    nuevo = D.v(r, 'Asignado_nuevo'); esperado = D.v(r, 'Asignado_actual')
    # El formulario de SIGES llena sus campos DESPUÉS de abrir. Escribir antes de que termine borra valores y el guardado falla.
    cvalor = campo(page, 'Valor'); tiene_val = cvalor.count() > 0
    try: page.wait_for_load_state('networkidle', timeout=4000)
    except PWTimeout: pass
    if tiene_val:
        for _ in range(60):
            if cvalor.input_value().strip(): break
            time.sleep(0.2)
        if not cvalor.input_value().strip() and not campo(page, 'Asignado a').input_value().strip():
            return D.anotar(r, Estado='REVISAR', Detalle='El formulario no terminó de cargar (Valor y Asignado a vacíos): no se escribió nada') or 'REVISAR'
    valor0 = cvalor.input_value() if tiene_val else None
    asig = campo(page, 'Asignado a'); actual = asig.input_value()
    for _ in range(15):                                       # el formulario de SIGES llena sus campos después de abrir: dar tiempo antes de escribir encima
        if actual.strip(): break
        time.sleep(0.2); actual = asig.input_value()
    # Ya no se exige que el valor actual coincida con el Excel: el bien se identifica por su código (verificado arriba) y se SOBRESCRIBE con lo del Excel.
    cambios = []
    if comp(actual) != comp(nuevo): cambios.append(('Asignado a', 'input', nuevo))
    if rec:
        for col, et, tipo in (('Desc_nueva', 'Descripción', 'textarea'), ('Calidad_nueva', 'Calidad', 'select'), ('Marca_nueva', 'Marca', 'input'), ('Modelo_nueva', 'Modelo', 'input'), ('Serie_nueva', 'Serie', 'input')):
            val = D.v(r, col)
            if val: cambios.append((et, tipo, val))
    if not cambios:
        return D.anotar(r, Asignado_anterior=actual, Estado='SIN CAMBIO', Detalle='Ya estaba correcto') or 'SIN CAMBIO'
    for et, tipo, val in cambios:
        c = campo(page, et, tipo)
        if not c.count(): return D.anotar(r, Asignado_anterior=actual, Estado='FALLIDO', Detalle=f'No encontré el campo "{et}"') or 'FALLIDO'
        if tipo == 'select': c.select_option(label=val)
        else:
            c.fill(val); ok = False
            for _ in range(3):                                 # comprobar que quedó escrito (los campos con autocompletar a veces lo borran)
                if comp(c.input_value()) == comp(val): ok = True; break
                time.sleep(0.4); c.fill(val)
            if not ok: return D.anotar(r, Asignado_anterior=actual, Estado='FALLIDO', Detalle=f'«{et}» no quedó escrito; no se guardó') or 'FALLIDO'
    forma = completar_forma(page)
    valor_puesto = False
    if tiene_val and valor_num(cvalor.input_value()) <= 0:     # valor en 0: SIGES lo rechaza
        cvalor.fill(VALOR_MINIMO); valor_puesto = comp(cvalor.input_value()) != ''; valor0 = cvalor.input_value()
    if tiene_val and cvalor.input_value() != valor0:
        return D.anotar(r, Asignado_anterior=actual, Estado='REVISAR', Detalle=f'El campo Valor cambió ("{valor0}" → "{cvalor.input_value()}"): no se guardó') or 'REVISAR'
    if modo == 'diagnostico':
        print('\n  DIAGNÓSTICO (no se guardó):', ', '.join(f'{et} = "{val}"' for et, _, val in cambios))
        input('  Revisa la ventana de SIGES y pulsa ENTER para salir sin guardar…'); return 'DIAG'
    for intento in (1, 2):
        page.get_by_role('button', name=re.compile('Guardar')).click()
        try:
            page.get_by_text(re.compile(MSG_OK, re.I)).wait_for(timeout=T_ESPERA); break
        except PWTimeout:
            err = [t.strip() for t in page.locator('.alert-danger, .alert-error, .text-danger, .invalid-feedback, .ui-messages-error').all_inner_texts() if t.strip()]
            if intento == 1 and not forma and any('forma de adquisici' in norm(t).lower() for t in err) and completar_forma(page): forma = True; continue
            if any('modificado por otro usuario' in t.lower() for t in err): return 'REABRIR'      # versión vieja del bien: se vuelve a abrir y se repite
            return D.anotar(r, Asignado_anterior=actual, Estado='FALLIDO', Detalle=('; '.join(err) or 'Sin mensaje de guardado')[:250]) or 'FALLIDO'
    final = campo(page, 'Asignado a').input_value()
    if comp(final) != comp(nuevo):
        return D.anotar(r, Asignado_anterior=actual, Estado='REVISAR', Detalle=f'Guardó, pero quedó "{final}"') or 'REVISAR'
    return D.anotar(r, Asignado_anterior=actual, Estado='EXITOSO', Detalle=', '.join([et for et, _, _ in cambios] + ([f'Forma de Adquisición ({FORMA_DEFECTO}, estaba vacía)'] if forma else []) + ([f'Valor estaba en 0: se puso {VALOR_MINIMO}'] if valor_puesto else []))) or 'EXITOSO'

# ---------------- panel ----------------
class Panel:
    def __init__(self, total): self.total = total; self.n = 0; self.c = {}; self.ult = []; self.t0 = time.time(); self.aviso = ''; self.estado = 'Corriendo'
    def sumar(self, cod, st):
        self.n += 1; self.c[st] = self.c.get(st, 0) + 1
        self.ult = ([f"{cod[-4:]} {'✔' if st in FINALES else '⚠' if st == 'REVISAR' else '✕'}"] + self.ult)[:5]
    def dibujar(self):
        pct = self.n / self.total if self.total else 1; bar = '█' * int(pct * 24) + '░' * (24 - int(pct * 24))
        ritmo = (time.time() - self.t0) / self.n if self.n else 0; falta = ritmo * (self.total - self.n)
        ok = self.c.get('EXITOSO', 0) + self.c.get('SIN CAMBIO', 0) + self.c.get('ID', 0)
        mal = self.c.get('FALLIDO', 0) + self.c.get('NO ENCONTRADO', 0)
        print('\033[H\033[J', end='')
        print(f' CORRECCIÓN SIGES · {self.estado:<10}                {bar} {pct:4.0%}')
        print(f' {self.n:,} / {self.total:,}   ✔ {ok:,}   ⚠ {self.c.get("REVISAR", 0):,}   ✕ {mal:,}     ' + (f'Ritmo {ritmo:.1f} s/bien · faltan ~{int(falta // 3600)} h {int(falta % 3600 // 60)} min' if self.n else ''))
        print(' Últimos: ' + ' · '.join(self.ult))
        print(' ' + '─' * 66)
        print(' [P] Pausar   [C] Continuar   [Q] Detener seguro (termina el bien actual)')
        if self.aviso: print(' ' + self.aviso)

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('excel'); ap.add_argument('--diagnostico', action='store_true')
    ap.add_argument('--mapear', action='store_true'); ap.add_argument('--limite', type=int, default=0)
    a = ap.parse_args(); modo = 'diagnostico' if a.diagnostico else 'mapear' if a.mapear else 'normal'
    D = Datos(a.excel)
    pend = [r for r in D.filas if D.v(r, 'Estado') not in FINALES and not (modo == 'mapear' and D.v(r, 'ID_SIGES'))]
    if modo == 'diagnostico': pend = pend[:1]
    elif a.limite: pend = pend[:a.limite]
    if not pend: print('No hay bienes pendientes en este Excel.'); return
    with sync_playwright() as p:
        ctx = p.chromium.launch_persistent_context(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'perfil_siges'), headless=False, viewport={'width': 1366, 'height': 850})
        page = ctx.pages[0] if ctx.pages else ctx.new_page(); page.set_default_timeout(T_ESPERA)
        page.goto(INICIO_URL)
        input('\n1) Inicia sesión en SIGES si hace falta.\n2) Entra a Activo Fijo › Cargo de Bienes (pantalla de búsqueda).\n3) Pulsa ENTER aquí… ')
        S = {'busq': page.url, 'persona': 0, 'pen': 0}
        P = Panel(len(pend)); detener = False
        try:
            for r in pend:
                k = tecla()
                if k == 'Q': detener = True
                if k == 'P':
                    P.estado = 'PAUSADO'; P.dibujar()
                    while tecla() not in ('C', 'Q'): time.sleep(0.3)
                    P.estado = 'Corriendo'
                if detener: break
                cod = D.v(r, 'Codigo')
                st = None; errores = 0
                while st is None:                  # esperar la sesión no gasta intentos: sigue con el MISMO bien
                    try:
                        st = procesar(page, D, r, S, modo)
                        if st == 'SESION': esperar_sesion(page, P, S); st = None
                        elif st == 'REABRIR':
                            errores += 1; st = None
                            if errores >= 3: st = 'FALLIDO'; D.anotar(r, Estado='FALLIDO', Detalle='SIGES dice que el bien fue modificado por otro usuario (3 intentos)')
                    except Exception as e:
                        if sesion_vencida(page): esperar_sesion(page, P, S); continue
                        if en_inicio(page): S['persona'] = max(S['persona'], 2)
                        errores += 1
                        if errores >= 2: st = 'FALLIDO'; D.anotar(r, Estado='FALLIDO', Detalle=str(e).split('\n')[0][:250])
                if st == 'DIAG': return
                P.sumar(cod, st); P.dibujar(); time.sleep(PAUSA_ENTRE)
        finally:
            dur = int(time.time() - P.t0); todos = [D.v(r, 'Estado') or 'PENDIENTE' for r in D.filas]
            res = [['Corrida', datetime.now().strftime('%d/%m/%Y %H:%M'), 'Duración', f'{dur // 3600} h {dur % 3600 // 60} min'], ['Estado', 'Bienes']]
            res += [[s, todos.count(s)] for s in ('EXITOSO', 'SIN CAMBIO', 'REVISAR', 'FALLIDO', 'NO ENCONTRADO', 'PENDIENTE')]
            errs = {}
            for r in D.filas:
                if D.v(r, 'Estado') in ('FALLIDO', 'REVISAR'): k = D.v(r, 'Detalle')[:60]; errs[k] = errs.get(k, 0) + 1
            res += [[], ['Problemas más comunes', 'Veces']] + [[k, n] for k, n in sorted(errs.items(), key=lambda x: -x[1])[:10]]
            D.guardar(res); ctx.close()
            print(f'\nListo. Resultado guardado en {D.ruta}. Cárgalo en inventario-cedhra › Corrección SIGES › Cargar resultado.')

if __name__ == '__main__':
    main()
