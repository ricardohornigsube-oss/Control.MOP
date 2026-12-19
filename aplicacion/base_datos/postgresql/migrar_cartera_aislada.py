"""Migración experimental de cartera en entornos aislados de prueba.

Solo copia servicios y procesos; no migra contratos, documentos ni otros módulos.
No conectar a información real. El destino debe tener ambas tablas vacías.
"""
import psycopg


COLUMNAS_PROCESO = (
    'id', 'service_id', 'name', 'stage', 'responsible', 'rfi_id', 'tender_id',
    'rfi_year', 'tender_year', 'predecessor_id', 'updated_at', 'version',
)


def migrar_cartera_aislada(origen, dsn):
    """Lee la cartera de SQLite y la inserta atómicamente en PostgreSQL vacío.

    La conexión SQLite pertenece al llamador y no se modifica ni se cierra.
    Devuelve únicamente totales; nunca imprime registros ni credenciales.
    """
    if not isinstance(dsn, str) or not dsn.strip():
        raise ValueError('Se requiere una base PostgreSQL de prueba explícita')
    # Copia en memoria: el origen debe ser una copia estable y autorizada.
    servicios = origen.execute('SELECT id, name FROM services ORDER BY id').fetchall()
    procesos = origen.execute(
        'SELECT ' + ', '.join(COLUMNAS_PROCESO) + ' FROM processes ORDER BY id'
    ).fetchall()
    with psycopg.connect(dsn) as destino:
        with destino.cursor() as cursor:
            cursor.execute('LOCK TABLE services, processes IN ACCESS EXCLUSIVE MODE')
            cursor.execute('SELECT (SELECT COUNT(*) FROM services), (SELECT COUNT(*) FROM processes)')
            if cursor.fetchone() != (0, 0):
                raise ValueError('El destino de prueba debe estar vacío; no se sobrescribió')
            cursor.executemany('INSERT INTO services (id, name) VALUES (%s, %s)', servicios)
            # Los predecesores pueden estar ordenados después de sus sucesores.
            for fila in procesos:
                valores = list(fila)
                valores[9] = None
                cursor.execute(
                    'INSERT INTO processes (' + ', '.join(COLUMNAS_PROCESO) +
                    ') VALUES (' + ', '.join(['%s'] * len(COLUMNAS_PROCESO)) + ')',
                    valores,
                )
            for fila in procesos:
                if fila[9] is not None:
                    cursor.execute('UPDATE processes SET predecessor_id=%s WHERE id=%s', (fila[9], fila[0]))
            cursor.execute('SELECT id, name FROM services ORDER BY id')
            if cursor.fetchall() != [tuple(fila) for fila in servicios]:
                raise ValueError('La verificación de servicios no coincide')
            cursor.execute('SELECT ' + ', '.join(COLUMNAS_PROCESO) + ' FROM processes ORDER BY id')
            if cursor.fetchall() != [tuple(fila) for fila in procesos]:
                raise ValueError('La verificación de procesos no coincide')
            if servicios:
                cursor.execute("SELECT setval(pg_get_serial_sequence('services','id'), %s, true)", (max(fila[0] for fila in servicios),))
    return {'servicios': len(servicios), 'procesos': len(procesos)}
