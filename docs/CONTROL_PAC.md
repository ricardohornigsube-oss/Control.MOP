# Control PAC: primera implementación local

La referencia de trabajo tiene tres hojas: detalle PAC, resumen presupuestario y estado. La hoja de detalle distingue identificadores y responsables, subtítulo/ítem, datos de contratación y doce bloques mensuales con programación inicial, programación vigente y facturado. El resumen contempla asignación, ajustes, presupuesto vigente, programación y ejecución. Algunas fórmulas del resumen apuntan a columnas de programación mensual en vez de la columna identificada como facturado: se requiere conciliación con el responsable financiero antes de reproducir los resultados oficiales.

## Alcance implementado

En la interfaz de referencia, «PAC y presupuesto» guarda por proceso y año subtítulo, ítem y programación mensual inicial y vigente. Facturado neto y pagado neto se derivan de los registros del proceso por fecha, sin crear movimientos financieros nuevos. Los registros sin fecha o monto válido se informan como excluidos. Una planificación se conserva dentro del proceso y viaja en el respaldo JSON de la aplicación; la restauración sigue reemplazando procesos y registros tras confirmación.

El control no importa Excel ni usa datos de la planilla, no modela las asignaciones y ajustes presupuestarios por subtítulo, no incluye aún importes por moneda de compra, cuota, memorandos ni resoluciones, y no concilia pagos con contabilidad. Un proceso puede tener una planificación anual; no se representan múltiples ítems presupuestarios por proceso. El saldo mostrado es programación vigente menos pago neto, no saldo contractual ni devengo. El almacenamiento es IndexedDB del navegador, no SQL ni compartido. No usar para datos institucionales reales.

Para homologación se requiere definir por el MOP el significado de facturación, pago y ejecución, el calendario de corte, la fuente de verdad y los criterios de migración y conciliación. No copiar el archivo ni datos del cliente al repositorio público.
