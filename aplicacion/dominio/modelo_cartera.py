"""Validación pura del modelo objetivo de cartera.

No lee ni escribe bases de datos; los datos reales requieren una migración
aprobada. Un resultado válido no constituye una aprobación institucional.
"""
from collections import defaultdict
from datetime import date


class ErrorModelo(ValueError):
    """Los datos no cumplen las reglas de integridad del modelo."""


TIPOS_EVENTO = {'recepcion', 'factura', 'nota_credito', 'devengo', 'pago', 'reverso'}
TIPOS_CONTRATACION = {'licitacion_publica', 'licitacion_privada', 'compra_agil',
                      'convenio_marco', 'trato_directo', 'otro'}


def _texto(valor, campo):
    if not isinstance(valor, str) or not valor.strip():
        raise ErrorModelo(f'{campo}: se requiere texto no vacío')
    return valor.strip()


def _indice(datos, coleccion):
    filas = datos.get(coleccion, [])
    if not isinstance(filas, list):
        raise ErrorModelo(f'{coleccion}: se requiere una lista')
    salida = {}
    for fila in filas:
        if not isinstance(fila, dict):
            raise ErrorModelo(f'{coleccion}: registro inválido')
        identificador = _texto(fila.get('id'), f'{coleccion}.id')
        clave = identificador.casefold()
        if clave in salida:
            raise ErrorModelo(f'{coleccion}: identificador duplicado: {identificador}')
        salida[clave] = fila
    return salida


def _referencia(indice, valor, campo):
    clave = _texto(valor, campo).casefold()
    if clave not in indice:
        raise ErrorModelo(f'{campo}: referencia inexistente')
    return indice[clave]


def _moneda(valor, campo):
    if not isinstance(valor, str) or len(valor) != 3 or not valor.isascii() or not valor.isalpha() or valor != valor.upper():
        raise ErrorModelo(f'{campo}: use un código de moneda de tres letras mayúsculas')
    return valor


def _monto(valor, campo):
    if isinstance(valor, bool) or not isinstance(valor, int) or valor < 0:
        raise ErrorModelo(f'{campo}: use unidades mínimas enteras no negativas')


def _fecha(valor, campo):
    if not isinstance(valor, str):
        raise ErrorModelo(f'{campo}: fecha inválida')
    try:
        fecha = date.fromisoformat(valor)
    except ValueError as exc:
        raise ErrorModelo(f'{campo}: fecha inválida') from exc
    if fecha.isoformat() != valor:
        raise ErrorModelo(f'{campo}: use AAAA-MM-DD')


def _validar_controles(indices):
    presupuestos = indices['presupuestos']
    ajustes = indices['ajustes_presupuesto']
    asignaciones = indices['asignaciones_presupuesto']
    documentos = indices['documentos']
    versiones = indices['versiones_documento']
    personas = indices['personas']
    revisiones = indices['revisiones_documento']
    claves = set()
    for presupuesto in presupuestos.values():
        ano = presupuesto.get('ano')
        if isinstance(ano, bool) or not isinstance(ano, int) or not 1900 <= ano <= 2100:
            raise ErrorModelo('presupuesto.ano: año inválido')
        subtitulo = _texto(presupuesto.get('subtitulo'), 'presupuesto.subtitulo')
        fuente = _texto(presupuesto.get('fuente'), 'presupuesto.fuente')
        moneda = _moneda(presupuesto.get('moneda'), 'presupuesto.moneda')
        _monto(presupuesto.get('inicial'), 'presupuesto.inicial')
        clave = (ano, subtitulo.casefold(), fuente.casefold(), moneda)
        if clave in claves:
            raise ErrorModelo('Presupuesto duplicado para año, subtítulo, fuente y moneda')
        claves.add(clave)
    for ajuste in ajustes.values():
        _referencia(presupuestos, ajuste.get('presupuesto_id'), 'ajuste.presupuesto_id')
        monto = ajuste.get('monto')
        if isinstance(monto, bool) or not isinstance(monto, int) or monto == 0:
            raise ErrorModelo('ajuste.monto: use un entero positivo o negativo distinto de cero')
        _fecha(ajuste.get('fecha'), 'ajuste.fecha')
        _texto(ajuste.get('referencia'), 'ajuste.referencia')
    for presupuesto in presupuestos.values():
        vigente = presupuesto['inicial'] + sum(
            a['monto'] for a in ajustes.values()
            if a['presupuesto_id'].strip().casefold() == presupuesto['id'].strip().casefold())
        if vigente < 0:
            raise ErrorModelo('El presupuesto vigente no puede ser negativo')
    pares = set()
    for asignacion in asignaciones.values():
        presupuesto = _referencia(presupuestos, asignacion.get('presupuesto_id'), 'asignacion.presupuesto_id')
        item = _referencia(indices['items_contrato'], asignacion.get('item_id'), 'asignacion.item_id')
        _monto(asignacion.get('monto'), 'asignacion.monto')
        if presupuesto['moneda'] != item['moneda'] or presupuesto['subtitulo'].strip().casefold() != item['subtitulo'].strip().casefold():
            raise ErrorModelo('La asignación requiere igual moneda y subtítulo del ítem')
        par = (presupuesto['id'].strip().casefold(), item['id'].strip().casefold())
        if par in pares:
            raise ErrorModelo('La asignación del ítem a ese presupuesto está duplicada')
        pares.add(par)
    for persona in personas.values():
        _texto(persona.get('nombre'), 'persona.nombre')
        _texto(persona.get('area'), 'persona.area')
    entidades = {'iniciativa': 'iniciativas', 'rfi': 'rfis',
                 'procedimiento': 'procedimientos', 'contrato': 'contratos'}
    for documento in documentos.values():
        _texto(documento.get('nombre'), 'documento.nombre')
        tipo = documento.get('entidad_tipo')
        if tipo not in entidades:
            raise ErrorModelo('documento.entidad_tipo: entidad inválida')
        _referencia(indices[entidades[tipo]], documento.get('entidad_id'), 'documento.entidad_id')
    numeros = set()
    for version in versiones.values():
        documento = _referencia(documentos, version.get('documento_id'), 'version.documento_id')
        numero = version.get('numero')
        if isinstance(numero, bool) or not isinstance(numero, int) or numero < 1:
            raise ErrorModelo('version.numero: use un entero positivo')
        _fecha(version.get('fecha'), 'version.fecha')
        _texto(version.get('referencia'), 'version.referencia')
        clave = (documento['id'].strip().casefold(), numero)
        if clave in numeros:
            raise ErrorModelo('Versión documental duplicada')
        numeros.add(clave)
    for revision in revisiones.values():
        _referencia(versiones, revision.get('version_id'), 'revision.version_id')
        _referencia(personas, revision.get('persona_id'), 'revision.persona_id')
        _texto(revision.get('area'), 'revision.area')
        _texto(revision.get('comentario'), 'revision.comentario')
        _fecha(revision.get('fecha'), 'revision.fecha')
        if revision.get('decision') not in {'pendiente', 'observada', 'conforme', 'rechazada'}:
            raise ErrorModelo('revision.decision: decisión inválida')


