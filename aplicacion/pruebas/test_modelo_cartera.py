import copy
import unittest

from dominio.modelo_cartera import ErrorModelo, resumen_presupuestario, validar_cartera


def datos():
    return {
        'servicios': [{'id': 'S-1', 'nombre': 'Fibra'}, {'id': 'S-2', 'nombre': 'Licencias'}],
        'iniciativas': [
            {'id': 'I-1', 'nombre': 'Primera compra', 'servicio_id': 'S-1'},
            {'id': 'I-2', 'nombre': 'Renovación', 'servicio_id': 'S-1', 'predecesora_id': 'I-1'},
            {'id': 'I-3', 'nombre': 'Compra distinta', 'servicio_id': 'S-2'},
        ],
        'rfis': [{'id': 'R-1', 'iniciativa_id': 'I-1'}],
        'procedimientos': [
            {'id': 'P-1', 'iniciativa_id': 'I-1', 'rfi_id': 'R-1', 'modalidad': 'licitacion_publica'},
            {'id': 'P-2', 'iniciativa_id': 'I-2', 'modalidad': 'convenio_marco'},
        ],
        'contratos': [
            {'id': 'C-1', 'procedimiento_id': 'P-1', 'moneda': 'CLP', 'monto_original': 100000,
             'inicio': '2026-01-01', 'termino': '2026-12-31'},
            {'id': 'C-2', 'procedimiento_id': 'P-2', 'moneda': 'CLP', 'monto_original': 200000,
             'inicio': '2027-01-01', 'termino': '2027-12-31'},
        ],
        'items_contrato': [
            {'id': 'T-1', 'contrato_id': 'C-1', 'nombre': 'Instalación', 'subtitulo': '29.06',
             'monto': 40000, 'moneda': 'CLP'},
            {'id': 'T-2', 'contrato_id': 'C-1', 'nombre': 'Servicio', 'subtitulo': '22',
             'monto': 60000, 'moneda': 'CLP'},
        ],
        'eventos_financieros': [
            {'id': 'F-1', 'contrato_id': 'C-1', 'item_id': 'T-1', 'tipo': 'factura',
             'fecha': '2026-02-28', 'monto': 40000, 'moneda': 'CLP'},
            {'id': 'PAGO-1', 'contrato_id': 'C-1', 'tipo': 'pago', 'origen_id': 'F-1',
             'fecha': '2026-03-01', 'monto': 20000, 'moneda': 'CLP'},
        ],
    }


