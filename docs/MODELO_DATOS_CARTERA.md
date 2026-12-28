# Modelo objetivo de datos: cartera MOP

Estado: primer incremento de diseño y validador puro, para datos ficticios.
No está conectado a la página pública ni sustituye su almacenamiento.
No se ha migrado, modificado ni borrado información existente.

## Esquema SQL experimental

`aplicacion/base_datos/postgresql/001_cartera_objetivo.sql` crea tablas nuevas
con prefijo `cartera_` en el `search_path` indicado por quien lo ejecute.
Está destinado exclusivamente a un esquema temporal de prueba: no debe
aplicarse al esquema actual ni a una base institucional. No copia datos ni
conecta el servidor. Las pruebas lo aplican dos veces en un esquema aleatorio,
usan datos ficticios y eliminan únicamente ese esquema temporal al terminar.

Las claves foráneas protegen relaciones entre servicios, iniciativas, RFI,
contratos, ítems, eventos, presupuesto, versiones y revisiones. Faltan reglas
transaccionales en la base para ciclos de más de un paso, ajuste que deje
presupuesto negativo y autorizaciones. El SQL usa comparación exacta
de identificadores, mientras el validador Python usa comparación sin
mayúsculas ni espacios extremos: esa diferencia debe resolverse antes de
conectar el sistema o migrar. El esquema no ofrece control de acceso,
almacenamiento de archivos, historia de cambios ni conciliación oficial.

El adaptador experimental `cartera_objetivo.py` valida una cartera ficticia
en memoria y la inserta como un solo lote transaccional en un esquema de
prueba preparado previamente. Ordena sucesiones y orígenes, rechaza
referencias cuyos IDs no coinciden exactamente y no sobrescribe filas.
Una colisión o error SQL revierte el lote completo. No importa copias
existentes ni autoriza el uso de datos reales. Los subtítulos deben coincidir
exactamente en SQL: incompatibilidades se rechazan sin normalización silenciosa.

El validador previo controla pagos netos y notas de crédito acumulados por
factura, reversos acumulados por pago y orden de fechas. El saldo se evalúa
al cierre de cada fecha: eventos del mismo día se consideran conjuntamente.
No valida pagos sin factura asignada como si estuvieran conciliados. Estas
reglas se aplican al cargar por el adaptador experimental, no están protegidas
si la migración experimental 002 no está instalada. No han sido aprobadas
por el MOP.

La migración experimental `002_controles_financieros.sql` agrega controles
en la base para escrituras directas: serializa eventos por contrato, exige
origen para pagos y ajustes, revisa fechas y saldos acumulados y bloquea
edición o eliminación de eventos financieros. Requiere `read committed`.
Está destinada solo a una base vacía de prueba: no se ha integrado al servidor
ni validado para datos existentes. Es necesario revisar con el MOP el flujo
de corrección, ajuste y excepciones antes de cualquier uso institucional.

Para registrar un evento individual, `registrar_evento_ficticio` bloquea el
contrato, vuelve a leer sus movimientos y aplica el validador antes de
insertar; exige documento de origen para pagos, notas de crédito y reversos.
Una prueba ejecuta dos pagos simultáneos y comprueba que solo uno se acepte
si ambos excederían el saldo. El bloqueo solo coordina escrituras que usan
esta función. La migración 002 añade controles en SQL cuando está instalada;
no hay identidad, permisos, idempotencia distribuida ni API pública
implementados.

## Inspección previa de un respaldo RC5

`dominio/preflight_rc5.py` examina un respaldo recibido en memoria sin escribir
datos. Cuenta procesos, registros, planes PAC y adjuntos; informa duplicados,
referencias rotas, renovaciones entre servicios, ciclos, fechas y montos
inválidos. Resume montos declarados por tipo y moneda declarada, sin convertir
monedas ni presumir que una factura acredita pago. Las variantes del nombre
del servicio son alertas, no una orden automática de fusionar servicios.

Los movimientos financieros RC5 están asociados al proceso y requieren una
asignación a contrato validada antes de migrar. La inspección señala esa
necesidad para cada movimiento y nunca declara el respaldo apto para importar.
El informe no incluye el contenido de archivos ni nombres de personas o
servicios; sí puede contener identificadores de procesos o registros que deben
protegerse. No verifica integridad de archivos ni permisos.
Ningún respaldo se carga o modifica automáticamente.

