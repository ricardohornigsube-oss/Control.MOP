"""Permisos mínimos del servidor local; no son la política institucional del MOP."""

PERMISOS = {
    'admin': frozenset({'lectura', 'escritura', 'administracion'}),
    'editor': frozenset({'lectura', 'escritura'}),
    'lector': frozenset({'lectura'}),
}


def permite(rol, accion):
    """Niega por defecto roles y acciones no reconocidos."""
    return accion in PERMISOS.get(rol, frozenset())
