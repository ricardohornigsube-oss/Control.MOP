# Matriz funcional preliminar — Control MOP / TI

**Estado:** propuesta para revisión; no constituye aprobación, norma interna ni implementación. Basada en la guía integral de procesos de licitaciones TI MOP, versión de referencia de diciembre de 2026, y la matriz de migración del repositorio. Su aplicación se limita inicialmente a bienes y servicios TI; obras públicas y concesiones requieren análisis separado.

Esta matriz describe requisitos deseados, no funciones certificadas. Las responsabilidades con asterisco y los controles de obligatoriedad deben validarse con el MOP. Para el estado técnico consultar `MATRIZ_MIGRACION.md`. La página GitHub principal funciona con datos locales del navegador y no es un sistema institucional multiusuario.

## Principios transversales

- Mantener separados identificador maestro, identificador oficial de RFI, identificador oficial de licitación, año RFI y año licitación. Un servicio agrupa procesos, pero cada proceso conserva su propio expediente, contrato y movimientos.
- Distinguir estado interno, estado oficial, fecha, identificador y evidencia. Un clic interno no publica, adjudica, firma, da recepción conforme ni paga.
- Toda decisión y evidencia debe asociarse a la versión, persona, área, fecha, proceso y alcance correspondientes. Preservar historial y evitar modificaciones silenciosas.
- Registrar una nueva iniciativa vinculada al servicio/contrato predecesor, sin heredar pagos ni documentos por defecto. El vencimiento no implica renovación automática.
- Costo preliminar de iniciativa, monto contractual, compromiso, factura, devengo y pago son magnitudes distintas.
- Control de RFI: la guía dice «cuando corresponda»; el usuario previamente solicitó uno para todos los procesos. **Decisión MOP pendiente:** política interna obligatoria para todos o regla configurable con justificación. No representar una política interna como obligación legal universal.
- Las aprobaciones, publicación, evaluación y pago requieren facultades, segregación y controles institucionales; la matriz es orientativa y no sustituye el manual, delegaciones ni asesoría jurídica.

## Matriz por fase