def validar_cartera(datos):
    """Valida identidad, relaciones y montos; devuelve conteos, sin mutar datos."""
    if not isinstance(datos, dict):
        raise ErrorModelo('La cartera debe ser un objeto')
    nombres = ('servicios', 'iniciativas', 'rfis', 'procedimientos', 'contratos',
               'items_contrato', 'eventos_financieros', 'presupuestos',
               'ajustes_presupuesto', 'asignaciones_presupuesto', 'documentos',
               'versiones_documento', 'personas', 'revisiones_documento')
    indices = {nombre: _indice(datos, nombre) for nombre in nombres}
    servicios, iniciativas, rfis, procedimientos, contratos, items, eventos = (
        indices[n] for n in nombres[:7])

    for servicio in servicios.values():
        _texto(servicio.get('nombre'), 'servicio.nombre')
    for iniciativa in iniciativas.values():
        _texto(iniciativa.get('nombre'), 'iniciativa.nombre')
        _referencia(servicios, iniciativa.get('servicio_id'), 'iniciativa.servicio_id')
        if iniciativa.get('predecesora_id'):
            anterior = _referencia(iniciativas, iniciativa['predecesora_id'], 'iniciativa.predecesora_id')
            if _texto(anterior.get('servicio_id'), 'predecesora.servicio_id').casefold() != iniciativa['servicio_id'].strip().casefold():
                raise ErrorModelo('La iniciativa predecesora debe pertenecer al mismo servicio')
    for iniciativa in iniciativas.values():
        vistos = set()
        actual = iniciativa
        while actual:
            clave = actual['id'].strip().casefold()
            if clave in vistos:
                raise ErrorModelo('La continuidad no puede contener ciclos')
            vistos.add(clave)
            anterior = actual.get('predecesora_id')
            actual = _referencia(iniciativas, anterior, 'iniciativa.predecesora_id') if anterior else None

    for rfi in rfis.values():
        _referencia(iniciativas, rfi.get('iniciativa_id'), 'rfi.iniciativa_id')
    for procedimiento in procedimientos.values():
        iniciativa = _referencia(iniciativas, procedimiento.get('iniciativa_id'), 'procedimiento.iniciativa_id')
        if procedimiento.get('modalidad') not in TIPOS_CONTRATACION:
            raise ErrorModelo('procedimiento.modalidad: modalidad inválida')
        if procedimiento.get('rfi_id'):
            rfi = _referencia(rfis, procedimiento['rfi_id'], 'procedimiento.rfi_id')
            if rfi['iniciativa_id'].strip().casefold() != iniciativa['id'].strip().casefold():
                raise ErrorModelo('El RFI y el procedimiento deben pertenecer a la misma iniciativa')

    for contrato in contratos.values():
        _referencia(procedimientos, contrato.get('procedimiento_id'), 'contrato.procedimiento_id')
        _moneda(contrato.get('moneda'), 'contrato.moneda')
        _monto(contrato.get('monto_original'), 'contrato.monto_original')
        _fecha(contrato.get('inicio'), 'contrato.inicio')
        _fecha(contrato.get('termino'), 'contrato.termino')
        if contrato['termino'] < contrato['inicio']:
            raise ErrorModelo('contrato: el término precede al inicio')

    for item in items.values():
        contrato = _referencia(contratos, item.get('contrato_id'), 'item.contrato_id')
        _texto(item.get('nombre'), 'item.nombre')
        _texto(item.get('subtitulo'), 'item.subtitulo')
        _monto(item.get('monto'), 'item.monto')
        if _moneda(item.get('moneda'), 'item.moneda') != contrato['moneda']:
            raise ErrorModelo('El ítem y el contrato deben usar la misma moneda')

    for evento in eventos.values():
        contrato = _referencia(contratos, evento.get('contrato_id'), 'evento.contrato_id')
        if evento.get('tipo') not in TIPOS_EVENTO:
            raise ErrorModelo('evento.tipo: tipo inválido')
        _monto(evento.get('monto'), 'evento.monto')
        _fecha(evento.get('fecha'), 'evento.fecha')
        if _moneda(evento.get('moneda'), 'evento.moneda') != contrato['moneda']:
            raise ErrorModelo('El evento y el contrato deben usar la misma moneda')
        if evento.get('item_id'):
            item = _referencia(items, evento['item_id'], 'evento.item_id')
            if item['contrato_id'].strip().casefold() != contrato['id'].strip().casefold():
                raise ErrorModelo('El ítem financiero pertenece a otro contrato')
        origen_id = evento.get('origen_id')
        if evento['tipo'] in {'nota_credito', 'reverso'} and not origen_id:
            raise ErrorModelo('La nota de crédito o reverso requiere documento de origen')
        if origen_id:
            origen = _referencia(eventos, origen_id, 'evento.origen_id')
            esperado = {'nota_credito': 'factura', 'pago': 'factura', 'reverso': 'pago'}.get(evento['tipo'])
            if esperado is None or origen.get('tipo') != esperado:
                raise ErrorModelo('El tipo de documento de origen no corresponde')
            if origen['contrato_id'].strip().casefold() != contrato['id'].strip().casefold():
                raise ErrorModelo('El documento de origen pertenece a otro contrato')
            _fecha(origen.get('fecha'), 'evento_origen.fecha')
            if evento['fecha'] < origen['fecha']:
                raise ErrorModelo('El movimiento no puede ser anterior a su documento de origen')

    # Una factura puede tener pagos, créditos y reversos distribuidos en
    # diferentes fechas. Evaluar cada día evita que un reverso posterior
    # oculte una sobreaplicación anterior. Los pagos sin origen permanecen
    # pendientes de asignación y no se dan por conciliados.
    por_factura = defaultdict(lambda: defaultdict(lambda: [0, 0]))
    reversos_por_pago = defaultdict(int)
    for evento in eventos.values():
        tipo = evento['tipo']
        origen_id = evento.get('origen_id')
        if tipo == 'pago' and origen_id:
            por_factura[origen_id.strip().casefold()][evento['fecha']][0] += evento['monto']
        elif tipo == 'nota_credito':
            por_factura[origen_id.strip().casefold()][evento['fecha']][1] += evento['monto']
        elif tipo == 'reverso':
            pago = _referencia(eventos, origen_id, 'reverso.origen_id')
            clave_pago = pago['id'].strip().casefold()
            reversos_por_pago[clave_pago] += evento['monto']
            if pago.get('origen_id'):
                por_factura[pago['origen_id'].strip().casefold()][evento['fecha']][0] -= evento['monto']
    for clave_pago, monto in reversos_por_pago.items():
        if monto > eventos[clave_pago]['monto']:
            raise ErrorModelo('Los reversos acumulados no pueden superar el pago de origen')
    for clave_factura, dias in por_factura.items():
        factura = eventos[clave_factura]
        pagado = credito = 0
        for dia in sorted(dias):
            pagado += dias[dia][0]
            credito += dias[dia][1]
            if credito > factura['monto']:
                raise ErrorModelo('Las notas de crédito acumuladas no pueden superar la factura')
            if pagado < 0 or pagado > factura['monto'] - credito:
                raise ErrorModelo('El pago neto acumulado supera el saldo de la factura')
    _validar_controles(indices)
    return {nombre: len(indices[nombre]) for nombre in nombres}


def resumen_presupuestario(datos):
    """Compara presupuesto declarado y asignaciones sin presentar datos oficiales."""
    validar_cartera(datos)
    resultados = []
    for presupuesto in datos.get('presupuestos', []):
        clave = presupuesto['id'].strip().casefold()
        ajuste = sum(a['monto'] for a in datos.get('ajustes_presupuesto', [])
                     if a['presupuesto_id'].strip().casefold() == clave)
        asignado = sum(a['monto'] for a in datos.get('asignaciones_presupuesto', [])
                       if a['presupuesto_id'].strip().casefold() == clave)
        vigente = presupuesto['inicial'] + ajuste
        resultados.append({'presupuesto_id': presupuesto['id'], 'vigente': vigente,
                           'asignado': asignado, 'diferencia': vigente - asignado,
                           'alerta_sobreasignacion': asignado > vigente})
    return resultados
