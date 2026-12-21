# Modelo objetivo de datos: cartera MOP

Estado: primer incremento de diseño y validador puro, para datos ficticios.
No está conectado a la página pública ni sustituye su almacenamiento.
No se ha migrado, modificado ni borrado información existente.

## Propósito

Cada servicio mantiene su historial de iniciativas y renovaciones. Cada
iniciativa, RFI, procedimiento, contrato, ítem y movimiento tiene identidad
propia. La relación permite consultar la historia conjunta sin fusionar los
expedientes ni sumar cifras más de una vez.

```text
Servicio ──< Iniciativa ──< RFI opcional
                    └────< Procedimiento de compra ──< Contrato
                       (puede referir a un RFI)            ├─< Ítem contractual
                                                          └─< Evento financiero
Iniciativa anterior ──> Iniciativa sucesora, dentro del mismo servicio
```

Las flechas expresan relaciones, no una obligación de que cada procedimiento
sea licitación ni de que cada iniciativa tenga RFI. Una iniciativa sucesora
no significa que exista continuidad efectiva: es necesario comprobar contrato,
fechas de inicio/fin e implementación. No inferir relaciones por coincidencia
de nombre de servicio, proveedor, fecha o importe.

## Incremento ejecutable

`aplicacion/dominio/modelo_cartera.py` recibe un objeto en memoria con listas
`servicios`, `iniciativas`, `rfis`, `procedimientos`, `contratos`,
`items_contrato` y `eventos_financieros`. No modifica los datos recibidos.
Comprueba IDs, referencias, modalidades, continuidad sin ciclos y dentro del
servicio, RFI de la misma iniciativa, fecha y moneda contractual, ítems del
contrato y origen de notas de crédito y reversos. La relación de pago a
factura puede faltar cuando aún no esté identificada; no equivale a una
conciliación aprobada.

Las fechas usan AAAA-MM-DD; los importes son enteros no negativos en unidades
mínimas de la moneda. El código de moneda y su exponente deben definirse con
Finanzas antes de migrar: por ejemplo, pesos enteros para CLP; no convertir ni
redondear montos históricos automáticamente. Tipo de evento determina su
signo contable; el validador no calcula saldos ni demuestra que el pago sea
oficial. No valida todavía imputaciones de un pago a varias facturas,
disponibilidad presupuestaria, límites acumulados, autorizaciones o integridad
de documentos.

## Correspondencia con las fuentes existentes

| Origen | Destino propuesto | Precaución |
| --- | --- | --- |
| `serviceKey` local | servicio con identificador estable | El texto no es una clave institucional; revisar homónimos. |
| Proceso local | iniciativa y datos de expediente | Una fila PAC no es necesariamente un proceso completo. |
| `rfiId` y `mp` locales | identificadores oficiales independientes | No crear un RFI cuando esté ausente. |
| `contracts` o datos contractuales locales | contrato asociado al procedimiento | La página y el servidor tienen esquemas distintos. |
| `pacPlanes`, líneas y subtítulo | planificación anual e ítems | Los ítems actuales son referenciales y no deben convertirse automáticamente en compromisos. |
| Factura, pago, nota y reverso | eventos separados | La fecha y el origen deben comprobarse; «facturado» no implica «pagado». |
| `successor` local | vínculo de continuidad | Invertir a `predecesora_id` solo después de validar sentido y servicio. |

## Pendiente para integración segura

1. Acordar con el MOP identificadores estables, cardinalidades y tratamiento
   de modificaciones, líneas, pagos parciales, monedas y períodos.
2. Diseñar entidades separadas para presupuestos y ajustes por subtítulo/año,
   versiones documentales, personas, asignaciones de revisión, decisiones,
   contratos y evidencias oficiales. Distinguir el estado interno del oficial.
3. Añadir migraciones SQL versionadas y reversibles; adaptar repositorios y
   API mediante una capa explícita, no conectar este validador directamente a
   una tabla existente.
4. Elaborar previsualización de migración con conflictos, registro de
   procedencia y reconciliación por conteos, relaciones, documentos y saldos.
   Respaldo verificable antes de cualquier escritura; no corregir ni combinar
   registros ambiguos sin revisión humana.
5. Probar con PostgreSQL aislado, verificar restauración y acceso, implementar
   autenticación y autorización reales y someter a aceptación institucional.

Los resultados de este incremento no acreditan cumplimiento legal ni
habilitan el tratamiento de información institucional.
