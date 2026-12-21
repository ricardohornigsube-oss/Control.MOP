import copy
import unittest

from dominio.modelo_cartera import ErrorModelo, validar_cartera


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


if __name__ == '__main__':
    unittest.main()
