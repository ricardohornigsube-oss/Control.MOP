"""Derivación y comprobación de credenciales del entorno local de desarrollo.

No sustituye identidad institucional, MFA ni una política de contraseñas.
"""
import hashlib
import hmac
import secrets

ITERACIONES = 310000


def password_hash(password, salt=None):
    salt = salt or secrets.token_hex(16)
    derived = hashlib.pbkdf2_hmac('sha256', password.encode(), bytes.fromhex(salt), ITERACIONES).hex()
    return salt + '$' + derived


def verify(password, encoded):
    try:
        salt, _ = encoded.split('$', 1)
        return hmac.compare_digest(password_hash(password, salt), encoded)
    except (ValueError, TypeError, AttributeError):
        return False
