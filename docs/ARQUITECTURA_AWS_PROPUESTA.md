# Arquitectura AWS propuesta — pendiente de aprobación

Destino cloud indicado por el usuario: AWS. Este documento es un diseño preliminar; no se han creado recursos, no existe despliegue ni se ha autorizado uso de datos reales. Los servicios, región, costos y arquitectura deben ser aprobados por MOP y por el titular de la cuenta.

## Componentes propuestos

- Frontend React compilado: publicación controlada; GitHub Pages actual es público y no debe contener información institucional ni secretos.
- API privada: contenedores en Amazon EKS si se confirma el requisito Kubernetes; revisar alternativas y costos antes de decidir. El servidor local actual no está adaptado para despliegue ni endurecido.
- Identidad: proveedor institucional aprobado o Amazon Cognito, con contraseña y MFA si la política institucional lo requiere. La autorización por rol y expediente se aplica también en la API.
- Datos: Amazon RDS for PostgreSQL privado, cifrado y con copias automáticas; conexión y migraciones todavía no implementadas ni probadas.
- Documentos: Amazon S3 privado, bloqueo de acceso público, cifrado y control de acceso; la base de datos guardaría metadatos y referencias. La política de retención debe aprobarse.
- Secretos y operación: gestor de secretos y monitoreo aprobados, alertas, auditoría, plan de respaldo, restauración y respuesta a incidentes.
- Futuro gateway de agentes: identidad de servicio, permisos mínimos por operación y expediente, límites de uso, auditoría y aprobación humana para acciones sensibles. No existe acceso externo habilitado.

## Antes de provisionar

1. Confirmar cuenta AWS, titular, ambiente de prueba, región permitida y residencia de datos.
2. Aprobar el modelo de costos, presupuesto y alertas; EKS puede tener costos aunque no haya usuarios.
3. Definir acceso privado, dominios, certificados, red y responsables de operación.
4. Validar roles, identidad, documentos, segregación y políticas de seguridad con MOP.
5. Completar React, backend y PostgreSQL; migrar inicialmente solo datos ficticios en un ambiente aislado.
6. Probar permisos, copias y restauración, seguridad, accesibilidad, continuidad y aceptación de usuarios.
7. Acordar un acta de aprobación antes de cualquier dato real o despliegue productivo.

## Verificación preliminar de copias

`aplicacion/herramientas/inspeccionar_migracion.py` abre dos archivos SQLite existentes en modo lectura y compara conteos, sumas financieras, integridad y número de referencias inválidas. La utilidad no transforma datos ni conecta PostgreSQL; no compara cada fila ni demuestra equivalencia o recuperación completa. Usar exclusivamente sobre copias autorizadas y conservar el resultado fuera del repositorio público, pues los agregados también pueden ser sensibles.

No compartir claves secretas en el repositorio ni en mensajes. Solicitar acceso mediante el mecanismo institucional autorizado. La ausencia del CLI en el equipo no demuestra que no exista una cuenta AWS.

## Referencias técnicas

- [Seguridad de Amazon EKS](https://docs.aws.amazon.com/eks/latest/userguide/security.html)
- [Respaldos y restauración de Amazon RDS](https://docs.aws.amazon.com/AmazonRDS/latest/gettingstartedguide/managing-backup-restore.html)
- [Bloqueo de acceso público en Amazon S3](https://docs.aws.amazon.com/AmazonS3/latest/userguide/access-control-block-public-access.html)
- [MFA en Amazon Cognito](https://docs.aws.amazon.com/cognito/latest/developerguide/user-pool-settings-mfa.html)
