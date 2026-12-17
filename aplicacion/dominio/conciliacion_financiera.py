"""Comparación de prueba sin acceso a fuentes oficiales ni efectos laterales."""
from datetime import date

MAX_CLP = 10**15


def validar_registro(registro):
    if not isinstance(registro, dict):
        raise ValueError('El registro debe ser un objeto')
    identificador = registro.get('contrato')
    corte = registro.get('corte')
    monto = registro.get('monto_clp')
    if not isinstance(identificador, str) or not identificador.strip() or len(identificador) > 200:
        raise ValueError('Contrato inválido')
    if not isinstance(corte, str):
        raise ValueError('Corte inválido')
    try:
        if date.fromisoformat(corte).isoformat() != corte:
            raise ValueError()
    except ValueError as exc:
        raise ValueError('Corte inválido') from exc
    if isinstance(monto, bool) or not isinstance(monto, int) or not 0 <= monto <= MAX_CLP:
        raise ValueError('Monto inválido')
    return {'contrato': identificador.strip(), 'corte': corte, 'monto_clp': monto}


def comparar_listas(internos, fuente):
    """Compara una fila por contrato y corte, sin modificar registros ni aprobar pagos."""
    if not isinstance(internos, list) or not isinstance(fuente, list) or len(internos) > 10000 or len(fuente) > 10000:
        raise ValueError('Se requieren listas de hasta 10.000 registros')

    def indexar(registros):
        resultado = {}
        for fila in registros:
            valor = validar_registro(fila)
            clave = (valor['contrato'].casefold(), valor['corte'])
            if clave in resultado:
                raise ValueError('Contrato y corte duplicados')
            resultado[clave] = valor
        return resultado

    base, referencia = indexar(internos), indexar(fuente)
    salida = []
    for clave in sorted(base.keys() | referencia.keys()):
        interno, externo = base.get(clave), referencia.get(clave)
        diferencia = interno['monto_clp'] - externo['monto_clp'] if interno and externo else None
        estado = ('sin_registro_interno' if not interno else 'sin_fuente' if not externo
                  else 'coincide' if diferencia == 0 else 'diferencia')
        salida.append({'contrato': (interno or externo)['contrato'], 'corte': clave[1],
                       'interno_clp': interno['monto_clp'] if interno else None,
                       'fuente_clp': externo['monto_clp'] if externo else None,
                       'diferencia_clp': diferencia, 'estado': estado})
    return salida
