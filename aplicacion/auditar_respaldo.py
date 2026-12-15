"""Analiza un JSON exportado sin modificarlo ni escribir en la base de datos."""
import json
import sys
from pathlib import Path
from dominio.auditoria_traspaso import auditar

def main():
    if len(sys.argv)!=2:
        raise SystemExit('Uso: python3 auditar_respaldo.py RUTA_AL_ARCHIVO.json')
    try:
        data=json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
        report=auditar(data)
    except (OSError,ValueError,json.JSONDecodeError) as exc:
        raise SystemExit('No se pudo auditar el archivo: '+str(exc))
    print(json.dumps(report,ensure_ascii=False,indent=2))
    return 1 if report['errores'] else 0

if __name__=='__main__':
    sys.exit(main())
