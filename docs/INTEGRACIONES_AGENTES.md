# Integraciones externas: base de diseño

El catálogo local `GET /api/integraciones/capacidades` requiere una sesión de administrador y no devuelve información de procesos. Todas las capacidades figuran pendientes; no existe acceso externo, token de agente, proxy, gateway, integración con proveedores ni ejecución de herramientas. El servidor actual solo es de desarrollo local y no debe exponerse a redes o datos reales.

## Arquitectura objetivo

Un gateway institucional independiente debe autenticar identidad de servicio, limitar tasa y tamaño, verificar permisos explícitos por capacidad y expediente, registrar decisiones sin volcar datos sensibles, y conectar con una API versionada y aislada. Las credenciales deben almacenarse en un gestor de secretos y comunicarse por canales cifrados. Las decisiones de publicar, aprobar, modificar contratos o registrar pagos requieren autorización humana y reglas acordadas; un modelo no puede tener acceso general ni convertir su respuesta en una aprobación oficial.

La asignación de responsables, clasificación de datos, API externa, proveedor de gateway, identidad, auditoría y política de retención requieren diseño y aprobación institucional. PostgreSQL, almacenamiento documental, roles por área, aceptación y validación visual siguen pendientes. El catálogo no habilita ni prueba esas capacidades.
