# Estado de arquitectura y equivalencia

La aplicación es de desarrollo local; no está autorizada para datos reales ni producción institucional. GitHub Pages es una vista pública parcial, sin conexión y sin datos.

| Componente | Estado | Validación y pendientes |
|---|---|---|
| React: cartera y expediente | Parcial: consulta y datos básicos | Compila; falta validación visual y equivalencia completa |
| React: consultas y revisiones | Parcial: conectado a API local | Pruebas existentes de API; falta validación visual del componente |
| React: ofertas | Registro y recomendaciones locales conectados a API | Compila; pruebas existentes de API; no constituye adjudicación oficial ni tiene validación visual |
| React: finanzas y contratos | Consulta, algunas acciones y libro interno por contrato | Compila; faltan funciones completas y pruebas de interfaz |
| Backend | Python con reglas de cartera, credenciales locales, finanzas, continuidad, revisiones y libro separadas | Pruebas de dominio e integración; la mayoría de rutas aún reside en `server.py` |
| Base de datos | SQLite local | La aplicación no utiliza PostgreSQL; no hay migración validada |
| Respaldo | Copia local descargable por administración | Prueba de restauración aislada existente; falta operación institucional |
| Repositorio público | Código sin base ni documentos locales | Excluir siempre datos reales, respaldos, secretos y adjuntos |
| GitHub Pages | Vista parcial de solo lectura | No conectada al backend; publicación automática pendiente de permisos |

Las pruebas automáticas no sustituyen pruebas de navegador, seguridad, concurrencia ni aceptación del MOP. No usar datos reales hasta resolver identidad, acceso, seguridad, respaldo, alojamiento y aprobación institucional.