La inspección controla pagos, créditos y reversos acumulados por factura
cuando los datos, referencias, fecha y moneda declarada son suficientes.
Si falta moneda o existe una cadena incompleta, se informa como parcial y no
se presenta como validada; si hay IDs de registro duplicados, no se evalúan
acumulados. El análisis no confirma la moneda real ni acredita conciliación.

`base_datos/postgresql/comparar_rc5_objetivo.py` compara un respaldo con
iniciativas y movimientos de un destino SQL mediante mapas explícitos
origen → destino por proceso, servicio y movimiento. Ejecuta únicamente
consultas en una transacción de solo lectura y señala faltantes o diferencias
de nombre, servicio, continuidad, tipo, fecha, importe, moneda y origen
financiero. Una moneda de origen no declarada se informa, no se adivina.
El informe cubre registros mapeados y cuenta movimientos financieros extra
en esas iniciativas; no examina extras fuera de ellas ni compara documentos
o saldos oficiales; devuelve siempre que no está apto para
producción. Se requiere revisión humana del mapa y proteger sus identificadores.
El respaldo no se transforma ni carga con esta comparación.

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
`items_contrato`, `eventos_financieros`, `presupuestos`,
`ajustes_presupuesto`, `asignaciones_presupuesto`, `documentos`,
`versiones_documento`, `personas` y `revisiones_documento`. No modifica los datos recibidos.
Comprueba IDs, referencias, modalidades, continuidad sin ciclos y dentro del
servicio, RFI de la misma iniciativa, fecha y moneda contractual, ítems del
contrato y origen de notas de crédito y reversos. La relación de pago a
factura puede faltar cuando aún no esté identificada; no equivale a una
conciliación aprobada.

Las fechas usan AAAA-MM-DD; los importes son enteros no negativos en unidades
mínimas de la moneda. El código de moneda y su exponente deben definirse con
Finanzas antes de migrar: por ejemplo, pesos enteros para CLP; no convertir ni
redondear montos históricos automáticamente. Tipo de evento determina su
signo contable; el validador calcula saldos internos solo para comprobar límites
y no demuestra que el pago sea oficial. No valida todavía imputaciones de un
pago a varias facturas, disponibilidad presupuestaria, autorizaciones o
integridad de documentos.

Cada presupuesto declarado se identifica por año, subtítulo, fuente y moneda;
sus ajustes son registros separados, positivos o negativos, con fecha y
referencia. Las asignaciones se vinculan a un ítem de contrato del mismo
subtítulo y moneda. `resumen_presupuestario` compara vigente y asignaciones
sin agregarlos entre sí y alerta cuando estas superan el presupuesto; no
bloquea ni afirma disponibilidad oficial. No suma montos en distintas monedas.

Cada documento pertenece a una iniciativa, RFI, procedimiento o contrato.
Sus versiones tienen identidad y número propios, y cada revisión se vincula
a una versión, persona y área con fecha, decisión y comentario. Estos son
datos declarados: el modelo no autentica a la persona, no valida su facultad,
no verifica el archivo ni convierte una conformidad en aprobación oficial.
Una revisión de la versión anterior no se transfiere a una nueva versión.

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

## Área explícita en la vista local

Los registros nuevos creados en el formulario contextual incluyen `recordArea`,
que guarda el área elegida para presentarlos en su etapa dentro del mismo
proceso. Las validaciones RFI y de licitación creadas desde la vista de
validaciones se asocian a su etapa correspondiente. La bitácora y los
documentos siguen siendo vistas transversales; no se generan copias del registro.

Los registros anteriores sin `recordArea` se conservan sin clasificación
automática y se muestran con las reglas previas. Los tipos compartidos pueden
aparecer en más de una vista y se señalan para revisión. Editar un registro
anterior sin cambiar su área no lo clasifica automáticamente.

