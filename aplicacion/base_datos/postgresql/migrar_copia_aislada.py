"""Migración EXPERIMENTAL de una copia SQLite a PostgreSQL aislado.

No conecta el servidor ni está aprobada para datos reales. Carga la copia completa
en memoria y NO migra sesiones. El destino debe estar vacío.
"""
import hashlib
import sqlite3
from pathlib import Path

import psycopg
from psycopg import sql

TABLAS = (
    'users', 'services', 'processes', 'audit_events', 'process_records',
    'market_questions', 'tender_offers', 'tender_recommendations',
    'review_versions', 'review_observations', 'review_attachments',
    'contracts', 'contract_changes', 'installments', 'financial_movements',
    'contract_journal',
)
REFERENCIAS_DIFERIDAS = {'processes': 'predecessor_id', 'financial_movements': 'source_id'}


def migrar_copia_aislada(ruta_origen, dsn):
    """Importa tablas conocidas atómicamente, verifica contenido y no sobrescribe."""
    if not isinstance(dsn, str) or not dsn.strip():
        raise ValueError('Se requiere un destino PostgreSQL de prueba explícito')
    ruta = Path(ruta_origen).resolve(strict=True)
    if not ruta.is_file():
        raise ValueError('El origen debe ser una copia SQLite existente')
    origen = sqlite3.connect(ruta.as_uri() + '?mode=ro', uri=True)
    try:
        origen.execute('PRAGMA query_only=ON')
        origen.execute('BEGIN')
        existentes = {r[0] for r in origen.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
        )}
        if existentes != set(TABLAS) | {'sessions'}:
            raise ValueError('El esquema de origen no coincide con el esperado')
        if origen.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
            raise ValueError('La copia SQLite no supera la verificación de integridad')
        if origen.execute('PRAGMA foreign_key_check').fetchone():
            raise ValueError('La copia SQLite contiene relaciones inválidas')
        for contenido, huella in origen.execute('SELECT content,sha256 FROM review_attachments'):
            if not isinstance(contenido, bytes) or not isinstance(huella, str) or hashlib.sha256(contenido).hexdigest() != huella.lower():
                raise ValueError('La huella de un documento no coincide con su contenido')
        referencia_invalida = origen.execute("""
            SELECT 1 FROM financial_movements m
            LEFT JOIN financial_movements origen ON origen.id=m.source_id
            WHERE (m.type='factura' AND m.source_id IS NOT NULL)
               OR (m.type<>'factura' AND
                   (origen.id IS NULL OR origen.installment_id<>m.installment_id
                    OR origen.type<>CASE WHEN m.type='reverso' THEN 'pago' ELSE 'factura' END))
            LIMIT 1
        """).fetchone()
        if referencia_invalida:
            raise ValueError('Existe un movimiento con documento de origen inválido')
        exceso_factura = origen.execute("""
            SELECT 1 FROM financial_movements f WHERE f.type='factura' AND
              COALESCE((SELECT SUM(c.amount) FROM financial_movements c WHERE c.source_id=f.id AND c.type='nota_credito'),0)
              + COALESCE((SELECT SUM(p.amount) FROM financial_movements p WHERE p.source_id=f.id AND p.type='pago'),0)
              - COALESCE((SELECT SUM(r.amount) FROM financial_movements r JOIN financial_movements p ON p.id=r.source_id
                          WHERE p.source_id=f.id AND p.type='pago' AND r.type='reverso'),0) > f.amount LIMIT 1
        """).fetchone()
        exceso_reverso = origen.execute("""
            SELECT 1 FROM financial_movements p WHERE p.type='pago' AND
              COALESCE((SELECT SUM(r.amount) FROM financial_movements r WHERE r.source_id=p.id AND r.type='reverso'),0) > p.amount LIMIT 1
        """).fetchone()
        if exceso_factura or exceso_reverso:
            raise ValueError('Los movimientos superan el saldo del documento de origen')
        datos = {}
        for tabla in TABLAS:
            columnas = [r[1] for r in origen.execute('PRAGMA table_info("' + tabla + '")')]
            if not columnas or 'id' not in columnas:
                raise ValueError('No se encontró la estructura esperada')
            filas = [tuple(r) for r in origen.execute('SELECT * FROM "' + tabla + '"')]
            if tabla != 'processes':
                i = columnas.index('id')
                if any(not isinstance(f[i], int) or f[i] < 1 for f in filas):
                    raise ValueError('Identificador numérico incompatible')
            datos[tabla] = (columnas, filas)
    finally:
        origen.close()

    with psycopg.connect(dsn) as destino:
        with destino.cursor() as cursor:
            todas = TABLAS + ('sessions',)
            cursor.execute(sql.SQL('LOCK TABLE {} IN ACCESS EXCLUSIVE MODE').format(
                sql.SQL(', ').join(map(sql.Identifier, todas))))
            for tabla in todas:
                cursor.execute(sql.SQL('SELECT COUNT(*) FROM {}').format(sql.Identifier(tabla)))
                if cursor.fetchone()[0]:
                    raise ValueError('El destino de prueba no está vacío')
            for tabla in TABLAS:
                columnas, filas = datos[tabla]
                cursor.execute("""SELECT column_name FROM information_schema.columns
                                  WHERE table_schema=current_schema() AND table_name=%s""", (tabla,))
                if set(columnas) != {r[0] for r in cursor.fetchall()}:
                    raise ValueError('Los esquemas de origen y destino no coinciden')
                insertar = sql.SQL('INSERT INTO {} ({}) VALUES ({})').format(
                    sql.Identifier(tabla), sql.SQL(', ').join(map(sql.Identifier, columnas)),
                    sql.SQL(', ').join(sql.Placeholder() for _ in columnas))
                diferida = REFERENCIAS_DIFERIDAS.get(tabla)
                for fila in filas:
                    valores = list(fila)
                    if diferida:
                        valores[columnas.index(diferida)] = None
                    cursor.execute(insertar, valores)
                if diferida:
                    id_indice, ref_indice = columnas.index('id'), columnas.index(diferida)
                    actualizar = sql.SQL('UPDATE {} SET {}=%s WHERE id=%s').format(
                        sql.Identifier(tabla), sql.Identifier(diferida))
                    for fila in filas:
                        if fila[ref_indice] is not None:
                            cursor.execute(actualizar, (fila[ref_indice], fila[id_indice]))
            for tabla in TABLAS:
                columnas, filas = datos[tabla]
                cursor.execute(sql.SQL('SELECT {} FROM {}').format(
                    sql.SQL(', ').join(map(sql.Identifier, columnas)), sql.Identifier(tabla)))
                indice = columnas.index('id')
                esperado = {fila[indice]: fila for fila in filas}
                recibido = {fila[indice]: fila for fila in cursor.fetchall()}
                if recibido != esperado:
                    raise ValueError('La comparación de registros no coincide')
            for tabla in TABLAS:
                columnas, filas = datos[tabla]
                if tabla != 'processes' and filas:
                    maximo = max(f[columnas.index('id')] for f in filas)
                    cursor.execute('SELECT setval(pg_get_serial_sequence(%s,%s),%s,true)',
                                   (tabla, 'id', maximo))
    return {tabla: len(datos[tabla][1]) for tabla in TABLAS}
