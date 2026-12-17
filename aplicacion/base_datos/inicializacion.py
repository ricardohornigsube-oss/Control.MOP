"""Inicialización y migraciones históricas de SQLite local, no de PostgreSQL."""

def inicializar_sqlite(conectar, esquema):
    """Aplica el esquema y completa columnas antiguas sin eliminar datos."""
    with conectar() as db:
        db.executescript(esquema.read_text(encoding='utf-8'))
        columnas={r['name'] for r in db.execute('PRAGMA table_info(contracts)')}
        for nombre,definicion in [('end_date',"TEXT NOT NULL DEFAULT ''"),('recurring',"INTEGER NOT NULL DEFAULT 0"),('lead_months',"INTEGER NOT NULL DEFAULT 12")]:
            if nombre not in columnas:
                db.execute(f'ALTER TABLE contracts ADD COLUMN {nombre} {definicion}')
        columnas={r['name'] for r in db.execute('PRAGMA table_info(processes)')}
        for nombre in ('rfi_year','tender_year'):
            if nombre not in columnas:
                db.execute(f'ALTER TABLE processes ADD COLUMN {nombre} INTEGER')
