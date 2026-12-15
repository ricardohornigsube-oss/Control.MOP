import unittest
from dominio.auditoria_traspaso import auditar

class TestAuditoriaTraspaso(unittest.TestCase):
    def setUp(self):
        self.data={'schema':'mop-rc5-prototype','version':1,'processes':[{'id':'P1'},{'id':'P2'}],
                   'records':[{'id':'Q1','processId':'P1','type':'Cuota planificada'},
                              {'id':'F1','processId':'P1','type':'Factura','installmentId':'Q1'}]}

    def test_valido_no_importa_automaticamente(self):
        result=auditar(self.data)
        self.assertEqual((result['procesos'],result['registros']),(2,2))
        self.assertEqual(result['errores'],[])
        self.assertFalse(result['apto_para_importar'])

    def test_detecta_duplicados_y_referencias_entre_procesos(self):
        self.data['processes'].append({'id':'p1'})
        self.data['records'][1]['processId']='P2'
        errors=auditar(self.data)['errores']
        self.assertTrue(any('duplicado' in x for x in errors))
        self.assertTrue(any('installmentId' in x for x in errors))

    def test_rechaza_formato_no_reconocido(self):
        with self.assertRaises(ValueError): auditar({'schema':'otro'})

if __name__=='__main__': unittest.main()
