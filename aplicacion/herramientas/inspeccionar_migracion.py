"""Auditoría de una copia SQLite, en modo lectura; no migra datos.

Usar solo con copias autorizadas y no subir los resultados a repositorios públicos.
"""
import argparse
import json
import sqlite3
from contextlib import closing
from pathlib import Path

TABLAS = ('users', 'sessions', 'services', 'processes', 'audit_events', 'process_records',
          'market_questions', 'tender_offers', 'tender_recommendations', 'review_versions',
          'review_observations', 'review_attachments', 'contracts', 'contract_changes',
          'installments', 'financial_movements', 'contract_journal')


def inspeccionar(ruta):
    archivo=Path(ruta).resolve(strict=True)
    if not archivo.is_file():
        raise ValueError('La ruta debe ser un archivo SQLite existente')
    with closing(sqlite3.connect(archivo.as_uri()+'?mode=ro', uri=True)) as db:
        db.execute('PRAGMA query_only=ON')
        disponibles={x[0] for x in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        faltantes=sorted(set(TABLAS)-disponibles)
        conteos={nombre:db.execute('SELECT COUNT(*) FROM "'+nombre+'"').fetchone()[0]
                 for nombre in TABLAS if nombre in disponibles}
        errores_integridad=db.execute('PRAGMA integrity_check').fetchall()
        errores_referencia=db.execute('PRAGMA foreign_key_check').fetchall()
        resumen={}
        if 'contracts' in disponibles:
            resumen['monto_inicial']=db.execute('SELECT COALESCE(SUM(initial_amount),0) FROM contracts').fetchone()[0]
        if 'installments' in disponibles:
            resumen['cuotas_planificadas']=db.execute('SELECT COALESCE(SUM(planned_amount),0) FROM installments').fetchone()[0]
        if 'financial_movements' in disponibles:
            resumen['movimientos']={tipo:total for tipo,total in db.execute('SELECT type,COALESCE(SUM(amount),0) FROM financial_movements GROUP BY type ORDER BY type')}
        return {'tablas':conteos,'tablas_faltantes':faltantes,'resumen_financiero':resumen,
                'integridad_ok':errores_integridad==[('ok',)],'errores_referenciales':len(errores_referencia)}


def comparar(primero,segundo):
    """Comparación de control; no certifica equivalencia de cada fila ni autoriza migración."""
    return {'conteos_iguales':primero['tablas']==segundo['tablas'],
            'totales_iguales':primero['resumen_financiero']==segundo['resumen_financiero'],
            'estructuras_completas':not primero['tablas_faltantes'] and not segundo['tablas_faltantes'],
            'integridad_ok':primero['integridad_ok'] and segundo['integridad_ok'],
            'sin_errores_referenciales':primero['errores_referenciales']==0 and segundo['errores_referenciales']==0}


def main():
    parser=argparse.ArgumentParser(description='Comparación preliminar en lectura de copias SQLite.')
    parser.add_argument('origen');parser.add_argument('copia',nargs='?')
    args=parser.parse_args()
    try:
        origen=inspeccionar(args.origen)
        if args.copia:
            copia=inspeccionar(args.copia); resultado={'origen':origen,'copia':copia,'comparacion':comparar(origen,copia)}
            salida=0 if all(resultado['comparacion'].values()) else 1
        else:
            resultado={'origen':origen};salida=0 if origen['integridad_ok'] and not origen['tablas_faltantes'] and not origen['errores_referenciales'] else 1
        print(json.dumps(resultado,ensure_ascii=False,indent=2));return salida
    except (OSError,sqlite3.Error,ValueError) as exc:
        parser.exit(2,'No fue posible inspeccionar la copia: '+str(exc)+'\n')


if __name__=='__main__':
    raise SystemExit(main())
