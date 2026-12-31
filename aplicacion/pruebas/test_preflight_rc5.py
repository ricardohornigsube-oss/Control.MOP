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

    def test_alerta_pago_y_credito_acumulados_sobre_factura(self):
        copia = copia_qa()
        for r in copia['records'][1:]:
            r['currency'] = 'CLP'
        copia['records'].append({'id':'PG2','processId':'QA-A','type':'Pago','date':'2026-03-02',
                                 'amount':700,'currency':'CLP','installmentId':'Q1','sourceId':'F1'})
        resultado = previsualizar_respaldo(copia)
        self.assertEqual(resultado['control_acumulado']['facturas_revisadas'], 1)
        self.assertIn('pago_neto_excede_factura', [x['codigo'] for x in resultado['alertas']])
        copia['records'].pop()
        copia['records'].append({'id':'NC','processId':'QA-A','type':'Nota de crédito','date':'2026-03-02',
                                 'amount':1100,'currency':'CLP','installmentId':'Q1','sourceId':'F1'})
        self.assertIn('creditos_exceden_factura', [x['codigo'] for x in previsualizar_respaldo(copia)['alertas']])

    def test_reverso_excesivo_y_reverso_valido(self):
        copia = copia_qa()
        for r in copia['records'][1:]:
            r['currency'] = 'CLP'
        copia['records'].append({'id':'REV','processId':'QA-A','type':'Reverso','date':'2026-03-02',
                                 'amount':401,'currency':'CLP','installmentId':'Q1','sourceId':'PG1'})
        self.assertIn('reversos_exceden_pago', [x['codigo'] for x in previsualizar_respaldo(copia)['alertas']])
        copia['records'][-1]['amount'] = 200
        resultado = previsualizar_respaldo(copia)
        self.assertEqual(resultado['control_acumulado']['estado'], 'evaluado')
        self.assertNotIn('reversos_exceden_pago', [x['codigo'] for x in resultado['alertas']])

    def test_no_concluye_con_moneda_o_cadena_incompleta(self):
        copia = copia_qa()
        resultado = previsualizar_respaldo(copia)
        self.assertEqual(resultado['control_acumulado']['estado'], 'parcial')
        self.assertEqual(resultado['control_acumulado']['facturas_incompletas'], 1)
        self.assertIn('factura_incompleta_para_acumulados', [x['codigo'] for x in resultado['alertas']])
        copia['records'][2]['sourceId'] = 'inexistente'
        self.assertEqual(previsualizar_respaldo(copia)['control_acumulado']['cadenas_no_asociadas'], 1)

    def test_ids_duplicados_impiden_control_acumulado(self):
        copia = copia_qa()
        copia['records'][2]['id'] = 'f1'
        self.assertEqual(previsualizar_respaldo(copia)['control_acumulado']['estado'], 'no_evaluado_ids_invalidos')

    def test_detecta_documentos_invalidos_sin_exponer_contenido(self):
        copia = copia_qa()
        copia['processes'][0]['initiativeAttachment'] = '{"name":"iniciativa.pdf","content":"data:application/pdf;base64,YQ=="}'
        copia['records'][1]['fileContent'] = 'data:application/pdf;base64,YQ=='
        copia['records'][2]['recordAttachment'] = '{"name":"registro.pdf","content":"data:application/pdf;base64,%%%"}'
        resultado = previsualizar_respaldo(copia)
        alertas = [x for x in resultado['alertas'] if x['codigo'] == 'documento_con_contenido_invalido']
        self.assertEqual(len(alertas), 1)
        self.assertEqual(alertas[0]['id'], 'PG1')
        self.assertNotIn('registro.pdf', str(resultado))
        self.assertNotIn('base64', str(resultado))

    def test_rechaza_documentos_envueltos_sin_nombre(self):
        copia = copia_qa()
        copia['processes'][0]['initiativeAttachment'] = '{"content":"data:application/pdf;base64,YQ=="}'
        self.assertIn('documento_con_contenido_invalido', [x['codigo'] for x in previsualizar_respaldo(copia)['alertas']])

    def test_informa_presupuesto_global_y_ajustes_sin_modificar_respaldo(self):
        copia = copia_qa()
        copia['pacGlobal'] = [{'id':'P1','ano':2026,'subtitulo':'22','inicial':1000,'referencia':'interno',
                              'ajustes':[{'monto':-100,'fecha':'2026-02-01','referencia':'ajuste','responsable':'QA'}]}]
        original = copy.deepcopy(copia)
        resultado = previsualizar_respaldo(copia)
        self.assertEqual(copia, original)
        self.assertEqual(resultado['presupuesto_global'], {'incluido':True,'asignaciones':1,'ajustes':1})
        self.assertNotIn('presupuesto_global_invalido', [x['codigo'] for x in resultado['alertas']])

    def test_advierte_presupuesto_ausente_duplicado_y_ajuste_invalido(self):
        copia = copia_qa()
        self.assertIn('presupuesto_global_no_incluido', [x['codigo'] for x in previsualizar_respaldo(copia)['alertas']])
        base = {'id':'P1','ano':2026,'subtitulo':'22','inicial':100,'referencia':'x','ajustes':[]}
        copia['pacGlobal'] = [base, {**base,'id':'P2','ajustes':[{'monto':True,'fecha':'2026-01-01','referencia':'x','responsable':'x'}]}]
        codigos = [x['codigo'] for x in previsualizar_respaldo(copia)['alertas']]
        self.assertIn('presupuesto_global_duplicado', codigos)
        self.assertIn('ajuste_presupuesto_global_invalido', codigos)


if __name__ == '__main__':
    unittest.main()
