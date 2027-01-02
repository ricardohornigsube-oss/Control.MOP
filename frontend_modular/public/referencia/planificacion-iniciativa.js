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
    ['marketAnalysis', 'Análisis técnico y económico o referencia de respaldo', 'textarea', 2000],
    ['rfiDecisionReason', 'Fundamento de la decisión sobre consulta al mercado', 'textarea', 2000],
    ['rfiDecisionOwner', 'Responsable que propone la decisión', 'text', 200],
  ];
  const normalizar = valor => String(valor || '').trim().toLocaleLowerCase('es');
  function abrirDetalles(elemento) {
    let detalle = elemento?.closest('details');
    while (detalle) {
      detalle.open = true;
      detalle = detalle.parentElement?.closest('details');
    }
  }
  function agregarFuentes(destino) {
    const nota = document.createElement('p');
    nota.append('Referencias para revisión; reglas orientativas verificadas en diciembre de 2026: ');
    for (const [texto, url] of [
      ['Reglamento de Compras', 'https://www.bcn.cl/leychile/navegar?idNorma=1209290'],
      ['Tipos de licitación', 'https://www.chilecompra.cl/2025/10/se-eliminan-los-tipos-de-licitacion-lq-y-h2-en-mercado-publico/'],
      ['Compra Ágil', 'https://www.chilecompra.cl/ley-compra-agil/'],
    ]) {
      const enlace = document.createElement('a');
      enlace.textContent = texto;
      enlace.href = url;
      enlace.target = '_blank';
      enlace.rel = 'noopener noreferrer';
      nota.append(enlace, document.createTextNode(' · '));
    }
    destino.append(nota);
  }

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
    const guia = window.mopOrientacionCompra;
    function selector(nombre, etiqueta, opciones, valor) {
      const label = document.createElement('label');
      label.textContent = etiqueta;
      const select = document.createElement('select');
      select.name = nombre;
      for (const [clave, texto] of opciones) {
        const opcion = document.createElement('option');
        opcion.value = clave;
        opcion.textContent = texto;
        select.append(opcion);
      }
      select.value = valor || '';
      label.append(select);
      rejilla.append(label);
      return select;
    }
    const ruta = selector('purchaseRoute', 'Modalidad propuesta',
      Object.entries(guia?.rutas || {'':'Por definir'}), proceso.purchaseRoute);
    const naturaleza = selector('serviceNature', 'Tipo de necesidad',
      [['','Por definir'],['unica','Compra única'],['recurrente','Servicio recurrente'],
       ['mixta','Implementación y servicio recurrente']], proceso.serviceNature);
    const complejidad = selector('tenderComplexity', 'Complejidad de evaluación preliminar',
      [['','Por evaluar'],['alta','Alta / compleja'],['no_alta','No identificada como alta']],
      proceso.tenderComplexity);
    const montoLabel = document.createElement('label');
    montoLabel.textContent = 'Monto total estimado en UTM';
    const monto = document.createElement('input');
    monto.type = 'text';
    monto.inputMode = 'decimal';
    monto.name = 'amountUtm';
    monto.placeholder = 'Ej.: 1500,25';
    monto.maxLength = 14;
    monto.value = proceso.amountUtm || '';
    montoLabel.append(monto);
    rejilla.append(montoLabel);
    const decisionLabel = document.createElement('label');
    decisionLabel.textContent = 'Consulta al mercado / RFI · decisión preliminar';
    const decision = document.createElement('select');
    decision.name = 'rfiDecision';
    for (const [valor, texto] of [['', 'Por evaluar'], ['prevista', 'Se prevé realizar consulta'], ['no-prevista', 'No se prevé consulta']]) {
      const opcion = document.createElement('option');
      opcion.value = valor;
      opcion.textContent = texto;
      decision.append(opcion);
    }
    decision.value = proceso.rfiDecision || '';
    decisionLabel.append(decision);
    rejilla.append(decisionLabel);
    const decisionAviso = document.createElement('p');
    decisionAviso.className = 'notice full';
    decisionAviso.textContent = 'Decisión interna preliminar: Abastecimiento y Jurídica deben verificar requisitos aplicables. El análisis de mercado puede ser exigible aun cuando no se publique un RFI.';
    rejilla.append(decisionAviso);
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
    const orientacion = document.createElement('section');
    orientacion.className = 'notice full';
    orientacion.setAttribute('aria-label', 'Orientación de contratación');
    orientacion.setAttribute('aria-live', 'polite');
    function mostrarOrientacion() {
      orientacion.replaceChildren();
      const titulo = document.createElement('strong');
      titulo.textContent = 'Ruta preliminar · revisión institucional requerida';
      orientacion.append(titulo);
      const resultado = guia?.orientar({
        purchaseRoute:ruta.value, amountUtm:monto.value, tenderComplexity:complejidad.value,
        rfiDecision:decision.value, serviceNature:naturaleza.value,
      });
      const lista = document.createElement('ul');
      for (const texto of resultado?.error ? [resultado.error] : resultado?.mensajes || ['Orientación no disponible.']) {
        const elemento = document.createElement('li');
        elemento.textContent = texto;
        lista.append(elemento);
      }
      orientacion.append(lista);
      agregarFuentes(orientacion);
    }
    for (const control of [ruta, naturaleza, complejidad, monto, decision]) {
      control.addEventListener('input', mostrarOrientacion);
      control.addEventListener('change', mostrarOrientacion);
    }
    mostrarOrientacion();
    rejilla.append(orientacion);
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
    if (!proceso.id) {
      formulario.elements.stage.value = 'Idea / necesidad';
      formulario.elements.status.value = 'En preparación';
      const introduccion = document.querySelector('#dialogcontent h2 + p');
      if (introduccion) introduccion.textContent = 'Ingresa el ID y el nombre. Puedes agregar los demás antecedentes después de crear la iniciativa.';
      const grid = formulario.querySelector('.formgrid');
      const basicos = new Set(['id','name','serviceKey','owner'].map(
        nombreCampo => formulario.elements[nombreCampo]?.closest('label')));
      basicos.add(aviso);
      const extra = document.createElement('details');
      extra.className = 'full';
      extra.id = 'proceso-datos-opcionales';
      const encabezado = document.createElement('summary');
      encabezado.textContent = 'Agregar otros datos ahora · opcional';
      const descripcion = document.createElement('p');
      descripcion.textContent = 'La iniciativa comienza en “Idea / necesidad” y “En preparación”. Puedes cambiar estos datos, añadir documentos y completar RFI, licitación o contrato más adelante.';
      const contenido = document.createElement('div');
      contenido.className = 'formgrid';
      for (const elemento of [...grid.children]) {
        if (!basicos.has(elemento)) contenido.append(elemento);
      }
      extra.append(encabezado, descripcion, contenido);
      grid.append(extra);
    }
    formulario.addEventListener('invalid', evento => abrirDetalles(evento.target), true);

    // Validación local de la cartera cargada en esta pestaña. No sincroniza equipos.
    formulario.addEventListener('submit', evento => {
      const datos = new FormData(formulario);
      const actual = normalizar(proceso.id);
      const montoError = guia?.leerUtm(datos.get('amountUtm')).error;
      if (montoError) {
        evento.preventDefault();
        evento.stopImmediatePropagation();
        abrirDetalles(monto);
        const error = document.querySelector('#formerror');
        error.textContent = montoError;
        error.focus();
        return;
      }
      if (datos.get('rfiDecision') && (!String(datos.get('rfiDecisionReason') || '').trim() || !String(datos.get('rfiDecisionOwner') || '').trim())) {
        evento.preventDefault();
        evento.stopImmediatePropagation();
        abrirDetalles(decision);
        const error = document.querySelector('#formerror');
        error.textContent = 'Para registrar la decisión sobre RFI, completa su fundamento y el responsable que la propone.';
        error.focus();
        return;
      }
      for (const [campo, descripcion] of [['rfiId', 'RFI'], ['mp', 'licitación']]) {
        const identificador = normalizar(datos.get(campo));
        if (!identificador) continue;
        const repetido = processes.some(item =>
          normalizar(item.id) !== actual && normalizar(item[campo]) === identificador
        );
        if (repetido) {
          evento.preventDefault();
          evento.stopImmediatePropagation();
          abrirDetalles(formulario.elements[campo]);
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
    for (const [etiqueta, valor] of [
      ['Modalidad propuesta', window.mopOrientacionCompra?.rutas[proceso.purchaseRoute] || 'Por definir'],
      ['Tipo de necesidad', ({unica:'Compra única', recurrente:'Servicio recurrente', mixta:'Implementación y servicio recurrente'})[proceso.serviceNature] || 'Por definir'],
      ['Monto estimado UTM', proceso.amountUtm || 'No informado'],
      ['Complejidad preliminar', ({alta:'Alta / compleja', no_alta:'No identificada como alta'})[proceso.tenderComplexity] || 'Por evaluar'],
    ]) {
      const termino = document.createElement('dt');
      termino.textContent = etiqueta;
      const detalle = document.createElement('dd');
      detalle.textContent = valor;
      lista.append(termino, detalle);
    }
    const decisionTitulo = document.createElement('dt');
    decisionTitulo.textContent = 'Consulta al mercado / RFI · decisión preliminar';
    const decisionDetalle = document.createElement('dd');
    decisionDetalle.textContent = ({prevista:'Se prevé realizar consulta', 'no-prevista':'No se prevé consulta'})[proceso.rfiDecision] || 'Por evaluar';
    lista.append(decisionTitulo, decisionDetalle);
    for (const [nombre, etiqueta] of campos) {
      const termino = document.createElement('dt');
      termino.textContent = etiqueta;
      const detalle = document.createElement('dd');
      detalle.textContent = proceso[nombre] || 'No informado';
      lista.append(termino, detalle);
    }
    panel.append(titulo, aviso, lista);
    const guia = window.mopOrientacionCompra?.orientar(proceso);
    if (guia) {
      const subtitulo = document.createElement('h4');
      subtitulo.textContent = 'Ruta preliminar · validar con Abastecimiento y Jurídica';
      const listaGuia = document.createElement('ul');
      for (const texto of guia.error ? [guia.error] : guia.mensajes) {
        const elemento = document.createElement('li');
        elemento.textContent = texto;
        listaGuia.append(elemento);
      }
      panel.append(subtitulo, listaGuia);
      agregarFuentes(panel);
    }
    destino.append(panel);
  };
})();
