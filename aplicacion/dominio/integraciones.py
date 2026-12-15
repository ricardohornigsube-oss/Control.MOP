"""Catálogo local de capacidades previstas; no abre acceso a agentes."""

def capacidades():
    return {
        'version': '1.0',
        'estado': 'no_habilitado',
        'acceso_externo': False,
        'descripcion': 'Catálogo de planificación; no procesa solicitudes de agentes.',
        'capacidades': [
            {'id': 'cartera.consultar', 'nivel': 'lectura', 'estado': 'pendiente'},
            {'id': 'expediente.consultar', 'nivel': 'lectura', 'estado': 'pendiente'},
            {'id': 'revisiones.consultar', 'nivel': 'lectura', 'estado': 'pendiente'},
            {'id': 'finanzas.consultar', 'nivel': 'lectura', 'estado': 'pendiente'},
            {'id': 'actividades.proponer', 'nivel': 'propuesta', 'estado': 'pendiente'},
        ],
        'condiciones': ['identidad de servicio', 'autorización por alcance y expediente',
                        'aprobación humana para acciones', 'auditoría', 'límites de uso',
                        'cifrado de transporte', 'protección de datos'],
    }