class TestModeloCartera(unittest.TestCase):
    def test_ciclo_con_y_sin_rfi_varios_items_no_muta(self):
        original = datos()
        copia = copy.deepcopy(original)
        resultado = validar_cartera(original)
        self.assertEqual(resultado['contratos'], 2)
        self.assertEqual(resultado['items_contrato'], 2)
        self.assertEqual(resultado['rfis'], 1)
        self.assertEqual(original, copia)

    def test_rechaza_sucesor_otro_servicio_y_ciclo(self):
        caso = datos()
        caso['iniciativas'][1]['predecesora_id'] = 'I-3'
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)
        caso = datos()
        caso['iniciativas'][0]['predecesora_id'] = 'I-2'
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)

    def test_rechaza_rfi_ajeno(self):
        caso = datos()
        caso['procedimientos'][1]['rfi_id'] = 'R-1'
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)

    def test_rechaza_movimiento_o_item_de_otro_contrato(self):
        caso = datos()
        caso['eventos_financieros'][0]['contrato_id'] = 'C-2'
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)
        caso = datos()
        caso['eventos_financieros'][1]['contrato_id'] = 'C-2'
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)

    def test_rechaza_fecha_monto_moneda_e_id_invalidos(self):
        for modificar in (
            lambda x: x['contratos'][0].update(termino='2026-02-30'),
            lambda x: x['items_contrato'][0].update(monto=1.5),
            lambda x: x['eventos_financieros'][0].update(moneda='USD'),
            lambda x: x['servicios'].append({'id': 's-1', 'nombre': 'Duplicado'}),
        ):
            caso = datos()
            modificar(caso)
            with self.subTest(caso=caso), self.assertRaises(ErrorModelo):
                validar_cartera(caso)

    def test_rechaza_reverso_sin_origen(self):
        caso = datos()
        caso['eventos_financieros'][1]['tipo'] = 'reverso'
        caso['eventos_financieros'][1].pop('origen_id')
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)

    def test_rechaza_pagos_acumulados_superiores_a_factura(self):
        caso = datos()
        caso['eventos_financieros'][1]['monto'] = 50000
        with self.assertRaisesRegex(ErrorModelo, 'pago neto acumulado'):
            validar_cartera(caso)
        caso = datos()
        caso['eventos_financieros'].append(
            {'id':'PAGO-2', 'contrato_id':'C-1', 'tipo':'pago', 'origen_id':'F-1',
             'fecha':'2026-03-02', 'monto':21000, 'moneda':'CLP'})
        with self.assertRaisesRegex(ErrorModelo, 'pago neto acumulado'):
            validar_cartera(caso)

    def test_nota_credito_reduce_saldo_y_no_supera_factura(self):
        caso = datos()
        caso['eventos_financieros'].append(
            {'id':'NC-1', 'contrato_id':'C-1', 'tipo':'nota_credito', 'origen_id':'F-1',
             'fecha':'2026-03-02', 'monto':21000, 'moneda':'CLP'})
        with self.assertRaisesRegex(ErrorModelo, 'pago neto acumulado'):
            validar_cartera(caso)
        caso['eventos_financieros'][-1]['monto'] = 41000
        with self.assertRaisesRegex(ErrorModelo, 'notas de crédito'):
            validar_cartera(caso)

    def test_reverso_libera_saldo_y_limita_total_por_pago(self):
        caso = datos()
        caso['eventos_financieros'].extend([
            {'id':'REV-1', 'contrato_id':'C-1', 'tipo':'reverso', 'origen_id':'PAGO-1',
             'fecha':'2026-03-02', 'monto':10000, 'moneda':'CLP'},
            {'id':'PAGO-2', 'contrato_id':'C-1', 'tipo':'pago', 'origen_id':'F-1',
             'fecha':'2026-03-03', 'monto':30000, 'moneda':'CLP'},
        ])
        validar_cartera(caso)
        caso['eventos_financieros'][-2]['monto'] = 21000
        with self.assertRaisesRegex(ErrorModelo, 'reversos acumulados'):
            validar_cartera(caso)

    def test_reverso_posterior_no_oculta_exceso_anterior(self):
        caso = datos()
        caso['eventos_financieros'][1]['monto'] = 50000
        caso['eventos_financieros'].append(
            {'id':'REV-1', 'contrato_id':'C-1', 'tipo':'reverso', 'origen_id':'PAGO-1',
             'fecha':'2026-03-02', 'monto':10000, 'moneda':'CLP'})
        with self.assertRaisesRegex(ErrorModelo, 'pago neto acumulado'):
            validar_cartera(caso)
        caso['eventos_financieros'][-1]['fecha'] = '2026-03-01'
        validar_cartera(caso)  # Mismo día: se evalúa el saldo neto de la fecha.

    def test_rechaza_movimiento_anterior_a_origen(self):
        caso = datos()
        caso['eventos_financieros'][1]['fecha'] = '2026-02-27'
        with self.assertRaisesRegex(ErrorModelo, 'anterior a su documento'):
            validar_cartera(caso)

    def test_presupuesto_ajuste_asignacion_y_alerta(self):
        caso = datos()
        caso['presupuestos'] = [{'id':'B-1', 'ano':2026, 'subtitulo':'29.06',
                                 'fuente':'Fiscal', 'moneda':'CLP', 'inicial':30000}]
        caso['ajustes_presupuesto'] = [{'id':'A-1', 'presupuesto_id':'B-1', 'monto':5000,
                                       'fecha':'2026-01-01', 'referencia':'Acto ficticio'}]
        caso['asignaciones_presupuesto'] = [{'id':'AS-1', 'presupuesto_id':'B-1',
                                              'item_id':'T-1', 'monto':40000}]
        original = copy.deepcopy(caso)
        self.assertEqual(resumen_presupuestario(caso), [
            {'presupuesto_id':'B-1', 'vigente':35000, 'asignado':40000,
             'diferencia':-5000, 'alerta_sobreasignacion':True}])
        self.assertEqual(caso, original)
        caso['asignaciones_presupuesto'][0]['item_id'] = 'T-2'
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)

    def test_documento_version_y_revisores_separados(self):
        caso = datos()
        caso['documentos'] = [{'id':'D-1', 'nombre':'Bases', 'entidad_tipo':'procedimiento', 'entidad_id':'P-1'}]
        caso['versiones_documento'] = [
            {'id':'V-1', 'documento_id':'D-1', 'numero':1, 'fecha':'2026-02-01', 'referencia':'Archivo ficticio 1'},
            {'id':'V-2', 'documento_id':'D-1', 'numero':2, 'fecha':'2026-02-02', 'referencia':'Archivo ficticio 2'},
        ]
        caso['personas'] = [{'id':'U-1', 'nombre':'Persona ficticia', 'area':'Técnica'}]
        caso['revisiones_documento'] = [
            {'id':'RV-1', 'version_id':'V-1', 'persona_id':'U-1', 'area':'Técnica',
             'decision':'conforme', 'comentario':'Revisión ficticia', 'fecha':'2026-02-01'}]
        self.assertEqual(validar_cartera(caso)['revisiones_documento'], 1)
        caso['versiones_documento'][1]['numero'] = 1
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)

    def test_rechaza_revision_persona_o_version_inexistente(self):
        caso = datos()
        caso['revisiones_documento'] = [{'id':'RV-X', 'version_id':'inexistente',
                                          'persona_id':'inexistente', 'area':'Jurídica',
                                          'decision':'conforme', 'comentario':'Prueba',
                                          'fecha':'2026-01-01'}]
        with self.assertRaises(ErrorModelo):
            validar_cartera(caso)


if __name__ == '__main__':
    unittest.main()
