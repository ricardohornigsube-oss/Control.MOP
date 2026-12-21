import copy
import unittest

from dominio.preflight_rc5 import previsualizar_respaldo


def copia_qa():
    return {
        'schema':'mop-rc5-prototype', 'version':1,
        'processes':[
            {'id':'QA-A', 'name':'Fibra ficticia', 'serviceKey':'Fibra QA', 'successor':'QA-B',
             'contractStart':'2026-01-01', 'endDate':'2026-12-31', 'contractAmount':'1000',
             'pacPlanes':{'2026':{}}, 'initiativeAttachment':'CONTENIDO-CONFIDENCIAL'},
            {'id':'QA-B', 'name':'Renovación ficticia', 'serviceKey':'Fibra QA'},
            {'id':'QA-C', 'name':'Licencias ficticias', 'serviceKey':'Licencias QA'},
        ],
        'records':[
            {'id':'Q1','processId':'QA-A','type':'Cuota planificada'},
            {'id':'F1','processId':'QA-A','type':'Factura','date':'2026-02-28',
             'amount':'1000','installmentId':'Q1','fileContent':'CONTENIDO-CONFIDENCIAL'},
            {'id':'PG1','processId':'QA-A','type':'Pago','date':'2026-03-01',
             'amount':400,'installmentId':'Q1','sourceId':'F1','recordAttachment':'CONTENIDO-CONFIDENCIAL'},
        ],
    }


class TestPreflightRC5(unittest.TestCase):
    def test_cuenta_sin_modificar_ni_exponer_documentos(self):
        copia = copia_qa()
        original = copy.deepcopy(copia)
        resultado = previsualizar_respaldo(copia)
        self.assertEqual(copia, original)
        self.assertEqual((resultado['procesos'], resultado['registros'], resultado['planes_pac']), (3, 3, 1))
        self.assertEqual(resultado['servicios_por_nombre_no_confirmados'], 2)
        self.assertEqual(resultado['documentos'], {'adjuntos_iniciativa':1, 'adjuntos_registro':1, 'versiones_con_contenido':1})
        self.assertEqual(resultado['finanzas_declaradas']['Factura']['montos_por_moneda_declarada'], {'NO INFORMADA':1000})
        self.assertNotIn('CONTENIDO-CONFIDENCIAL', str(resultado))
        self.assertFalse(resultado['apto_para_importar'])

    def test_detecta_cruce_de_servicio_y_ciclo(self):
        copia = copia_qa()
        copia['processes'][0]['successor'] = 'QA-C'
        copia['processes'][2]['successor'] = 'QA-A'
        codigos = [x['codigo'] for x in previsualizar_respaldo(copia)['alertas']]
        self.assertIn('sucesor_servicio_distinto_o_ausente', codigos)
        self.assertIn('ciclo_continuidad', codigos)

    def test_detecta_referencias_financieras_y_fecha_invalidas(self):
        copia = copia_qa()
        copia['records'][2].update(processId='QA-C', date='2026-02-30', amount='10.5')
        codigos = [x['codigo'] for x in previsualizar_respaldo(copia)['alertas']]
        for codigo in ('monto_financiero_invalido', 'fecha_financiera_invalida',
                       'cuota_ausente_o_incompatible', 'origen_financiero_ausente_o_incompatible'):
            self.assertIn(codigo, codigos)

    def test_no_mezcla_monedas(self):
        copia = copia_qa()
        copia['records'].append({'id':'F2','processId':'QA-A','type':'Factura','date':'2026-02-28',
                                 'amount':20,'currency':'USD','installmentId':'Q1'})
        montos = previsualizar_respaldo(copia)['finanzas_declaradas']['Factura']['montos_por_moneda_declarada']
        self.assertEqual(montos, {'NO INFORMADA':1000, 'USD':20})

    def test_detecta_duplicados_sin_asumir_identidades(self):
        copia = copia_qa()
        copia['processes'][1]['id'] = 'qa-a'
        copia['processes'][1]['serviceKey'] = ' fibra qa '
        codigos = [x['codigo'] for x in previsualizar_respaldo(copia)['alertas']]
        self.assertIn('id_duplicado', codigos)
        self.assertIn('servicio_nombre_con_variantes_requiere_validacion', codigos)

    def test_rechaza_formato_y_valor_de_monto_booleano(self):
        with self.assertRaises(ValueError):
            previsualizar_respaldo({'schema':'otro'})
        copia = copia_qa()
        copia['records'][1]['amount'] = True
        self.assertEqual(previsualizar_respaldo(copia)['finanzas_declaradas']['Factura']['excluidos'], 1)


if __name__ == '__main__':
    unittest.main()
