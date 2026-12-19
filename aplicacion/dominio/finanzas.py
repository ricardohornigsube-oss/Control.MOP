"""Cálculos financieros locales; no sustituyen la conciliación institucional."""

def resumen_movimientos(totales):
    """Recibe montos agrupados por tipo y devuelve saldos reproducibles en CLP."""
    facturado=totales.get('factura',0)-totales.get('nota_credito',0)
    pagado=totales.get('pago',0)-totales.get('reverso',0)
    return {'facturado_neto':facturado,'pagado_neto':pagado,'saldo_facturado':facturado-pagado}


def monto_entero(valor):
    """Acepta CLP enteros sin redondear ni convertir booleanos o decimales."""
    if isinstance(valor, bool):
        raise ValueError('El monto debe ser un número entero en CLP')
    if isinstance(valor, int):
        return valor
    if isinstance(valor, str):
        texto = valor.strip()
        digitos = texto[1:] if texto.startswith('-') else texto
        if digitos and all('0' <= caracter <= '9' for caracter in digitos):
            return int(texto)
    raise ValueError('El monto debe ser un número entero en CLP')
