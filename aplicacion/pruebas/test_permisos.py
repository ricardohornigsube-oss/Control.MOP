import unittest
from dominio.permisos import permite


class PermisosTest(unittest.TestCase):
    def test_lectura_escritura_y_administracion(self):
        self.assertTrue(permite('admin','administracion'))
        self.assertTrue(permite('editor','escritura'))
        self.assertTrue(permite('lector','lectura'))
        self.assertFalse(permite('lector','escritura'))
        self.assertFalse(permite('editor','administracion'))

    def test_desconocidos_son_denegados(self):
        self.assertFalse(permite('desconocido','lectura'))
        self.assertFalse(permite('admin','aprobacion_institucional'))