| ID / fase | Datos principales y responsable propuesto | Validaciones y evidencia | Indicador y pantalla | Prueba de aceptación propuesta |
|---|---|---|---|---|
| F00 Iniciativa | ID, necesidad, patrocinador, responsable TI, sedes, alternativas, prioridad, riesgo, costo preliminar y fecha objetivo; unidad requirente*. | Viabilidad, prioridad y autorización de estudio; ficha, inventario y acta. El costo preliminar no es compromiso. | Iniciativas por estado y sin patrocinador; cartera y ficha 360°. | Crear dos servicios con iniciativas distintas; filtrar por año y verificar aislamiento, campos y autorización interna. |
| F01 Redacción RFI | ID interno y, cuando exista, ID oficial distinto del ID licitación; versión, objetivo, preguntas, responsable TI y cronograma. | Revisiones técnicas, sesgos y datos sensibles; RFI versionado y matriz de observaciones. Alcance obligatorio pendiente de decisión MOP. | RFI por estado y tiempo de revisión; ficha RFI y documentos. | Registrar borrador y dos versiones; comentarios deben quedar en la versión correcta y conservar autor/fecha. |
| F02 Consulta al mercado | ID oficial, fecha y referencia; modalidad pública/privada, foro habilitado o no, plazos, preguntas, respuestas, reuniones y proveedores. Publicador habilitado*. | Evidencia de registro/publicación y actas cuando correspondan; separar estado interno y oficial. Las respuestas privadas requieren autorización de acceso. | Consultas y respuestas pendientes por plazo; ficha RFI y agenda. | Probar foro opcional y ambas modalidades; un registro interno no debe marcar la publicación oficial automáticamente. |
| F03 Bases y visaciones | Bases técnicas y administrativas, anexos, criterios, SLA, presupuesto, contrato y versiones; TI, Abastecimiento, Jurídica y Finanzas*. | Visaciones, observaciones y resolución de pendientes por versión; evidencias y acto que corresponda. Áreas y facultades configurables pendientes de aprobación. | Revisiones pendientes por área, responsable y antigüedad; pestaña bases/validaciones. | Crear comentarios de varias áreas; nueva versión no debe heredar automáticamente conformidad; bloquear o advertir según regla aprobada. |
| F04 Licitación | ID oficial y año independientes del RFI; cronograma, publicación registrada, preguntas, respuestas, aclaraciones, ofertas y apertura; Abastecimiento/autoridad*. | Identificador, fechas, evidencia y referencias oficiales; reglas de plazos y acto aprobatorio a validar. | Licitaciones por etapa, preguntas pendientes y vencimientos; expediente y reportes. | IDs RFI y licitación distintos; consultas de un proceso no aparecen en otro; cambio interno no publica. |
| F05 Evaluación | Comisión designada, conflictos/abstenciones, admisibilidad, criterios, ponderaciones, puntajes, justificación y recomendación. | Aplicar criterios aprobados y evidencias; informe y acta. Comisión recomienda; autoridad decide adjudicación/deserción según corresponda. | Evaluaciones pendientes y plazo de decisión; evaluación y adjudicación. | Rechazar puntajes fuera de escala y revisar total de ponderaciones; recomendación no crea adjudicación oficial. |
| F06 Adjudicación y formalización | Resolución, proveedor, lote, garantías, contrato u OC, responsables y línea base. | Autoridad competente y evidencia oficial; verificar garantías y facultades. El contrato queda asociado a licitación y servicio. | Contratos por formalizar y garantías pendientes; ficha contractual. | Registrar resolución y contrato por separado; impedir mezclar proveedores, contratos o expedientes de otros servicios. |
| F07 Implementación técnica | Contrato, hitos, entregables, línea base, fechas, responsables, incidencias, cambios, SLA y evidencias. | Revisión técnica y recepción documentada por persona autorizada*; libro interno no equivale automáticamente al libro oficial. | Hitos vencidos, incidencias abiertas y SLA con fuente; libro de implementación. | Registrar hito en contrato A y probar que no aparece en B; registrar evidencia y cambio con historial. |
| F08 Operación y control financiero | Por contrato y período: monto vigente, OC/compromiso, cuotas, conformidad, factura, notas de crédito, devengo, pago y reversos. | Mantener documento origen, autorizaciones y conciliación; no registrar pagos oficiales de forma simulada. IVA, reajustes, multas y fuente de devengo deben definirse. | Planificado, facturado neto, devengado, pagado y saldos con definiciones; finanzas por contrato. | Conciliar contrato y cuotas; probar pago parcial, nota, reverso y límite por documento; sin conformidad, alertar o bloquear según regla aprobada. |
| F09 Cierre y continuidad | Vencimiento, necesidad futura, presupuesto, plan de salida, datos, accesos, activos y proceso sucesor. | Evaluación del proveedor, pagos y garantías, acta de cierre y transición; nueva contratación y RFI cuando corresponda. | Contratos por vencer con/sin sucesor; 12/9/6/3 meses como propuesta configurable, no plazo legal. | Contrato recurrente con sucesor y sin sucesor; separar expedientes e impedir interpretar sucesor como cobertura efectiva o renovación automática. |

## Requisitos transversales por módulo

