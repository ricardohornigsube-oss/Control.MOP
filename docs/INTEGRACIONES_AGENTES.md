# Integraciones externas: base de diseño

El catálogo local `GET /api/integraciones/capacidades` requiere una sesión de administrador y no devuelve información de procesos. Todas las capacidades figuran pendientes; no existe acceso externo, token de agente, proxy, gateway, integración con proveedores ni ejecución de herramientas. El servidor actual solo es de desarrollo local y no debe exponerse a redes o datos reales.

## Arquitectura objetivo

Un gateway institucional independiente debe autenticar identidad de servicio, limitar tasa y tamaño, verificar permisos explícitos por capacidad y expediente, registrar decisiones sin volcar datos sensibles, y conectar con una API versionada y aislada. Las credenciales deben almacenarse en un gestor de secretos y comunicarse por canales cifrados. Las decisiones de publicar, aprobar, modificar contratos o registrar pagos requieren autorización humana y reglas acordadas; un modelo no puede tener acceso general ni convertir su respuesta en una aprobación oficial.

La asignación de responsables, clasificación de datos, API externa, proveedor de gateway, identidad, auditoría y política de retención requieren diseño y aprobación institucional. PostgreSQL, almacenamiento documental, roles por área, aceptación y validación visual siguen pendientes. El catálogo no habilita ni prueba esas capacidades.

## Comparador de referencia en desarrollo

`aplicacion/dominio/conciliacion_financiera.py` compara listas de prueba por identificador de contrato, fecha de corte y monto entero CLP. La clave de contrato debe ser global y estar previamente resuelta por una integración autorizada; una referencia textual de contrato no garantiza unicidad entre procesos. Rechaza duplicados, fechas y montos inválidos, y distingue coincidencias, diferencias y registros ausentes. La función no tiene ruta pública, no lee la base ni una fuente externa, no guarda decisiones y no acredita pagos. No conectar a datos reales sin definir identidad de contrato, periodicidad, reglas de pagos/reversos, moneda, fuente, permisos, auditoría y validación institucional.
