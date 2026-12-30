'use strict';
(() => {
  const cerrar = document.createElement('button');
  cerrar.type = 'button'; cerrar.textContent = 'Cerrar sesión';
  cerrar.addEventListener('click', async () => {
    cerrar.disabled = true;
    try {
      const respuesta = await fetch('/api/logout', {method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'});
      if (!respuesta.ok && respuesta.status !== 401) throw Error('No se pudo cerrar la sesión.');
      location.replace('/portal/');
    } catch { cerrar.disabled = false; alert('No fue posible cerrar la sesión. Comprueba la conexión e inténtalo otra vez.'); }
  });
  document.querySelector('#main header')?.append(cerrar);
  window.addEventListener('pageshow', async evento => {
    if (!evento.persisted) return;
    try { if (!(await fetch('/api/me', {cache:'no-store'})).ok) location.replace('/portal/'); }
    catch { location.replace('/portal/'); }
  });
})();
