import unittest
from dominio.libro_implementacion import validar_anotacion


class LibroDominioTest(unittest.TestCase):
    def setUp(self):
        self.datos = {'contract_id': '12', 'entry_type': 'hito', 'subject': '  Entrega  ',
                      'details': '  Validación técnica  ', 'due_date': '2026-12-31'}

    def test_normaliza_datos_y_conserva_contrato(self):
        resultado = validar_anotacion(self.datos)
        self.assertEqual(resultado[:4], (12, 'hito', 'Entrega', 'Validación técnica'))
        self.assertEqual(resultado[5], '2026-12-31')

    def test_rechaza_tipo_fecha_y_textos_invalidos(self):
        for cambio in ({'entry_type': 'otro'}, {'due_date': '2026-02-30'},
                       {'subject': '  '}, {'details': 'x' * 4001}):
            with self.subTest(cambio=cambio), self.assertRaises(ValueError):
                validar_anotacion({**self.datos, **cambio})


if __name__ == '__main__':
    unittest.main()
