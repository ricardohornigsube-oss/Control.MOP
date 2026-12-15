"""Cálculos financieros locales; no sustituyen la conciliación institucional."""

def resumen_movimientos(totales):
    """Recibe montos agrupados por tipo y devuelve saldos reproducibles en CLP."""
    facturado=totales.get('factura',0)-totales.get('nota_credito',0)
    pagado=totales.get('pago',0)-totales.get('reverso',0)
    return {'facturado_neto':facturado,'pagado_neto':pagado,'saldo_facturado':facturado-pagado}
