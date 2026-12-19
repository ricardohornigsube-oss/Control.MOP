import unittest
from dominio.finanzas import resumen_movimientos, monto_entero

class TestFinanzasDominio(unittest.TestCase):
    def test_saldos_con_notas_y_reversos(self):
        self.assertEqual(resumen_movimientos({'factura':1000,'nota_credito':100,'pago':600,'reverso':50}),
                         {'facturado_neto':900,'pagado_neto':550,'saldo_facturado':350})

    def test_sin_movimientos(self):
        self.assertEqual(resumen_movimientos({}),{'facturado_neto':0,'pagado_neto':0,'saldo_facturado':0})

    def test_montos_exactos_sin_conversion_silenciosa(self):
        self.assertEqual(monto_entero(100), 100)
        self.assertEqual(monto_entero(' -250 '), -250)
        self.assertEqual(monto_entero('10000000000'), 10_000_000_000)
        for valor in (True, False, 1.1, 1.0, '1.5', '1e2', '', None, '１２３'):
            with self.subTest(valor=valor):
                with self.assertRaises(ValueError):
                    monto_entero(valor)
