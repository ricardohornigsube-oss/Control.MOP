'use strict';
const form = document.querySelector('#form-acceso');
const mensaje = document.querySelector('#mensaje');
form.addEventListener('submit', async evento => {
  evento.preventDefault();
  const boton = form.querySelector('button');
  boton.disabled = true; mensaje.textContent = 'Verificando acceso…';
  try {
    const respuesta = await fetch('/api/login', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({username:form.elements.username.value, password:form.elements.password.value})});
    form.elements.password.value = '';
    if (!respuesta.ok) { mensaje.textContent = respuesta.status === 429 ? 'Demasiados intentos. Espera un momento y vuelve a intentarlo.' : 'No fue posible ingresar. Revisa tus credenciales.'; return; }
    window.location.assign('/privado/');
  } catch {
    form.elements.password.value = '';
    mensaje.textContent = 'No se pudo conectar con el servidor local. Inténtalo nuevamente.';
  } finally { boton.disabled = false; }
});
