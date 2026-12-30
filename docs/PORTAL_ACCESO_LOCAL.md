# Portal y acceso local de desarrollo

El servidor de desarrollo ofrece la portada en `/portal/publico.html`, su página
de ingreso en `/portal/acceso.html` y la referencia visual en `/privado/`. La
ruta privada y sus archivos requieren la sesión local del
servidor; el ingreso usa `/api/login` y el cierre `/api/logout`.

La cuenta inicial se crea únicamente si la base de desarrollo no tiene usuarios.
El nombre se proporciona en `MOP_DEV_USERNAME` (por defecto `admin`) y la
contraseña en `MOP_DEV_PASSWORD`, con un mínimo de 12 caracteres. No se guardan
valores predeterminados de contraseña en el código. Una base que ya contiene
usuarios no se modifica al cambiar estas variables. No compartir contraseñas en
el repositorio, argumentos de comandos, capturas ni mensajes.

La vista de referencia continúa guardando sus registros en IndexedDB del
navegador: no consulta la base de la API ni separa datos por usuario. Los datos
del sitio de GitHub no se migran automáticamente al origen local. Cerrar sesión
no cifra ni elimina la información guardada en el navegador.

El servidor escucha únicamente en `127.0.0.1` y es para datos ficticios. No
ofrece TLS, identidad institucional, MFA, autorización por expediente, custodia
documental ni operación productiva. La referencia histórica necesita código en
línea y una política de contenido permisiva. El sitio estático de GitHub sigue
siendo público y no está conectado a este servidor. Para un acceso remoto real
se requiere infraestructura autorizada, protección en servidor y validación del
MOP; no exponer el servidor de desarrollo a internet.

La página estática de ingreso solo habilita el formulario si el mismo origen
responde con el servicio de autenticación esperado. En GitHub Pages permanece
deshabilitado y no envía credenciales. El servidor local de prueba se detiene
después de las pruebas y no crea cuentas en GitHub.
