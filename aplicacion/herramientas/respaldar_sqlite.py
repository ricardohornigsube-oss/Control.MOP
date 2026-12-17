"""Copia local de SQLite mediante API de respaldo; no sustituye respaldo institucional."""
import argparse
import os
import sqlite3
from contextlib import closing
from pathlib import Path


def respaldar(origen, destino):
    fuente=Path(origen).resolve(strict=True)
    if not fuente.is_file():
        raise ValueError('El origen debe ser un archivo existente')
    objetivo=Path(destino).absolute()
    if objetivo.exists() or objetivo.is_symlink():
        raise FileExistsError('El destino ya existe; no se sobrescribirá')
    if not objetivo.parent.is_dir():
        raise ValueError('La carpeta de destino no existe')
    # O_EXCL evita reemplazar un archivo creado por otro proceso entre comprobación y apertura.
    descriptor=os.open(objetivo, os.O_CREAT|os.O_EXCL|os.O_WRONLY, 0o600)
    os.close(descriptor)
    try:
        with closing(sqlite3.connect(fuente.as_uri()+'?mode=ro',uri=True)) as lectura:
            with closing(sqlite3.connect(objetivo)) as copia:
                lectura.backup(copia)
                if copia.execute('PRAGMA integrity_check').fetchone()[0]!='ok':
                    raise ValueError('La copia no superó la verificación de integridad')
                if copia.execute('PRAGMA foreign_key_check').fetchone() is not None:
                    raise ValueError('La copia contiene referencias inconsistentes')
    except (sqlite3.Error,ValueError,OSError):
        # Se conserva la copia incompleta para inspección; nunca se borra el origen.
        raise
    return objetivo


def main():
    parser=argparse.ArgumentParser(description='Crear una copia SQLite local sin sobrescribir archivos.')
    parser.add_argument('origen');parser.add_argument('destino');args=parser.parse_args()
    try:
        ruta=respaldar(args.origen,args.destino)
        print('Copia creada y revisada:',ruta)
        return 0
    except (ValueError,OSError,sqlite3.Error) as error:
        parser.exit(1,'No se completó el respaldo: '+str(error)+'\n')


if __name__=='__main__':
    raise SystemExit(main())
