/* Presentación contextual y registro explícito del área elegida. */
(() => {
  window.MOP_TIPOS_SEGUIMIENTO = Object.freeze([
    'RFI','Pregunta RFI','Respuesta RFI','Reunión con proveedor','Requerimiento',
    'Bases','Licitación','Pregunta licitación','Aclaración licitación','Oferta','Evaluación',
    'Evaluación de proveedor','Adjudicación','Contrato','Orden de compra','Recepción',
    'Modificación contractual','Hito de implementación','Hito de operación','Observación de implementación',
    'Acuerdo de proyecto','Entregable de proyecto','Tarea','Riesgo','Incidencia','Garantía',
    'SLA / KPI','Recepción final','Cierre contractual','Aprendizaje para renovación'
  ]);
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
  const areaPorEtapaDocumento = {'Iniciativa':'Documentos','RFI':'RFI','Licitación':'Licitación','Contrato':'Contrato y operación','Implementación':'Implementación','Cierre':'Documentos'};
  const anterior = recordForm;
  recordForm = function (registro = {}) {
    anterior(registro);
    const form = document.querySelector('#recordform');
    if (!form) return;
    const tipo = form.elements.type, cuota = form.elements.installmentId, origen = form.elements.sourceId;
    // IndexedDB no garantiza el orden cronológico de las cuotas.
    const cuotaSeleccionada = cuota.value;
    const cuotasPorId = new Map(records.filter(r => r.processId === selected && r.type === 'Cuota planificada').map(r => [r.id, r]));
    const opcionesCuota = [...cuota.options].filter(opcion => opcion.value).sort((a,b) => {
      const primera = cuotasPorId.get(a.value), segunda = cuotasPorId.get(b.value);
      const fechaA = /^\d{4}-\d{2}-\d{2}$/.test(primera?.date || '') ? primera.date : '9999-99-99';
      const fechaB = /^\d{4}-\d{2}-\d{2}$/.test(segunda?.date || '') ? segunda.date : '9999-99-99';
      return fechaA.localeCompare(fechaB) || a.textContent.localeCompare(b.textContent, 'es', {numeric:true});
    });
    opcionesCuota.forEach(opcion => cuota.append(opcion));
    cuota.value = cuotaSeleccionada;
    const detalles = [...form.querySelectorAll('details')];
    const seccion = titulo => detalles.find(d => d.querySelector('summary')?.textContent.trim() === titulo);
    const finanzas = seccion('Cuota y documento financiero');
    const responsables = seccion('Responsables y revisión');
    const adicionales = seccion('Evaluación y versión documental');
    if (!finanzas || !responsables || !adicionales) return;
    const notaContrato = document.createElement('p');
    notaContrato.className = 'ux-nota';
    notaContrato.textContent = 'Este monto queda en la bitácora del contrato. Para generar cuotas y calcular el plan de pagos, registra también el monto, inicio y duración en Editar proceso → Implementación y contrato.';
    finanzas.append(notaContrato);
    // Una factura antigua puede traer una referencia ajena a su tipo. No la
    // descartamos al abrir el formulario: solo se elimina por decisión explícita.
    if (registro.id && registro.type === 'Factura' && registro.sourceId) {
      if (![...origen.options].some(opcion => opcion.value === registro.sourceId)) {
        origen.add(new Option('Referencia anterior que requiere revisión', registro.sourceId));
      }
      origen.value = registro.sourceId;
      const correccion = document.createElement('label');
      correccion.className = 'ux-revisar-origen-factura';
      const quitar = document.createElement('input');
      quitar.type = 'checkbox';
      correccion.append(quitar, document.createTextNode(' Quitar la referencia de origen no aplicable a esta factura'));
      const nota = document.createElement('small');
      nota.textContent = 'Esta factura conserva una referencia anterior. Márcala solo si deseas quitarla al guardar; no elimina el documento relacionado.';
      correccion.append(nota);
      finanzas.append(correccion);
      quitar.addEventListener('change', () => { origen.value = quitar.checked ? '' : registro.sourceId; });
    }
    const visible = (elemento, mostrar) => { if (elemento) { elemento.hidden = !mostrar; elemento.style.display = mostrar ? '' : 'none'; } };
    const campo = (nombre, mostrar) => visible(form.elements[nombre]?.closest('label'), mostrar);
    const areasConcretas = ['RFI','Licitación','Contrato y operación','Finanzas','Implementación'];
    const areasPorTipo = registro.id && registro.type ? areasConcretas.filter(nombre => grupos[nombre].includes(registro.type)) : [];
    const categoriaInicial = (registro.id && grupos[registro.recordArea] && registro.recordArea) ||
      (registro.id && registro.type === 'Versión documental' && areaPorEtapaDocumento[registro.documentStage]) ||
      (areasPorTipo.length === 1 && areasPorTipo[0]) ||
      contexto[tab] || (registro.type && Object.keys(grupos).find(k => grupos[k].includes(registro.type))) || '';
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
    let asignacionExplicita = !registro.id || Boolean(registro.recordArea);
    if (!asignacionExplicita) {
      const aviso = document.createElement('small');
      aviso.textContent = 'Registro anterior sin área guardada. Cambia el área si deseas asignarla; si no, se conservará sin definir.';
      selector.append(aviso);
    }
    const ambito = document.createElement('input');
    ambito.type = 'hidden'; ambito.name = 'recordArea';
    form.append(ambito);
    const actualizarAmbito = () => {
      const porTipo = {'Validación RFI':'RFI','Observación RFI':'RFI',
        'Validación licitación':'Licitación','Observación licitación':'Licitación'};
      ambito.value = asignacionExplicita ? (area.value === 'Validaciones' ? (porTipo[tipo.value] || area.value) : area.value) : '';
    };
    const instrucciones = form.previousElementSibling;
    if (instrucciones) instrucciones.textContent = 'Selecciona el área y el tipo de actividad. Solo se mostrarán los campos correspondientes. Los adjuntos quedan en este navegador.';

    function actualizarOrigen() {
      const esperado = tipo.value === 'Reverso' ? 'Pago' : ['Pago','Nota de crédito'].includes(tipo.value) ? 'Factura' : '';
      if (!esperado) return;
      const previo = origen.value;
      origen.replaceChildren(new Option(cuota.value ? 'Seleccionar documento' : 'Selecciona primero una cuota', ''));
      records.filter(z => z.processId === selected && z.type === esperado && z.installmentId === cuota.value && z.id !== registro.id &&
        (esperado !== 'Pago' || records.some(f => f.id === z.sourceId && f.type === 'Factura' &&
          f.processId === selected && f.installmentId === z.installmentId)))
        .sort((a,b) => (a.date || '').localeCompare(b.date || ''))
        .forEach(z => origen.add(new Option(`${z.type} · ${z.detail || 'Sin detalle'} · ${money(z.amount)}`, z.id)));
      if ([...origen.options].some(o => o.value === previo)) origen.value = previo;
    }
    function actualizarCampos() {
      const t = tipo.value;
      const movimiento = ['Factura','Nota de crédito','Pago','Reverso'].includes(t);
      const monto = movimiento || ['Cuota planificada','Costo único','Costo recurrente','Oferta','Adjudicación','Contrato','Orden de compra','Garantía'].includes(t);
      const revision = ['Validación interna','Validación RFI','Validación licitación','Observación RFI','Observación licitación','Contraparte técnica'].includes(t);
      const seguimiento = revision || window.MOP_TIPOS_SEGUIMIENTO.includes(t);
      const proveedor = ['Pregunta RFI','Respuesta RFI','Reunión con proveedor','Pregunta licitación','Aclaración licitación','Oferta','Evaluación de proveedor','Contrato','Orden de compra','Recepción','Recepción final','Garantía'].includes(t);
      const evaluacion = ['Oferta','Evaluación','Evaluación de proveedor'].includes(t);
      const version = ['Versión documental','RFI','Bases','Licitación'].includes(t);
      visible(finanzas, monto); finanzas.open = monto;
      visible(notaContrato, t === 'Contrato');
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
    area.addEventListener('change', () => { asignacionExplicita = true; actualizarTipos(false); actualizarAmbito(); });
    tipo.addEventListener('change', () => { actualizarCampos(); actualizarAmbito(); });
    cuota.addEventListener('change', actualizarOrigen);
    form.addEventListener('invalid', e => { const panel = e.target.closest('details'); if (panel) panel.open = true; }, true);
    // Control complementario por documento: sumar pagos netos y notas de crédito
    // de la misma factura, no solo los totales de toda la cuota.
    form.addEventListener('submit', e => {
      const datos = Object.fromEntries(new FormData(form));
      const existentes = records.filter(x => x.processId === selected);
      const dependientes = registro.id ? existentes.filter(x => x.sourceId === registro.id) : [];
      if (registro.id && registro.type === 'Versión documental' && registro.fileContent) {
        const areaOriginal = registro.recordArea || areaPorEtapaDocumento[registro.documentStage] || 'Documentos';
        if (datos.type !== registro.type || (datos.recordArea && datos.recordArea !== areaOriginal)) {
          e.preventDefault(); e.stopImmediatePropagation();
          alert('Esta versión tiene un archivo asociado. Conserva su tipo y etapa; registra una nueva versión si necesitas otra etapa.');
          return;
        }
        const revisiones = existentes.filter(x => x.documentRecordId === registro.id);
        if (revisiones.length && (datos.documentType.trim() !== String(registro.documentType || '').trim() ||
          datos.documentVersion.trim() !== String(registro.documentVersion || '').trim())) {
          e.preventDefault(); e.stopImmediatePropagation();
          alert('Esta versión tiene revisiones vinculadas. Conserva su nombre y versión, o registra una nueva versión.');
          return;
        }
      }
      const movimientosCuota = registro.id && registro.type === 'Cuota planificada' ?
        existentes.filter(x => x.installmentId === registro.id) : [];
      if (movimientosCuota.length && datos.type !== 'Cuota planificada') {
        e.preventDefault(); e.stopImmediatePropagation();
        alert('Esta cuota tiene movimientos vinculados. No se puede cambiar su tipo mientras existan esas relaciones.');
        return;
      }
      if (dependientes.length && (datos.type !== registro.type || datos.installmentId !== (registro.installmentId || ''))) {
        e.preventDefault(); e.stopImmediatePropagation();
        alert('Este registro tiene movimientos vinculados. No se puede cambiar su tipo ni su cuota.');
        return;
      }
      const financieros = ['Factura','Nota de crédito','Pago','Reverso'];
      if (!financieros.includes(datos.type) && !financieros.includes(registro.type)) return;
      const nuevo = {...registro, ...datos, id: registro.id || '__nuevo_movimiento__', processId: selected};
      const simulados = existentes.filter(x => x.id !== registro.id).concat(nuevo);
      const afectadas = new Set();
      function identificarFactura(x, lista) {
        if (!x) return;
        if (x.type === 'Factura') afectadas.add(x.id);
        if (['Pago','Nota de crédito'].includes(x.type) && x.sourceId) afectadas.add(x.sourceId);
        if (x.type === 'Reverso') {
          const pago = lista.find(y => y.id === x.sourceId && y.type === 'Pago');
          if (pago?.sourceId) afectadas.add(pago.sourceId);
        }
      }
      identificarFactura(registro, existentes); identificarFactura(nuevo, simulados);
      for (const id of afectadas) {
        const factura = simulados.find(x => x.id === id && x.type === 'Factura');
        if (!factura) continue; // La validación existente informa referencias ausentes.
        const pagos = simulados.filter(x => x.sourceId === id && x.type === 'Pago');
        const notas = simulados.filter(x => x.sourceId === id && x.type === 'Nota de crédito');
        const ids = new Set(pagos.map(x => x.id));
        const reversos = simulados.filter(x => x.type === 'Reverso' && ids.has(x.sourceId));
        const suma = lista => lista.reduce((total, x) => total + Number(x.amount || 0), 0);
        const aplicado = suma(pagos) - suma(reversos) + suma(notas);
        if (!Number.isSafeInteger(aplicado) || aplicado > Number(factura.amount)) {
          e.preventDefault(); e.stopImmediatePropagation();
          alert('Los pagos netos y notas de crédito asociados superarían el monto de esta factura. Revise los movimientos vinculados.');
          return;
        }
      }
    }, true);
    actualizarTipos(true);
    actualizarAmbito();
  };
})();
