'use strict';
(() => {
  const form = document.querySelector('#form-acceso');
  const campos = document.querySelector('#campos');
  const mensaje = document.querySelector('#mensaje');
  async function comprobar() {
    try {
      const respuesta = await fetch('/api/me', {cache:'no-store', credentials:'same-origin'});
      const json = (respuesta.headers.get('Content-Type') || '').includes('application/json') ? await respuesta.json() : null;
      if (respuesta.ok && json?.username) { location.replace('/privado/'); return; }
      if (respuesta.status === 401 && json?.error === 'Sesión requerida') {
        campos.disabled = false; mensaje.textContent = 'Ingresa tu usuario y contraseña.'; return;
      }
    } catch { /* Sin servidor disponible. */ }
    mensaje.textContent = 'El acceso privado todavía no está habilitado en esta dirección. No ingreses credenciales.';
  }
  form.addEventListener('submit', async evento => {
    evento.preventDefault();
    if (campos.disabled) return;
    campos.disabled = true; mensaje.textContent = 'Verificando acceso…';
    try {
      const respuesta = await fetch('/api/login', {method:'POST', headers:{'Content-Type':'application/json'}, credentials:'same-origin', body:JSON.stringify({username:form.elements.username.value,password:form.elements.password.value})});
      form.elements.password.value = '';
      const json = (respuesta.headers.get('Content-Type') || '').includes('application/json') ? await respuesta.json() : null;
      if (respuesta.ok && json?.ok === true) { location.assign('/privado/'); return; }
      mensaje.textContent = respuesta.status === 429 ? 'Demasiados intentos. Espera un momento y vuelve a intentarlo.' : 'No fue posible ingresar. Revisa tus credenciales.';
    } catch { form.elements.password.value = ''; mensaje.textContent = 'No se pudo conectar con el servidor. Inténtalo nuevamente.'; }
    campos.disabled = false;
  });
  comprobar();
})();
