"""Validación pura del modelo objetivo de cartera.

No lee ni escribe bases de datos; los datos reales requieren una migración
aprobada. Un resultado válido no constituye una aprobación institucional.
"""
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


def validar_cartera(datos):
    """Valida identidad, relaciones y montos; devuelve conteos, sin mutar datos."""
    if not isinstance(datos, dict):
        raise ErrorModelo('La cartera debe ser un objeto')
    nombres = ('servicios', 'iniciativas', 'rfis', 'procedimientos', 'contratos',
               'items_contrato', 'eventos_financieros')
    indices = {nombre: _indice(datos, nombre) for nombre in nombres}
    servicios, iniciativas, rfis, procedimientos, contratos, items, eventos = (
        indices[n] for n in nombres)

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
    return {nombre: len(indices[nombre]) for nombre in nombres}
