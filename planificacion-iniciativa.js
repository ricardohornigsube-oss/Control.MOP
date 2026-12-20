/* Antecedentes locales de planificación; no son reservas ni actos oficiales. */
(() => {
  'use strict';
  const campos = [
    ['needObjective', 'Objetivo de la necesidad', 'textarea', 2000],
    ['needSites', 'Sedes o unidades beneficiadas', 'text', 500],
    ['needDate', 'Fecha en que se requiere la solución', 'date', 0],
    ['pacReference', 'Referencia PAC', 'text', 200],
    ['needAlternatives', 'Alternativas consideradas', 'textarea', 2000],
    ['continuityImpact', 'Riesgo si la contratación se retrasa', 'textarea', 2000],
    ['purchaseMethod', 'Mecanismo de compra propuesto', 'text', 200],
    ['purchaseReason', 'Fundamento preliminar y responsable de la propuesta', 'textarea', 2000],
  ];
  const normalizar = valor => String(valor || '').trim().toLocaleLowerCase('es');

  const formularioAnterior = processForm;
  processForm = function (proceso = {}) {
    formularioAnterior(proceso);
    const formulario = document.querySelector('#processform');
    if (!formulario) return;
    const bloque = document.createElement('details');
    bloque.className = 'full';
    const titulo = document.createElement('summary');
    titulo.textContent = 'Planificación inicial · opcional';
    const aclaracion = document.createElement('p');
    aclaracion.textContent = 'Antecedentes internos. La referencia PAC no acredita disponibilidad presupuestaria; el mecanismo propuesto requiere revisión de Abastecimiento.';
    const rejilla = document.createElement('div');
    rejilla.className = 'formgrid';
    for (const [nombre, etiqueta, tipo, limite] of campos) {
      const label = document.createElement('label');
      label.textContent = etiqueta;
      const input = document.createElement(tipo === 'textarea' ? 'textarea' : 'input');
      input.name = nombre;
      if (tipo !== 'textarea') input.type = tipo;
      if (limite) input.maxLength = limite;
      input.value = proceso[nombre] || '';
      label.append(input);
      if (tipo === 'textarea') label.className = 'full';
      rejilla.append(label);
    }
    bloque.append(titulo, aclaracion, rejilla);
    formulario.querySelector('.formgrid').append(bloque);
    const aviso = document.createElement('p');
    aviso.className = 'notice full';
    aviso.setAttribute('role', 'status');
    aviso.hidden = true;
    formulario.querySelector('.formgrid').append(aviso);
    const nombre = formulario.elements.name;
    const servicio = formulario.elements.serviceKey;
    function revisarSimilares() {
      const nombreActual = normalizar(nombre.value);
      const servicioActual = normalizar(servicio.value);
      const similares = processes.filter(item => {
        if (proceso.id && item.id === proceso.id) return false;
        return (servicioActual && normalizar(item.serviceKey) === servicioActual) ||
          (nombreActual.length >= 4 && normalizar(item.name) === nombreActual);
      });
      aviso.hidden = similares.length === 0;
      aviso.textContent = similares.length
        ? `${similares.length} proceso(s) con el mismo servicio o nombre. Revise la cartera con Abastecimiento; esto no determina fraccionamiento ni impide continuar.`
        : '';
    }
    nombre.addEventListener('input', revisarSimilares);
    servicio.addEventListener('input', revisarSimilares);
    revisarSimilares();

    // Validación local de la cartera cargada en esta pestaña. No sincroniza equipos.
    formulario.addEventListener('submit', evento => {
      const datos = new FormData(formulario);
      const actual = normalizar(proceso.id);
      for (const [campo, descripcion] of [['rfiId', 'RFI'], ['mp', 'licitación']]) {
        const identificador = normalizar(datos.get(campo));
        if (!identificador) continue;
        const repetido = processes.some(item =>
          normalizar(item.id) !== actual && normalizar(item[campo]) === identificador
        );
        if (repetido) {
          evento.preventDefault();
          evento.stopImmediatePropagation();
          const error = document.querySelector('#formerror');
          error.textContent = `El ID de ${descripcion} ya está asociado a otro proceso en esta cartera. Revisa el identificador.`;
          error.focus();
          return;
        }
      }
    }, true);
  };

  const renderAnterior = render;
  render = function () {
    renderAnterior();
    if (!selected || tab !== 'Resumen') return;
    const proceso = processes.find(item => item.id === selected);
    const destino = document.querySelector('#app');
    if (!proceso || !destino) return;
    const panel = document.createElement('section');
    panel.className = 'panel';
    panel.setAttribute('aria-label', 'Planificación inicial');
    const titulo = document.createElement('h3');
    titulo.textContent = 'Planificación inicial';
    const aviso = document.createElement('p');
    aviso.textContent = 'Datos internos informados. La referencia PAC no confirma disponibilidad ni constituye un compromiso contractual.';
    const lista = document.createElement('dl');
    for (const [nombre, etiqueta] of campos) {
      const termino = document.createElement('dt');
      termino.textContent = etiqueta;
      const detalle = document.createElement('dd');
      detalle.textContent = proceso[nombre] || 'No informado';
      lista.append(termino, detalle);
    }
    panel.append(titulo, aviso, lista);
    destino.append(panel);
  };
})();
