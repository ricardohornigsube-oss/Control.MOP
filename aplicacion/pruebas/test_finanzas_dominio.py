import unittest
from dominio.finanzas import resumen_movimientos

class TestFinanzasDominio(unittest.TestCase):
    def test_saldos_con_notas_y_reversos(self):
        self.assertEqual(resumen_movimientos({'factura':1000,'nota_credito':100,'pago':600,'reverso':50}),
                         {'facturado_neto':900,'pagado_neto':550,'saldo_facturado':350})

    def test_sin_movimientos(self):
        self.assertEqual(resumen_movimientos({}),{'facturado_neto':0,'pagado_neto':0,'saldo_facturado':0})
