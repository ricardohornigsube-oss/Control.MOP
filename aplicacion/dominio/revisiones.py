"""Comprobaciones locales de revisión; no constituyen aprobaciones oficiales."""

def pending_local_reviews(db, process_id, category):
    version=db.execute('SELECT id FROM review_versions WHERE process_id=? AND category=? ORDER BY version DESC LIMIT 1',(process_id,category)).fetchone()
    required=('Tecnica',) if category=='rfi' else ('Tecnica','Abastecimiento','Juridica')
    if not version:
        return ['Crear una versión de '+category.upper()]+['Conformidad declarada: '+area for area in required]
    missing=[]
    for area in required:
        last=db.execute('SELECT decision FROM review_observations WHERE version_id=? AND lower(area)=lower(?) ORDER BY id DESC LIMIT 1',(version['id'],area)).fetchone()
        if not last or last['decision']!='conforme': missing.append('Conformidad declarada: '+area)
    return missing
