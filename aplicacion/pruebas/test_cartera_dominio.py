import unittest
from dominio.cartera import contar_etapas, filtrar_procesos


class CarteraTest(unittest.TestCase):
    def setUp(self):
        self.procesos=[{'id':'P1','name':'Fibra','service':'Internet','service_id':1,'responsible':'Ana','rfi_id':'R1','tender_id':'L1','rfi_year':2025,'tender_year':2026,'stage':'Evaluación por comisión'},
                       {'id':'P2','name':'Licencias','service':'Software','service_id':2,'responsible':'Luis','rfi_id':'R2','tender_id':'L2','rfi_year':2026,'tender_year':2025,'stage':'Implementación'}]

    def test_anos_independientes_y_servicios(self):
        self.assertEqual([p['id'] for p in filtrar_procesos(self.procesos,{'rfi_year':'2025'})],['P1'])
        self.assertEqual([p['id'] for p in filtrar_procesos(self.procesos,{'tender_year':'2025'})],['P2'])
        self.assertEqual(filtrar_procesos(self.procesos,{'service':'2','search':'fibra'}),[])

    def test_rechaza_filtros_invalidos(self):
        with self.assertRaises(ValueError):
            filtrar_procesos(self.procesos,{'rfi_year':'abc'})

    def test_etapas_de_evaluacion_en_licitacion(self):
        resultado=contar_etapas(self.procesos)
        self.assertEqual(resultado,{'rfi':0,'licitacion':1,'contrato':1,'otras':0})
