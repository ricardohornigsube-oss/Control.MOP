# Control PAC: primera implementación local

La referencia de trabajo tiene tres hojas: detalle PAC, resumen presupuestario y estado. La hoja de detalle distingue identificadores y responsables, subtítulo/ítem, datos de contratación y doce bloques mensuales con programación inicial, programación vigente y facturado. El resumen contempla asignación, ajustes, presupuesto vigente, programación y ejecución. Algunas fórmulas del resumen apuntan a columnas de programación mensual en vez de la columna identificada como facturado: se requiere conciliación con el responsable financiero antes de reproducir los resultados oficiales.

## Alcance implementado

En la interfaz de referencia, «PAC y presupuesto» guarda por proceso y año subtítulo, ítem y programación mensual inicial y vigente. También permite registrar antecedentes declarados de la compra, resoluciones y referencias mensuales de cuota, factura, memorándum y moneda, y agrupa el resumen por estado informado. Estas referencias no crean ni modifican pagos. Facturado neto y pagado neto se derivan de los registros del proceso por fecha, sin crear movimientos financieros nuevos. Los registros sin fecha o monto válido se informan como excluidos. Una planificación se conserva dentro del proceso y viaja en el respaldo JSON de la aplicación; la restauración sigue reemplazando procesos y registros tras confirmación.

El control no importa Excel ni usa datos de la planilla. Permite declarar presupuesto inicial y ajustes netos por proceso, no asignaciones institucionales globales por subtítulo ni un historial individual de ajustes. El usuario debe distribuir la asignación sin duplicarla entre procesos. No calcula importes por moneda de compra ni concilia pagos con contabilidad. Las resoluciones y referencias son texto, no archivos ni datos verificados. Un proceso puede tener una planificación anual; no se representan múltiples ítems presupuestarios por proceso. El almacenamiento es IndexedDB del navegador, no SQL ni compartido. No usar para datos institucionales reales.

Para homologación se requiere definir por el MOP el significado de facturación, pago y ejecución, el calendario de corte, la fuente de verdad y los criterios de migración y conciliación. No copiar el archivo ni datos del cliente al repositorio público.

## Indicadores internos añadidos

El panel muestra variación de programación (vigente − inicial), avance de pagos (pagado neto / programación vigente), avance de facturación (facturado neto / programación vigente) y saldo facturado (facturado neto − pagado neto). La tabla agrupa por subtítulo con los mismos criterios y filtros de la cartera. Si la programación vigente es cero, los porcentajes se presentan como no disponibles. No son equivalentes a los porcentajes de ejecución presupuestaria del Excel: falta registrar y conciliar el presupuesto asignado y sus ajustes antes de usarlos como denominador.

La tabla de presupuesto por proceso calcula inicial + ajustes, saldo frente a programación, saldo frente a pagos y porcentaje pagado sobre presupuesto declarado. Excluye y cuenta los procesos sin presupuesto informado; no presenta una asignación desconocida como cero. Las sumas son parciales si existen exclusiones y no deben tratarse como totales presupuestarios institucionales.
