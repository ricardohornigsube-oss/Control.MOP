# Control MOP / SDIT

Proyecto de desarrollo local para control de cartera. **No está homologado para producción ni para datos reales.**

- `aplicacion/`: servidor y base SQL local de desarrollo.
- `frontend_modular/`: frontend React modular parcial.
- GitHub Pages muestra la interfaz de referencia del HTML, sin ejemplos precargados. Es pública y funciona solo en el navegador de cada visitante; no se conecta al backend ni comparte datos. No ingresar información real.
- La vista React sigue siendo parcial y está separada de la referencia. Consulte `docs/ALCANCE_VISTA_REFERENCIA.md` para las diferencias y limitaciones.

Nunca subir bases SQLite, respaldos, credenciales, documentos, datos de usuarios ni información institucional. La base local se conserva solo en el equipo.

Para iniciar localmente la aplicación Python, definir `MOP_DEV_PASSWORD` con una contraseña de prueba de al menos 12 caracteres y ejecutar `python3 aplicacion/server.py`; luego ingresar en `http://127.0.0.1:8765/`. Los datos permanecen en el equipo. La arquitectura, autorizaciones, PostgreSQL y la interfaz React siguen incompletos.
