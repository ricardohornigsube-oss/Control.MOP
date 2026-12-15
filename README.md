# Control MOP / SDIT

Proyecto de desarrollo local para control de cartera. **No está homologado para producción ni para datos reales.**

- `aplicacion/`: servidor y base SQL local de desarrollo.
- `frontend_modular/`: frontend React modular parcial.
- La vista de GitHub Pages, si se habilita, es pública, de solo lectura, sin conexión al backend y sin datos. No demuestra las funciones completas.

Nunca subir bases SQLite, respaldos, credenciales, documentos, datos de usuarios ni información institucional. La base local se conserva solo en el equipo.

Para iniciar localmente la aplicación Python, definir `MOP_DEV_PASSWORD` con una contraseña de prueba de al menos 12 caracteres y ejecutar `python3 aplicacion/server.py`; luego ingresar en `http://127.0.0.1:8765/`. Los datos permanecen en el equipo. La arquitectura, autorizaciones, PostgreSQL y la interfaz React siguen incompletos.