| ID | Requisito / evidencia deseada | Prueba y condición de aceptación |
|---|---|---|
| T01 Cartera | Filtros de servicio, proceso, responsable, etapa y años RFI/licitación separados; sin filtro de antigüedad eliminado por el usuario. | Combinaciones independientes, volver desde expediente con filtros preservados, sin mezclar servicios. |
| T02 Documentos | Archivo y metadatos: tipo, versión, emisor, fecha, hash, vigencia, permisos y vínculo; diferenciar enlace de archivo efectivamente guardado. | Carga/descarga autorizada, hash, control de versiones, rechazo de acceso no autorizado y restauración. |
| T03 Roles | Administrador, gestor, contraparte técnica, Abastecimiento, Jurídica, Finanzas y consulta propuestos; permisos por acción y expediente a definir. | Autenticación y autorización en servidor; probar acceso permitido/denegado y segregación, no solo ocultar botones. |
| T04 Auditoría | Usuario, fecha/hora, entidad, acción, valores previos/nuevos cuando proceda, motivo y evidencia, con retención aprobada. | Ver historial tras cambios; permisos limitados y prueba de integridad. No afirmar inmutabilidad sin control efectivo. |
| T05 Reportes | Fecha de corte, filtros y fuente visibles; detalle navegable; exportación autorizada; valores excluidos identificados. | Comparar cada KPI con registros fuente y filtros; probar CSV/PDF, restricciones de acceso y casos vacíos. |
| T06 Datos y recuperación | PostgreSQL y repositorio documental privado son objetivo, no implementados ni aprobados; respaldo de ambos y secretos fuera de GitHub. | Migración en copia aislada, conteos, relaciones, saldos, integridad, restauración y reversión. |
| T07 Agentes | Catálogo local actual no habilita agentes; gateway futuro requiere identidad, alcance por expediente, límites, auditoría y aprobación humana. | Solicitudes no autorizadas rechazadas; el agente no ejecuta adjudicaciones, aprobaciones ni pagos sin control institucional. |
| T08 Accesibilidad y UX | Navegación clara, teclado, etiquetas, errores, contraste y adaptación; acceso a registro de origen. | Comparación visual en navegador, 200% de zoom, teclado, pantallas menores y pruebas con usuarios. |

## Definiciones de indicadores a confirmar

| Indicador | Fórmula provisional | Condición de uso |
|---|---|---|
| Facturado neto | Facturas − notas de crédito asociadas. | No equivale automáticamente a devengado o recepción conforme. |
| Pagado neto | Pagos − reversos asociados. | Debe provenir de fuente de pago validada; el registro interno no ejecuta pago. |
| Saldo facturado | Facturado neto − pagado neto. | No equivale al saldo contractual ni necesariamente a deuda devengada. |
| Pendiente de pago | Devengado − pagado. | Requiere registro y definición institucional de devengo. |
| Saldo contractual frente a devengo | Monto vigente autorizado − devengado acumulado. | Confirmar tratamiento de impuestos, reajustes, multas y moneda con Finanzas. |
| Proyección al término | Pagado + devengado no pagado + compromisos futuros estimados. | Evitar doble conteo; confirmar fuente y alcance de compromisos. |

## Decisiones pendientes antes de implementación normativa

1. Política de RFI para todos los procesos versus decisión configurable y su fundamento.
2. Manual de adquisiciones MOP vigente, procedimientos de TI, delegaciones, responsables y atribuciones por fase.
3. Visaciones requeridas por tipo de proceso y versión, resolución de observaciones y facultad de retroceder o avanzar.
4. Significado institucional y fuente de presupuesto, compromiso, conformidad, devengo, pago, reajustes y moneda.
5. Identidad institucional, seguridad, proveedor cloud autorizado, ubicación y permisos documentales, retención y recuperación.
6. Personas que realizarán las pruebas y aprobarán la aceptación del sistema, separadas de los revisores de cada proceso cuando corresponda.

## Trazabilidad a desarrollo

Cada implementación debe enlazar el ID de esta matriz con pantalla JSX, endpoint, entidad, regla, prueba automatizada y evidencia de revisión visual. Estado sugerido: pendiente → implementado → probado → aceptado; «bloqueado» requiere causa y responsable. No dar por completo al crear una pantalla sin guardar y recuperar datos correctamente.

Referencias de proceso: [Consulta al Mercado de Mercado Público](https://ayuda.mercadopublico.cl/preguntasfrecuentes/articulo/?id=KA-02102) y [guía para compradores sobre RFI](https://ayuda.mercadopublico.cl/preguntasfrecuentes/articulo/?id=KA-02094). Verificar versiones vigentes y el manual MOP con las áreas responsables antes de aplicar reglas legales.
