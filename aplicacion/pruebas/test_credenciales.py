import unittest
from dominio.credenciales import password_hash, verify


class CredencialesTest(unittest.TestCase):
    def test_compatibilidad_y_clave_incorrecta(self):
        resultado = password_hash('clave ficticia', '00' * 16)
        self.assertTrue(verify('clave ficticia', resultado))
        self.assertFalse(verify('otra clave', resultado))
        self.assertEqual(resultado, password_hash('clave ficticia', '00' * 16))

    def test_entradas_incorrectas_no_autentican(self):
        for dato in (None, '', 'sin-separador', 'sal-no-hex$abc'):
            with self.subTest(dato=dato):
                self.assertFalse(verify('clave ficticia', dato))

    def test_salt_aleatorio(self):
        self.assertNotEqual(password_hash('clave ficticia'), password_hash('clave ficticia'))