La vista financiera muestra movimientos del proceso con referencias a cuota y
documento de origen cuando existen. Los vínculos ausentes se indican para
revisión. Estas relaciones y etiquetas son locales, no sustituyen un contrato
formal, una conciliación oficial, autenticación ni permisos institucionales.
Los accesos directos a la cuota y al origen se muestran solo si corresponden al
mismo proceso y cuota y el documento tiene el tipo esperado. Para registrar un
reverso se ofrecen únicamente pagos con factura de origen válida. Una cuota
con movimientos vinculados no puede cambiarse de tipo desde el formulario;
los registros anteriores con referencias inválidas se conservan para revisión.

Las versiones cargadas desde Documentos guardan la etapa seleccionada y su área
de presentación. Cuando una versión anterior tiene `documentStage` pero no
`recordArea`, la interfaz utiliza la etapa ya declarada para mostrarla sin
reescribir el registro. Las revisiones permanecen vinculadas mediante
`documentRecordId`; una versión con archivo no puede cambiar de tipo ni área
desde el formulario genérico, y una versión con revisiones no puede cambiar su
nombre o número desde ese formulario. La verificación de extensión no valida
el contenido del archivo ni sustituye el análisis de seguridad institucional.
La sección Validaciones muestra las revisiones que contienen
`documentRecordId` y enlaza a la versión del mismo proceso cuando está
disponible. Si falta, muestra una advertencia sin modificar el registro. Estas
revisiones declaradas se presentan por separado y no sustituyen las
validaciones internas ni acreditan aprobación oficial.
Las vistas RFI y Licitación ofrecen acceso al formulario de sus respectivos
identificadores, que siguen siendo campos distintos y declarados manualmente.
Los registros con archivo de versión pueden abrir la versión y sus revisiones
en Documentos; los adjuntos locales de actividad se pueden descargar desde la
etapa. La vista de implementación también enlaza sus versiones. Estos accesos
no publican ni sincronizan datos con Mercado Público.

El panel de validaciones resume únicamente los registros del proceso y utiliza
los mismos estados y nombres de área que el control local existente. Para
licitación, ese control reconoce «Abastecimiento» y «Jurídica» y requiere que
las validaciones registradas estén aprobadas. No comprueba identidad, rol o
facultades, ni exige por sí solo una contraparte técnica; la matriz de permisos
y los requisitos de cada aprobación deben acordarse con el MOP.

El selector local de sucesor ofrece procesos del mismo servicio y omite
candidatos que formarían ciclos. Un vínculo anterior que no cumpla esas
condiciones se mantiene visible con una advertencia; no se modifica por abrir
el formulario. Las validaciones existentes se ejecutan de nuevo al guardar.
La vista también muestra antecesores que apuntan al proceso actual y advierte
vínculos con otro servicio. Estas relaciones declaradas no acreditan cobertura
contractual efectiva ni reemplazan la revisión institucional.

La bitácora local permite filtrar registros de un proceso por etapa, texto y
fecha. Usa el área guardada; si no existe, puede mostrar una etapa sugerida por
un tipo inequívoco o la etapa ya declarada en una versión documental vinculada.
Los registros ambiguos quedan como «Sin etapa indicada». Estas etiquetas se
calculan solo para la vista y no reclasifican ni modifican datos anteriores.
Al usar un rango se excluyen registros sin fecha válida y se señala si el rango
está invertido. La bitácora sigue siendo editable y no constituye auditoría
institucional inmutable.

Las actividades de seguimiento pueden registrar responsable, estado y
vencimiento. El cronograma incluye las categorías históricas y otras
actividades de seguimiento cuando tienen vencimiento; Inicio muestra las no
marcadas como aprobadas ni completadas de la cartera filtrada. Ambas vistas se
calculan desde los registros existentes del navegador, sin duplicarlos. Una
fecha inválida se señala para revisión. Esto no crea notificaciones
automáticas, no verifica responsables ni constituye una carta Gantt oficial.

## Pendiente para integración segura

1. Acordar con el MOP identificadores estables, cardinalidades y tratamiento
   de modificaciones, líneas, pagos parciales, monedas y períodos.
2. Completar reglas de permisos, asignaciones de revisión, resoluciones y
   evidencias oficiales. Distinguir el estado interno del oficial.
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
