import unittest
from dominio.conciliacion_financiera import comparar_listas


class ConciliacionFinancieraTest(unittest.TestCase):
    def test_coincide_diferencia_y_faltantes(self):
        interno=[{'contrato':'A','corte':'2026-02-28','monto_clp':100},{'contrato':'B','corte':'2026-02-28','monto_clp':50},{'contrato':'C','corte':'2026-02-28','monto_clp':0}]
        fuente=[{'contrato':'a','corte':'2026-02-28','monto_clp':100},{'contrato':'B','corte':'2026-02-28','monto_clp':40},{'contrato':'D','corte':'2026-02-28','monto_clp':20}]
        resultado=comparar_listas(interno,fuente)
        self.assertEqual([r['estado'] for r in resultado],['coincide','diferencia','sin_fuente','sin_registro_interno'])
        self.assertEqual(resultado[1]['diferencia_clp'],10)
        self.assertIsNone(resultado[2]['fuente_clp'])

    def test_rechaza_duplicados_y_datos_invalidos(self):
        valido={'contrato':'QA','corte':'2026-02-28','monto_clp':10}
        for datos in ([valido,{**valido,'contrato':'qa'}],[{**valido,'corte':'2026-02-30'}],[{**valido,'monto_clp':True}],[{**valido,'monto_clp':-1}]):
            with self.assertRaises(ValueError): comparar_listas(datos,[])

    def test_cortes_diferentes_no_se_concilian(self):
        resultado=comparar_listas([{'contrato':'A','corte':'2026-01-31','monto_clp':100}],[{'contrato':'A','corte':'2026-02-28','monto_clp':100}])
        self.assertEqual({x['estado'] for x in resultado},{'sin_fuente','sin_registro_interno'})
