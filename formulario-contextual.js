/* Presentación contextual: no cambia los datos ni las reglas de guardado. */
(() => {
  const grupos = {
    'RFI': ['RFI','Pregunta RFI','Respuesta RFI','Reunión con proveedor','Requerimiento','Validación RFI','Observación RFI','Contraparte técnica','Versión documental','Evidencia','Tarea','Riesgo'],
    'Licitación': ['Licitación','Bases','Pregunta licitación','Aclaración licitación','Oferta','Evaluación','Evaluación de proveedor','Adjudicación','Validación licitación','Observación licitación','Contraparte técnica','Versión documental','Evidencia','Tarea','Riesgo'],
    'Contrato y operación': ['Contrato','Orden de compra','Recepción','Recepción final','Garantía','SLA / KPI','Incidencia','Riesgo','Modificación contractual','Hito de operación','Cierre contractual','Versión documental','Evidencia','Tarea'],
    'Finanzas': ['Cuota planificada','Factura','Nota de crédito','Pago','Reverso','Costo único','Costo recurrente'],
    'Implementación': ['Hito de implementación','Observación de implementación','Acuerdo de proyecto','Entregable de proyecto','Aprendizaje para renovación','Tarea','Incidencia','Riesgo','Evidencia','Libro de Control Interno'],
    'Validaciones': ['Validación interna','Validación RFI','Validación licitación','Observación RFI','Observación licitación','Contraparte técnica'],
    'Documentos': ['Versión documental','Evidencia'],
    'Continuidad': ['Aprendizaje para renovación','Hito de operación','Tarea','Riesgo','Incidencia','Evidencia'],
    'Otros': ['Requerimiento','Validación interna','Tarea','Riesgo','Evidencia','Libro de Control Interno']
  };
  const contexto = {'RFI':'RFI','Licitación':'Licitación','Contrato y operación':'Contrato y operación','Finanzas':'Finanzas','Libro de implementación':'Implementación','Cronograma':'Implementación','Validaciones':'Validaciones','Documentos':'Documentos','Continuidad':'Continuidad','Servicio y renovaciones':'Continuidad','Trazabilidad':'Otros'};
  const anterior = recordForm;
  recordForm = function (registro = {}) {
    anterior(registro);
    const form = document.querySelector('#recordform');
    if (!form) return;
    const tipo = form.elements.type, cuota = form.elements.installmentId, origen = form.elements.sourceId;
    const detalles = [...form.querySelectorAll('details')];
    const seccion = titulo => detalles.find(d => d.querySelector('summary')?.textContent.trim() === titulo);
    const finanzas = seccion('Cuota y documento financiero');
    const responsables = seccion('Responsables y revisión');
    const adicionales = seccion('Evaluación y versión documental');
    if (!finanzas || !responsables || !adicionales) return;
    const visible = (elemento, mostrar) => { if (elemento) { elemento.hidden = !mostrar; elemento.style.display = mostrar ? '' : 'none'; } };
    const campo = (nombre, mostrar) => visible(form.elements[nombre]?.closest('label'), mostrar);
    const categoriaInicial = contexto[tab] || (registro.type && Object.keys(grupos).find(k => grupos[k].includes(registro.type))) || '';
    const selector = document.createElement('label');
    selector.textContent = 'Área del registro *';
    const area = document.createElement('select');
    area.setAttribute('aria-label', 'Área del registro');
    area.required = true;
    area.add(new Option('Seleccionar área', ''));
    Object.keys(grupos).forEach(k => area.add(new Option(k, k)));
    area.value = categoriaInicial;
    selector.append(area);
    tipo.closest('label').before(selector);
    const instrucciones = form.previousElementSibling;
    if (instrucciones) instrucciones.textContent = 'Selecciona el área y el tipo de actividad. Solo se mostrarán los campos correspondientes. Los adjuntos quedan en este navegador.';

    function actualizarOrigen() {
      const esperado = tipo.value === 'Reverso' ? 'Pago' : ['Pago','Nota de crédito'].includes(tipo.value) ? 'Factura' : '';
      if (!esperado) return;
      const previo = origen.value;
      origen.replaceChildren(new Option(cuota.value ? 'Seleccionar documento' : 'Selecciona primero una cuota', ''));
      records.filter(z => z.processId === selected && z.type === esperado && z.installmentId === cuota.value && z.id !== registro.id)
        .sort((a,b) => (a.date || '').localeCompare(b.date || ''))
        .forEach(z => origen.add(new Option(`${z.type} · ${z.detail || 'Sin detalle'} · ${money(z.amount)}`, z.id)));
      if ([...origen.options].some(o => o.value === previo)) origen.value = previo;
    }
    function actualizarCampos() {
      const t = tipo.value;
      const movimiento = ['Factura','Nota de crédito','Pago','Reverso'].includes(t);
      const monto = movimiento || ['Cuota planificada','Costo único','Costo recurrente','Oferta','Adjudicación','Contrato','Orden de compra','Garantía'].includes(t);
      const revision = ['Validación interna','Validación RFI','Validación licitación','Observación RFI','Observación licitación','Contraparte técnica'].includes(t);
      const seguimiento = revision || ['Tarea','Riesgo','Incidencia','Garantía','Hito de implementación','Hito de operación','Entregable de proyecto','Recepción final','Cierre contractual'].includes(t);
      const proveedor = ['Reunión con proveedor','Oferta','Evaluación de proveedor','Contrato','Orden de compra','Recepción','Recepción final','Garantía'].includes(t);
      const evaluacion = ['Oferta','Evaluación','Evaluación de proveedor'].includes(t);
      const version = ['Versión documental','RFI','Bases','Licitación'].includes(t);
      visible(finanzas, monto); finanzas.open = monto;
      campo('installmentId', movimiento); campo('sourceId', movimiento && t !== 'Factura'); campo('amount', monto);
      visible(responsables, seguimiento || proveedor); responsables.open = revision;
      campo('provider', proveedor); campo('responsible', seguimiento); campo('reviewRole', revision); campo('reviewArea', revision); campo('recordStatus', seguimiento); campo('dueDate', seguimiento);
      visible(adicionales, !!t); adicionales.open = version || evaluacion;
      campo('evaluationCriterion', evaluacion); campo('recordedScore', evaluacion);
      campo('documentType', version); campo('documentVersion', version); campo('currentVersion', version); campo('reference', !!t);
      actualizarOrigen();
    }
    function actualizarTipos(conservar) {
      const actual = conservar ? tipo.value : '';
      const disponibles = grupos[area.value] || [];
      tipo.replaceChildren(new Option(area.value ? 'Seleccionar tipo' : 'Selecciona primero un área', ''));
      disponibles.forEach(t => tipo.add(new Option(t, t)));
      if (actual && !disponibles.includes(actual)) tipo.add(new Option(`${actual} (tipo actual)`, actual));
      tipo.value = actual;
      actualizarCampos();
    }
    area.addEventListener('change', () => actualizarTipos(false));
    tipo.addEventListener('change', actualizarCampos);
    cuota.addEventListener('change', actualizarOrigen);
    form.addEventListener('invalid', e => { const panel = e.target.closest('details'); if (panel) panel.open = true; }, true);
    actualizarTipos(true);
  };
})();
