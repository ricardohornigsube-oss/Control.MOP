"""Límite básico en memoria para desarrollo local, no apto para múltiples instancias."""
from collections import deque
from threading import Lock
from time import monotonic


class LimiteAcceso:
    def __init__(self, maximo=30, ventana=60, reloj=monotonic):
        self.maximo=maximo
        self.ventana=ventana
        self.reloj=reloj
        self.intentos={}
        self.lock=Lock()

    def permitir(self, origen):
        ahora=self.reloj()
        with self.lock:
            # Limpia orígenes sin actividad para no crecer indefinidamente.
            for clave in list(self.intentos):
                lista=self.intentos[clave]
                while lista and ahora-lista[0]>=self.ventana:
                    lista.popleft()
                if not lista:
                    del self.intentos[clave]
            lista=self.intentos.setdefault(origen,deque())
            if len(lista)>=self.maximo:
                return False
            lista.append(ahora)
            return True

