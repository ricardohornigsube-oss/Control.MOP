# Estado de arquitectura y equivalencia

La aplicación es de desarrollo local; no está autorizada para datos reales ni producción institucional. La página principal de GitHub Pages es pública y guarda datos en el navegador de cada usuario; no está conectada al backend ni comparte información. La vista React pública es parcial: consulta cartera y bitácora local, y permite agregar tres tipos de nota de implementación al proceso existente. No sincroniza datos ni sustituye las demás acciones de la aplicación anterior.

| Componente | Estado | Validación y pendientes |
|---|---|---|
| React: cartera y expediente | Parcial: consulta y datos básicos | Compila; falta validación visual y equivalencia completa |
| React: consultas y revisiones | Parcial: conectado a API local | Pruebas existentes de API; falta validación visual del componente |
| React: ofertas | Registro y recomendaciones locales conectados a API | Compila; pruebas existentes de API; no constituye adjudicación oficial ni tiene validación visual |
| React: finanzas y contratos | Consulta, algunas acciones y libro interno por contrato | Compila; faltan funciones completas y pruebas de interfaz |
| Backend | Python con reglas de cartera, credenciales locales, finanzas, continuidad, revisiones y libro separadas; rutas de versiones, revisiones, adjuntos, movimientos, consultas de mercado, ofertas y recomendaciones en `aplicacion/rutas/` | Pruebas de dominio e integración, incluidas denegaciones para lectores; la mayoría de las otras rutas aún reside en `server.py`. Las consultas siguen usando SQLite y no hay permisos por expediente |
| Base de datos | El servidor usa SQLite local. Existe un esquema PostgreSQL experimental y un repositorio separado que crea y consulta servicios y procesos en pruebas aisladas | PostgreSQL no está conectado al servidor ni comparte datos. Falta migración validada y soporte de todos los módulos; el arranque rechaza motores distintos de SQLite |
| Respaldo | Copia local descargable por administración | Prueba de restauración aislada existente; falta operación institucional |
| Repositorio público | Código sin base ni documentos locales | Excluir siempre datos reales, respaldos, secretos y adjuntos |
| GitHub Pages | HTML principal con almacenamiento local; vista React parcial con consulta y registro limitado de notas | Ninguna conectada al backend; publicación automática pendiente de permisos |

El servidor local incluye un límite básico de 30 intentos de acceso por origen en 60 segundos, mantenido en memoria. No se comparte entre instancias, no sobrevive reinicios y no sustituye controles, identidad, MFA ni monitoreo de un entorno productivo.

Las pruebas automáticas no sustituyen pruebas de navegador, seguridad, concurrencia ni aceptación del MOP. No usar datos reales hasta resolver identidad, acceso, seguridad, respaldo, alojamiento y aprobación institucional.

Los permisos existentes de desarrollo (`admin`, `editor`, `lector`) se centralizan en `aplicacion/dominio/permisos.py`: los roles y acciones desconocidos se deniegan. Esto no incorpora roles técnicos o jurídicos, permisos por expediente, identidad institucional ni segregación de funciones; se requiere diseño y aprobación del MOP.

## Comprobación de copias SQLite

`PYTHONPATH=aplicacion python3 aplicacion/herramientas/inspeccionar_migracion.py ORIGEN COPIA` abre ambos archivos en modo lectura y compara conteos, sumas, integridad, claves foráneas y huellas del contenido de cada tabla conocida, incluidos los adjuntos binarios. La salida puede revelar metadatos y debe mantenerse privada. Usar únicamente copias autorizadas; esta herramienta no crea respaldos, no compara PostgreSQL ni IndexedDB y no sustituye una restauración probada. Las huellas no permiten inferir que la lógica de negocio o la interfaz sean equivalentes.

`PYTHONPATH=aplicacion python3 aplicacion/herramientas/respaldar_sqlite.py ORIGEN DESTINO` crea un archivo nuevo, sin sobrescribir un destino existente, y comprueba integridad y claves foráneas. Si falla después de crear el destino puede quedar una copia incompleta que no debe utilizarse. La herramienta no respalda IndexedDB ni PostgreSQL, no cifra archivos, no programa copias y no verifica por sí sola el procedimiento de restauración. Mantener las copias fuera del repositorio y probar restauración en un entorno aislado.

## Verificaciones automatizadas en GitHub

GitHub Actions ejecuta la compilación React, pruebas Python con SQLite aislado y pruebas PostgreSQL experimentales con datos ficticios. La base PostgreSQL se destruye al concluir cada ejecución. Estas comprobaciones no acreditan equivalencia visual ni permisos reales y no constituyen despliegue de la aplicación.

## Ensayo experimental SQLite a PostgreSQL

`aplicacion/base_datos/postgresql/migrar_copia_aislada.py` ensaya la copia de las tablas conocidas del servidor SQLite hacia un esquema PostgreSQL vacío; compara filas, incluidos adjuntos y montos; comprueba huellas de archivos y relaciones financieras antes de copiar. No copia sesiones. Rechaza estructuras desconocidas o destinos ocupados, y revierte los registros ante errores. Se probó exclusivamente con datos ficticios, incluyendo veinte reintentos fallidos y una corrección posterior.

La herramienta carga la copia en memoria; no migra IndexedDB, no sustituye una copia de seguridad o restauración probada y no está autorizada para información real. La aplicación sigue usando SQLite: quedan pendientes la migración institucional completa, equivalencia de reglas, integración del servidor, seguridad y despliegue.
