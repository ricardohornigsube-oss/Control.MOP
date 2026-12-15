# Vista de referencia y arquitectura

La vista de referencia publicada conserva la interfaz y la lógica del HTML local, sin sus diez procesos ficticios precargados. Es un prototipo público sin servidor: sus registros se guardan en IndexedDB del navegador del visitante, no se sincronizan con el computador, React, SQLite ni otros usuarios, y pueden perderse si se eliminan los datos del navegador. No ingresar información real o sensible. No acredita aprobaciones, publicaciones ni pagos oficiales.

La aplicación React modular y la API Python/SQLite permanecen en el repositorio como desarrollo separado. No existe equivalencia funcional validada entre ellas y la vista de referencia. PostgreSQL, identidad institucional, backend desplegado, migración, seguridad, continuidad operativa y pruebas de aceptación siguen pendientes. GitHub Pages solo sirve archivos estáticos: para compartir datos se necesita un backend privado y una base de datos desplegados por separado.

La vista pública se publica manualmente en `gh-pages`; los cambios en `main` no la actualizan automáticamente. El flujo automático local no está incorporado al repositorio hasta resolver sus permisos.
