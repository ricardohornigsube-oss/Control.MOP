# Matriz inicial de equivalencia

«Parcial» no acredita equivalencia visual ni funcional. El HTML de `vista_referencia` conserva la interfaz original con IndexedDB. React utiliza la API local en desarrollo; la vista pública React consulta datos de procesos y bitácora de la misma base local y permite agregar notas limitadas de implementación. No migra ni sincroniza registros y no conecta un backend compartido.

| Capacidad | HTML de referencia | React y backend | Validación pendiente |
|---|---|---|---|
| Inicio y paneles | Pantalla y cálculos locales | Panel parcial desde API con filtros de servicio, años independientes, responsable y búsqueda | Comparación visual, KPI adicionales y pruebas de interfaz |
| Cartera y servicio | Listado y filtros locales | Crear y consultar; filtros de servicio, etapa, responsable, búsqueda y años independientes | Filtros adicionales del HTML, integración y validación visual |
| Tablero por etapas | Vista agrupada | Agrupación en React desde la API y acceso al expediente | Comparación visual, filtros y prueba integral en navegador |
| Expediente y secciones | Ficha 360° con pestañas | React separa resumen, actividades, RFI, licitación y contratos; cada etapa muestra sus propias consultas y revisiones | Chrome aislado conectado a API SQLite: login, crear proceso, navegar entre secciones y volver. Faltan secciones de la referencia, acciones completas, QA visual de formularios y accesibilidad integral |
| Cambio de etapa interna | Acciones locales del proceso | React consulta catálogo de la API y permite solicitar un cambio; el backend comprueba requisitos mínimos y registra auditoría en SQLite | API probada; recorrido React en Chrome aislado con API simulada. No equivale a publicación ni aprobación institucional. Falta integración visual con backend real y migrar los demás flujos |
| RFI y licitación | Registros y validaciones internas | Consultas, revisiones, ofertas y edición de identificadores y años mediante API local | Flujos completos, permisos por área y prueba visual del formulario |
| Documentos | Referencias, no carga real en HTML | Carga de adjuntos de revisión parcial | Alcance documental y seguridad |
| Contratos y pagos | Control local | Registro y consulta parciales por API | Edición, conciliación y separación por contrato |
| Movimientos de una cuota | Historial local de referencia | React: listado de factura, nota de crédito, pago y reverso con referencia de origen. API SQLite: registro por cuota, validación de origen, límites y saldos | Prueba API: pago, reverso, nuevo pago y rechazo de exceso; compilación React. Falta prueba visual y conciliación institucional |
| Libro de implementación | Registros internos | Anotaciones internas por contrato | Flujo completo y validación visual |
| Continuidad | Vista local y riesgo calculado | Cálculo parcial desde API | Renovaciones, alertas y pruebas cruzadas |
| Servicio y renovaciones | Procesos asociados al servicio | React agrupa por ID de servicio, muestra IDs y años separados y permite abrir otro expediente | Chrome con API SQLite aislada: dos procesos relacionados y un servicio diferente; no mezcla procesos. La existencia de un sucesor no acredita continuidad efectiva |
| Reportes y respaldo | Exportación/importación local | Reportes parciales; respaldo en aplicación local | Restauración desde React y validación |
| PostgreSQL y contenedores | No corresponde | SQLite; no conectados ni desplegados | Migración aislada, contenedores y operación |

Esta matriz es una línea base por capacidad, no sustituye el inventario detallado de cada botón, filtro y cálculo solicitado. La aplicación no está aprobada para datos reales.

La corrección de pagos permite volver a pagar el monto previamente reversado, pero no exceder el saldo de la factura. Se trata de registros internos de prueba, no de transacciones bancarias. Las modificaciones contractuales se calculan bajo un bloqueo de escritura SQLite para evitar que dos reducciones concurrentes autoricen un monto negativo a partir del mismo saldo.
