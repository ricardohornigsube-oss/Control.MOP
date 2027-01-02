/* Ayudas de navegación y validación: no modifica registros ni decisiones. */
(() => {
  const anterior = render;
  const crear = (tag, clase, texto) => {
    const nodo = document.createElement(tag);
    if (clase) nodo.className = clase;
    if (texto) nodo.textContent = texto;
    return nodo;
  };
  const generarPlanOriginal = generatePlan;
  generatePlan = async function () {
    const proceso = processes.find(item => item.id === selected);
    const total = Number(proceso?.contractAmount);
    const meses = Number(proceso?.contractMonths);
    if (proceso?.contractStart && Number.isSafeInteger(total) && total > 0 &&
        Number.isInteger(meses) && meses > 0 && meses <= 240 && total < meses) {
      alert('No se pueden generar cuotas con valor cero. Revisa el monto contractual o la duración en meses.');
      return;
    }
    const inicio = fechaBitacora(proceso?.contractStart);
    const termino = fechaBitacora(proceso?.endDate);
    if (inicio && termino && Number.isSafeInteger(total) && total > 0 &&
        Number.isInteger(meses) && meses > 0 && meses <= 240 &&
        !records.some(item => item.processId === proceso.id && item.type === 'Cuota planificada')) {
      const [ano, mes, dia] = inicio.split('-').map(Number);
      const primero = new Date(Date.UTC(ano, mes - 1 + meses - 1, 1));
      const ultimoDia = new Date(Date.UTC(primero.getUTCFullYear(), primero.getUTCMonth() + 1, 0)).getUTCDate();
      const ultima = `${primero.getUTCFullYear()}-${String(primero.getUTCMonth() + 1).padStart(2,'0')}-${String(Math.min(dia, ultimoDia)).padStart(2,'0')}`;
      if (ultima > termino && !confirm(`La última cuota propuesta vence el ${ultima}, después del término contractual informado (${termino}). Esto puede ser válido; revisa las condiciones. ¿Deseas continuar?`)) return;
    }
    return generarPlanOriginal();
  };
  function movimientosConProblemas(id) {
    const propios = records.filter(r => r.processId === id);
    return propios.filter(r => {
      if (!['Factura','Nota de crédito','Pago','Reverso'].includes(r.type)) return false;
      if (r.amount === '' || r.amount == null || !Number.isSafeInteger(Number(r.amount)) || Number(r.amount) <= 0) return true;
      const cuota = propios.find(c => c.id === r.installmentId && c.type === 'Cuota planificada');
      if (!cuota) return true;
      if (r.type === 'Factura') return Boolean(r.sourceId);
      const esperado = r.type === 'Reverso' ? 'Pago' : 'Factura';
      return !propios.some(o => o.id === r.sourceId && o.id !== r.id && o.type === esperado && o.installmentId === cuota.id);
    });
  }
  const estadoPagoOriginal = calculatePaymentStatus;
  calculatePaymentStatus = function (id) {
    const resumen = calculateFinancialSummary(id);
    if (movimientosConProblemas(id).length || resumen.net < 0 || resumen.paid < 0 || resumen.balance < 0)
      return 'Revisar movimientos financieros';
    return estadoPagoOriginal(id);
  };
  function botonEditar(proceso, nombreCampo, texto) {
    const boton = crear('button', '', texto);
    boton.type = 'button';
    boton.addEventListener('click', () => {
      processForm(proceso);
      const campo = document.querySelector('#processform')?.elements[nombreCampo];
      let seccion = campo?.closest('details');
      while (seccion) { seccion.open = true; seccion = seccion.parentElement?.closest('details'); }
      campo?.focus();
    });
    return boton;
  }
  const abrirProceso = processForm;
  processForm = function (proceso = {}) {
    abrirProceso(proceso);
    const form = document.querySelector('#processform');
    const anterior = form?.elements.successor;
    const servicio = form?.elements.serviceKey;
    if (!anterior || !servicio || anterior.tagName === 'SELECT') return;
    const selector = document.createElement('select');
    selector.name = 'successor';
    selector.setAttribute('aria-describedby', 'ux-ayuda-sucesor');
    let seleccionado = anterior.value;
    anterior.replaceWith(selector);
    const ayuda = crear('small', 'ux-ayuda-sucesor');
    ayuda.id = 'ux-ayuda-sucesor';
    ayuda.setAttribute('role', 'status');
    selector.after(ayuda);
    const porId = new Map(processes.map(item => [item.id, item]));
    const formarCiclo = candidato => {
      const origen = String(form.elements.id.value || proceso.id || '').trim();
      const vistos = new Set(origen ? [origen] : []);
      let actual = candidato;
      while (actual) {
        if (vistos.has(actual.id)) return true;
        vistos.add(actual.id);
        actual = actual.successor ? porId.get(actual.successor) : null;
      }
      return false;
    };
    const actualizar = () => {
      const clave = normalizarServicio(servicio.value);
      const id = String(form.elements.id.value || proceso.id || '').trim();
      const candidatos = clave ? processes.filter(item => item.id !== id &&
        normalizarServicio(item.serviceKey) === clave && !formarCiclo(item))
        .sort((a,b) => String(a.name || a.id).localeCompare(String(b.name || b.id), 'es')) : [];
      selector.replaceChildren(new Option('Sin proceso sucesor', ''));
      for (const candidato of candidatos) {
        selector.add(new Option(`${candidato.id} · ${candidato.name || 'Sin nombre'} · ${candidato.stage || 'Sin etapa'}`, candidato.id));
      }
      const incompatible = !!seleccionado && !candidatos.some(item => item.id === seleccionado);
      if (incompatible) selector.add(new Option(`Vínculo anterior: ${seleccionado} · requiere revisión`, seleccionado));
      selector.value = seleccionado || '';
      ayuda.textContent = incompatible ?
        'El vínculo seleccionado no está disponible para este servicio o podría formar un ciclo. Revisa el servicio y el sucesor antes de guardar; no se ha eliminado.' :
        !clave ? 'Primero indica el servicio común para ver sus procesos candidatos.' :
        candidatos.length ? 'Solo se muestran otros procesos del mismo servicio que no forman ciclos.' :
          'No hay otros procesos candidatos de este servicio. Crea o asigna el proceso sucesor y vuelve a seleccionarlo.';
    };
    selector.addEventListener('change', () => { seleccionado = selector.value; actualizar(); });
    servicio.addEventListener('input', () => { seleccionado = selector.value; actualizar(); });
    form.elements.id.addEventListener('input', () => { seleccionado = selector.value; actualizar(); });
    actualizar();
  };
  function compactarPlanificacion(app, proceso) {
    const panel = app.querySelector('[aria-label="Planificación inicial"]');
    const lista = panel?.querySelector('dl');
    if (!lista || panel.querySelector('.ux-plan-detalle')) return;
    const terminos = [...lista.querySelectorAll(':scope > dt')];
    const extendido = crear('details', 'ux-plan-detalle');
    extendido.append(crear('summary', '', 'Ver antecedentes y ruta de compra'));
    const secundarios = crear('dl', 'ux-plan-lista');
    for (const termino of terminos.slice(5)) {
      const detalle = termino.nextElementSibling;
      const grupo = crear('div'); grupo.append(termino);
      if (detalle?.tagName === 'DD') grupo.append(detalle);
      secundarios.append(grupo);
    }
    extendido.append(secundarios);
    while (lista.nextElementSibling) extendido.append(lista.nextElementSibling);
    lista.classList.add('ux-plan-lista');
    for (const termino of [...lista.querySelectorAll(':scope > dt')]) {
      const detalle = termino.nextElementSibling;
      const grupo = crear('div'); termino.before(grupo); grupo.append(termino);
      if (detalle?.tagName === 'DD') grupo.append(detalle);
    }
    panel.append(extendido, botonEditar(proceso, 'purchaseRoute', 'Completar planificación'));
  }
  function ordenarRespaldo(app) {
    const archivo = app.querySelector('#importfile');
    const panel = archivo?.closest('section.panel');
    const fila = archivo?.closest('.row');
    const etiqueta = archivo?.closest('label');
    const exportar = fila?.querySelector('[data-act="export"]');
    const restaurar = fila?.querySelector('[data-act="import"]');
    const recuperar = fila?.querySelector('[data-act="recover"]');
    const previa = fila?.querySelector('#backup-preview');
    const aviso = panel?.querySelector('.notice');
    if (!panel || !fila || !etiqueta || !exportar || !restaurar || !recuperar || !previa || !aviso) return;
    const guardar = crear('div', 'ux-backup-paso');
    guardar.append(crear('h4', '', '1. Guardar una copia'), crear('p', '', 'Descarga el respaldo antes de cambiar de equipo o restaurar datos.'), crear('p', 'ux-nota', 'Incluye procesos, registros, archivos adjuntos guardados en ellos y presupuesto PAC global de este navegador. No incluye archivos externos ni datos de la aplicación conectada de prueba. La copia puede contener información sensible; guárdala en un lugar seguro.'), exportar);
    const importar = crear('div', 'ux-backup-paso');
    importar.append(crear('h4', '', '2. Revisar o restaurar una copia'), aviso);
    importar.append(crear('p', '', 'Selecciona un JSON para ver su contenido. Restaurar reemplaza la información; la opción QA solo agrega ejemplos ficticios compatibles.'));
    const textoEtiqueta = [...etiqueta.childNodes].find(n => n.nodeType === Node.TEXT_NODE);
    if (textoEtiqueta) textoEtiqueta.textContent = 'Seleccionar archivo de respaldo JSON';
    restaurar.textContent = 'Validar y restaurar (reemplaza datos)';
    importar.append(etiqueta);
    const botonQA = fila.querySelector('#qa-aditivo');
    if (botonQA) importar.append(botonQA);
    importar.append(previa, restaurar);
    const opciones = crear('details', 'ux-backup-opciones');
    opciones.append(crear('summary', '', 'Recuperar la copia anterior'),
      crear('p', '', 'Si existe una copia anterior en este navegador, puedes recuperarla tras confirmar el reemplazo.'), recuperar);
    fila.replaceWith(guardar, importar, opciones);
  }
  const etapaSeccion = etapa => {
    if (/RFI/i.test(etapa)) return ['RFI', 'Revisar antecedentes, consultas y validaciones del RFI.'];
    if (/bases|licitación|ofertas|evaluación|adjudicación/i.test(etapa)) return ['Licitación', 'Revisar bases, consultas, ofertas y validaciones de la licitación.'];
    if (/implementación/i.test(etapa)) return ['Libro de implementación', 'Registrar hitos, acuerdos y avances de implementación.'];
    if (/continuidad/i.test(etapa)) return ['Continuidad', 'Revisar el vencimiento y la preparación del proceso sucesor.'];
    if (/contrato|operación|cierre/i.test(etapa)) return ['Contrato y operación', 'Revisar el contrato y el seguimiento de su ejecución.'];
    return ['Resumen', 'Completar la necesidad y definir la próxima acción. El RFI se evalúa según corresponda.'];
  };
  const fechaOrientativa = (fecha, dias) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '') || !Number.isInteger(dias) || dias < 0) return '';
    const d = new Date(fecha + 'T00:00:00Z');
    if (Number.isNaN(d.valueOf()) || d.toISOString().slice(0, 10) !== fecha) return '';
    d.setUTCDate(d.getUTCDate() - dias);
    return d.toLocaleDateString('es-CL', {day:'2-digit', month:'2-digit', year:'numeric', timeZone:'UTC'});
  };
  const tiposAnteriores = {
    RFI:['RFI','Pregunta RFI','Respuesta RFI','Reunión con proveedor','Requerimiento','Validación RFI','Observación RFI','Versión documental','Contraparte técnica'],
    'Licitación':['Bases','Validación interna','Validación licitación','Observación licitación','Licitación','Pregunta licitación','Aclaración licitación','Oferta','Evaluación','Adjudicación','Contraparte técnica'],
    'Contrato y operación':['Contrato','Orden de compra','Recepción','Garantía','SLA / KPI','Incidencia','Modificación contractual','Evaluación de proveedor','Recepción final','Cierre contractual','Tarea']
  };
  const areaPorEtapaDocumento = {'Iniciativa':'Documentos','RFI':'RFI','Licitación':'Licitación','Contrato':'Contrato y operación','Implementación':'Implementación','Cierre':'Documentos'};
  function registrosEtapa(proceso, etapa) {
    return records.filter(r => {
      if (r.processId !== proceso.id) return false;
      const area = r.recordArea || (r.type === 'Versión documental' ? areaPorEtapaDocumento[r.documentStage] : '');
      return area ? area === etapa : tiposAnteriores[etapa].includes(r.type);
    });
  }
  function abrirVersion(documento) {
    if (!documento || documento.processId !== selected) return;
    tab = 'Documentos'; render();
    requestAnimationFrame(() => {
      const destino = [...document.querySelectorAll('#documentos-locales [data-version-id]')].find(e => e.dataset.versionId === documento.id);
      if (destino) { destino.tabIndex = -1; destino.scrollIntoView({block:'start'}); destino.focus({preventScroll:true}); }
      else alert('No fue posible mostrar esta versión. Revisa la sección Documentos.');
    });
  }
  function botonVersion(documento) {
    const boton = crear('button', '', 'Ver archivo y revisiones');
    boton.type = 'button';
    boton.setAttribute('aria-label', `Ver archivo y revisiones: ${documento.documentType || 'Documento'} · versión ${documento.documentVersion || 'sin versión'}`);
    boton.addEventListener('click', () => abrirVersion(documento));
    return boton;
  }
  function integrarEtapa(app, proceso) {
    const titulos = {'RFI':'RFI · Consulta al mercado','Licitación':'Licitación · Seguimiento','Contrato y operación':'Contrato, implementación y operación'};
    const titulo = titulos[tab];
    if (!titulo) return;
    const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === titulo);
    const lista = panel?.querySelector(':scope > ul');
    if (!lista) return;
    if (['RFI','Licitación'].includes(tab) && !panel.querySelector('.ux-editar-identificador')) {
      const rfi = tab === 'RFI';
      const boton = botonEditar(proceso, rfi ? 'rfiId' : 'mp',
        rfi ? (proceso.rfiId ? 'Editar datos del RFI' : 'Completar datos del RFI') :
          (proceso.mp ? 'Editar datos de licitación' : 'Completar datos de licitación'));
      boton.classList.add('ux-editar-identificador');
      panel.querySelector('button[data-act="addrecord"]')?.before(boton);
    }
    if (!panel.querySelector('.ux-ir-cronograma')) {
      const boton = crear('button', 'ux-ir-cronograma', 'Ver plazos del proceso');
      boton.type='button'; boton.dataset.act='tab'; boton.dataset.tab='Cronograma';
      panel.querySelector('button[data-act="addrecord"]')?.after(boton);
    }
    const filas = registrosEtapa(proceso, tab);
    const ids = new Set(filas.map(r => r.id));
    for (const item of [...lista.children]) {
      const id = item.querySelector('[data-act="editrecord"]')?.dataset.id;
      if (id && !ids.has(id)) item.remove();
    }
    const presentes = new Set([...lista.querySelectorAll('[data-act="editrecord"]')].map(b => b.dataset.id));
    if (filas.length) for (const item of [...lista.children]) if (!item.querySelector('[data-act="editrecord"]')) item.remove();
    for (const registro of filas) {
      if (presentes.has(registro.id)) continue;
      const item = crear('li');
      item.append(document.createTextNode(`${registro.type} · ${registro.detail || 'Sin detalle'} · ${registro.date || 'Sin fecha'} `));
      const boton = crear('button', '', 'Abrir registro');
      boton.type = 'button'; boton.dataset.act = 'editrecord'; boton.dataset.id = registro.id;
      item.append(boton); lista.append(item);
    }
    if (!filas.length && !lista.children.length) lista.append(crear('li', '', 'Aún no hay registros para esta etapa.'));
    const ambiguos = ['Versión documental','Contraparte técnica','Validación interna','Tarea','Evaluación de proveedor'];
    for (const item of lista.children) {
      const registro = filas.find(r => r.id === item.querySelector('[data-act="editrecord"]')?.dataset.id);
      if (registro && !registro.recordArea && !areaPorEtapaDocumento[registro.documentStage] && ambiguos.includes(registro.type) && !item.querySelector('.ux-ambito-anterior')) {
        item.append(crear('small', 'ux-ambito-anterior', ' · Registro anterior sin etapa explícita; revisar su ubicación.'));
      }
      if (!registro || item.querySelector('.ux-acciones-etapa')) continue;
      const acciones = crear('span', 'ux-acciones-etapa');
      if (registro.type === 'Versión documental') {
        acciones.append(crear('small', '', `Documento: ${registro.documentType || 'Sin nombre'} · versión ${registro.documentVersion || 'Sin versión'}`));
        if (registro.fileContent) acciones.append(botonVersion(registro));
      }
      if (registro.recordAttachment) {
        try {
          const adjunto = JSON.parse(registro.recordAttachment);
          const contenido = String(adjunto.content || '').match(/^data:[^,]*;base64,([a-z0-9+/=]+)$/i);
          if (contenido) {
            const enlace = crear('a', '', `Descargar adjunto: ${adjunto.name || 'Archivo'}`);
            enlace.href = 'data:application/octet-stream;base64,' + contenido[1];
            enlace.download = adjunto.name || 'archivo';
            acciones.append(enlace);
          } else acciones.append(crear('small', '', 'Adjunto no disponible; revisar.'));
        } catch { acciones.append(crear('small', '', 'Adjunto no disponible; revisar.')); }
      }
      if (acciones.childNodes.length) item.append(acciones);
    }
    if (tab === 'Contrato y operación' && !panel.querySelector('.ux-ir-libro')) {
      const boton = crear('button', 'ux-ir-libro', 'Ver libro de implementación');
      boton.type = 'button'; boton.dataset.act = 'tab'; boton.dataset.tab = 'Libro de implementación'; panel.append(boton);
    }
  }
  function actualizarConteos(app, proceso) {
    const contados = {
      RFI:registrosEtapa(proceso, 'RFI').length,
      'Licitación':registrosEtapa(proceso, 'Licitación').length,
      'Contrato y operación':registrosEtapa(proceso, 'Contrato y operación').length,
      Finanzas:records.filter(r => r.processId === proceso.id && ['Cuota planificada','Factura','Nota de crédito','Pago','Reverso','Costo único','Costo recurrente'].includes(r.type)).length,
      Continuidad:records.filter(r => r.processId === proceso.id && r.type === 'Aprendizaje para renovación').length
    };
    for (const tarjeta of app.querySelectorAll('.guided-card')) {
      const etapa = tarjeta.dataset.tab;
      if (!Object.hasOwn(contados, etapa)) continue;
      const etiquetas = tarjeta.querySelectorAll('small');
      const ultimo = etiquetas[etiquetas.length - 1];
      const n = contados[etapa];
      if (ultimo) ultimo.textContent = etapa === 'Continuidad' ? `${n} aprendizaje${n === 1 ? '' : 's'}` :
        `${n} registro${n === 1 ? '' : 's'}${etapa === 'Contrato y operación' ? ' contractual' + (n === 1 ? '' : 'es') : ''}`;
    }
  }
  function movimientosFinancieros(app, proceso) {
    if (app.querySelector('.ux-movimientos-financieros')) return;
    const tipos = ['Factura','Nota de crédito','Pago','Reverso'];
    const movimientos = records.filter(r => r.processId === proceso.id && tipos.includes(r.type))
      .sort((a,b) => (b.date || '').localeCompare(a.date || ''));
    const panel = crear('section', 'panel ux-movimientos-financieros');
    panel.append(crear('h3', '', 'Movimientos financieros del proceso'),
      crear('p', '', 'Cada movimiento conserva su cuota y documento de origen. Abre un registro para revisar sus antecedentes.'));
    const revisar = [];
    const contenedor = crear('div', 'tablewrap');
    const tabla = crear('table'), cabecera = document.createElement('thead'), tr = document.createElement('tr');
    const nombres = ['Fecha','Tipo','Cuota','Origen','Monto','Acción'];
    nombres.forEach(nombre => tr.append(crear('th', '', nombre)));
    cabecera.append(tr); tabla.append(cabecera);
    const cuerpo = document.createElement('tbody');
    if (!movimientos.length) {
      const fila = document.createElement('tr'), celda = crear('td', '', 'Aún no hay facturas, notas de crédito, pagos o reversos registrados.');
      celda.colSpan = nombres.length; fila.append(celda); cuerpo.append(fila);
    }
    for (const r of movimientos) {
      const fila = document.createElement('tr');
      const cuota = records.find(x => x.processId === proceso.id && x.id === r.installmentId && x.type === 'Cuota planificada');
      const esperado = r.type === 'Reverso' ? 'Pago' : ['Pago','Nota de crédito'].includes(r.type) ? 'Factura' : '';
      const origen = esperado && cuota && records.find(x => x.processId === proceso.id && x.id === r.sourceId &&
        x.id !== r.id && x.type === esperado && x.installmentId === r.installmentId);
      const motivo = !cuota ? 'Falta una cuota válida de este proceso' :
        esperado && !origen ? `Falta una ${esperado.toLocaleLowerCase('es')} de origen válida para esta cuota` :
        r.type === 'Factura' && r.sourceId ? 'La factura tiene un origen inesperado' :
        r.amount === '' || r.amount == null || !Number.isSafeInteger(Number(r.amount)) || Number(r.amount) <= 0 ? 'El monto debe ser un entero en pesos mayor que cero' : '';
      if (motivo) revisar.push({registro:r, motivo});
      fila.append(crear('td', '', r.date || 'Sin fecha'), crear('td', '', `${r.type} · ${r.detail || 'Sin detalle'}`));
      const celdaCuota = document.createElement('td');
      celdaCuota.append(crear('span', '', cuota ? cuota.detail || 'Cuota sin detalle' : 'Sin cuota válida; revisar'));
      if (cuota) {
        const boton = crear('button', 'ux-relacion', 'Ver cuota');
        boton.type = 'button'; boton.dataset.act = 'editrecord'; boton.dataset.id = cuota.id;
        boton.setAttribute('aria-label', `Ver cuota: ${cuota.detail || 'sin detalle'}`);
        celdaCuota.append(boton);
      }
      const celdaOrigen = document.createElement('td');
      const descripcionOrigen = origen ? `${origen.type} · ${origen.detail || 'Sin detalle'}` :
        r.type === 'Factura' ? (r.sourceId ? 'Origen inesperado; revisar' : 'No corresponde') :
          r.sourceId ? 'Origen no válido para este proceso y cuota; revisar' : 'Sin origen; revisar';
      celdaOrigen.append(crear('span', '', descripcionOrigen));
      if (origen) {
        const boton = crear('button', 'ux-relacion', `Ver ${origen.type.toLocaleLowerCase('es')} de origen`);
        boton.type = 'button'; boton.dataset.act = 'editrecord'; boton.dataset.id = origen.id;
        boton.setAttribute('aria-label', `Ver ${origen.type.toLocaleLowerCase('es')} de origen: ${origen.detail || 'sin detalle'}`);
        celdaOrigen.append(boton);
      }
      fila.append(celdaCuota, celdaOrigen, crear('td', '', money(r.amount)));
      const accion = document.createElement('td'), boton = crear('button', '', 'Ver / editar movimiento');
      boton.type = 'button'; boton.dataset.act = 'editrecord'; boton.dataset.id = r.id;
      accion.append(boton); fila.append(accion); cuerpo.append(fila);
    }
    tabla.append(cuerpo); contenedor.append(tabla);
    const resumen = crear('div', 'ux-revision-movimientos');
    resumen.setAttribute('aria-label', 'Relaciones financieras por revisar');
    if (revisar.length) {
      resumen.append(crear('strong', '', `${revisar.length} movimiento${revisar.length === 1 ? '' : 's'} por revisar`),
        crear('p', '', 'Abre cada registro para revisar su monto, cuota y documento de origen. No se corrigen automáticamente.'));
      const lista = crear('ul');
      for (const {registro, motivo} of revisar) {
        const item = crear('li');
        item.append(crear('span', '', `${registro.type} · ${registro.detail || 'Sin detalle'}: ${motivo}. `));
        const boton = crear('button', '', 'Revisar movimiento');
        boton.type = 'button'; boton.dataset.act = 'editrecord'; boton.dataset.id = registro.id;
        boton.setAttribute('aria-label', `Revisar movimiento: ${registro.detail || 'sin detalle'}`);
        item.append(boton); lista.append(item);
      }
      resumen.append(lista);
    } else resumen.append(crear('p', '', movimientos.length ?
      'No se detectaron vínculos faltantes en los movimientos mostrados. Revisa también los montos y antecedentes.' :
      'No hay movimientos para revisar todavía.'));
    resumen.append(crear('p', 'ux-nota', 'Esta revisión no acredita pagos oficiales ni conciliación financiera.'));
    panel.append(resumen, contenedor);
    const plan = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Plan de pagos por cuota');
    if (plan) plan.after(panel);
  }
  function rutaExpediente(app, proceso) {
    const panel = crear('section', 'panel ux-ruta-expediente');
    panel.setAttribute('aria-label', 'Relación de los antecedentes del proceso');
    panel.append(crear('h3', '', 'Del servicio al control financiero'),
      crear('p', '', 'Consulta los antecedentes de este expediente en cada etapa. Los datos indicados no verifican actuaciones oficiales.'));
    const lista = crear('ol', 'ux-ruta-lista');
    const pasos = [
      ['Servicio', proceso.serviceKey || 'Servicio común sin indicar', 'Resumen'],
      ['Consulta al mercado / RFI', proceso.rfiId ? `ID: ${proceso.rfiId}` : 'Sin ID registrado; puede no corresponder', 'RFI'],
      ['Licitación', proceso.mp ? `ID: ${proceso.mp}` : 'Sin ID registrado; puede no corresponder', 'Licitación'],
      ['Contrato y operación', Number(proceso.contractAmount) > 0 ? `Monto informado: ${money(proceso.contractAmount)}` : 'Monto contractual sin informar', 'Contrato y operación'],
      ['Cuotas y movimientos', 'Revisa cuotas, facturas y pagos de este expediente', 'Finanzas']
    ];
    for (const [titulo, detalle, destino] of pasos) {
      const item = crear('li');
      item.append(crear('strong', '', titulo), crear('span', '', detalle));
      if (destino !== tab) {
        const boton = crear('button', '', `Ir a ${destino}`);
        boton.type = 'button'; boton.dataset.act = 'tab'; boton.dataset.tab = destino;
        item.append(boton);
      }
      lista.append(item);
    }
    panel.append(lista);
    const referencia = tab === 'Finanzas' ? app.querySelector('.ux-movimientos-financieros') : app.querySelector('.ux-proximo-paso');
    if (referencia) referencia.before(panel);
  }
  function revisarPlanFinanciero(panel, proceso) {
    const cuotas = records.filter(r => r.processId === proceso.id && r.type === 'Cuota planificada');
    const montoValido = valor => valor !== '' && valor != null && Number.isSafeInteger(Number(valor)) && Number(valor) >= 0;
    const contrato = montoValido(proceso.contractAmount) && Number(proceso.contractAmount) > 0 ? Number(proceso.contractAmount) : null;
    const incompletas = cuotas.filter(c => !montoValido(c.amount));
    const suma = incompletas.length ? null : cuotas.reduce((total, cuota) => total + Number(cuota.amount), 0);
    const seccion = crear('div', 'ux-revision-plan');
    seccion.setAttribute('aria-label', 'Revisión del plan de pagos');
    seccion.append(crear('strong', '', 'Revisión rápida del plan'));
    const lista = crear('ul');
    lista.append(crear('li', '', contrato === null ? 'Falta informar un monto contractual mayor que cero.' : `Monto contractual informado: ${money(contrato)}.`));
    if (!cuotas.length) lista.append(crear('li', '', 'Aún no hay cuotas planificadas para este proceso.'));
    else if (suma === null || !Number.isSafeInteger(suma)) lista.append(crear('li', '', `Hay ${cuotas.length} cuota(s); revisa sus montos antes de comparar con el contrato.`));
    else {
      lista.append(crear('li', '', `Cuotas planificadas: ${cuotas.length} · total ${money(suma)}.`));
      if (contrato !== null) lista.append(crear('li', '', suma === contrato ? 'El total de las cuotas coincide con el monto contractual informado.' : `El total de cuotas ${suma < contrato ? 'es menor' : 'supera'} al contrato en ${money(Math.abs(contrato - suma))}; revisa la planificación.`));
    }
    const sinFecha = cuotas.filter(c => !c.date).length;
    if (sinFecha) lista.append(crear('li', '', `${sinFecha} cuota(s) sin fecha; revisa cuándo corresponde cada pago.`));
    const fechasInvalidas = cuotas.filter(c => c.date && !fechaBitacora(c.date)).length;
    if (fechasInvalidas) lista.append(crear('li', '', `${fechasInvalidas} cuota(s) tienen fecha inválida; corrígelas antes de usar el cronograma.`));
    const cuotasEnCero = cuotas.filter(c => montoValido(c.amount) && Number(c.amount) === 0).length;
    if (cuotasEnCero) lista.append(crear('li', '', `${cuotasEnCero} cuota(s) tienen monto cero; verifica si corresponde antes de continuar.`));
    const fin = fechaBitacora(proceso.endDate);
    const posteriores = fin ? cuotas.filter(c => fechaBitacora(c.date) && c.date > fin).length : 0;
    if (posteriores) lista.append(crear('li', '', `${posteriores} cuota(s) tienen fecha posterior al término contractual informado. Revisa las condiciones de pago; esto puede ser válido.`));
    seccion.append(lista, crear('p', 'ux-nota', 'Comparación orientativa de registros internos; no confirma presupuesto disponible ni pagos efectuados.'));
    panel.append(seccion);
  }
  function documentosImplementacion(app, proceso) {
    if (app.querySelector('.ux-docs-implementacion')) return;
    const documentos = records.filter(r => r.processId === proceso.id && r.type === 'Versión documental' &&
      (r.recordArea ? r.recordArea === 'Implementación' : r.documentStage === 'Implementación'));
    const panel = crear('section', 'panel ux-docs-implementacion');
    panel.append(crear('h3', '', 'Documentos de implementación'),
      crear('p', '', 'Versiones asociadas a esta etapa del proceso. Las descargas y revisiones están en Documentos.'));
    if (!documentos.length) panel.append(crear('p', '', 'No hay versiones asociadas a implementación.'));
    const lista = document.createElement('ul');
    for (const documento of documentos) {
      const item = document.createElement('li');
      item.append(document.createTextNode(`${documento.documentType || 'Documento'} · versión ${documento.documentVersion || 'Sin versión'} `));
      const abrir = crear('button', '', 'Ver registro documental');
      abrir.type = 'button'; abrir.dataset.act = 'editrecord'; abrir.dataset.id = documento.id;
      item.append(abrir);
      if (documento.fileContent) item.append(botonVersion(documento));
      lista.append(item);
    }
    if (documentos.length) panel.append(lista);
    const ir = crear('button', '', 'Ir a documentos y versiones');
    ir.type = 'button'; ir.dataset.act = 'tab'; ir.dataset.tab = 'Documentos'; panel.append(ir); app.append(panel);
  }
  function aprendizajesAnteriores(app, proceso) {
    const servicio = normalizarServicio(proceso.serviceKey);
    if (!servicio) return;
    const anteriores = processes.filter(p => p.id !== proceso.id && p.successor === proceso.id &&
      normalizarServicio(p.serviceKey) === servicio);
    if (!anteriores.length) return;
    const panel = crear('section', 'panel ux-aprendizajes-anteriores');
    panel.setAttribute('aria-label', 'Aprendizajes de procesos anteriores');
    panel.append(crear('h3', '', 'Antecedentes para esta renovación'),
      crear('p', '', 'Aprendizajes registrados en expedientes anteriores de este servicio. Consúltalos antes de preparar el RFI; no se copian ni constituyen una aprobación.'));
    for (const anterior of anteriores) {
      const lecciones = records.filter(r => r.processId === anterior.id && r.type === 'Aprendizaje para renovación')
        .sort((a,b) => (b.date || '').localeCompare(a.date || ''));
      const detalle = crear('details');
      detalle.append(crear('summary', '', `${anterior.id} · ${anterior.name || 'Sin nombre'} · ${lecciones.length} aprendizaje${lecciones.length === 1 ? '' : 's'}`));
      if (!lecciones.length) detalle.append(crear('p', '', 'No se han registrado aprendizajes en este expediente.'));
      else {
        const lista = crear('ul');
        for (const leccion of lecciones) lista.append(crear('li', '', `${leccion.date || 'Sin fecha'} · ${leccion.detail || 'Sin detalle'} · ${leccion.responsible || 'Sin responsable'}`));
        detalle.append(lista);
      }
      const abrir = crear('button', '', 'Abrir libro del proceso anterior');
      abrir.type = 'button'; abrir.setAttribute('aria-label', `Abrir libro del proceso anterior ${anterior.id}`);
      abrir.addEventListener('click', () => { vistaOrigen = view; selected = anterior.id; tab = 'Libro de implementación'; render(); document.querySelector('#main')?.focus(); });
      detalle.append(abrir); panel.append(detalle);
    }
    app.append(panel);
  }
  function revisionesDocumentales(app, proceso) {
    if (app.querySelector('.ux-revisiones-documentales')) return;
    const revisiones = records.filter(r => r.processId === proceso.id && r.documentRecordId);
    const panel = crear('section', 'panel ux-revisiones-documentales');
    panel.append(crear('h3', '', 'Revisiones de versiones documentales'),
      crear('p', '', 'Comentarios declarados sobre una versión concreta. No acreditan identidad, facultades ni aprobación oficial y no sustituyen las validaciones internas de arriba.'));
    const contenedor = crear('div', 'tablewrap'), tabla = document.createElement('table');
    const cabecera = document.createElement('thead'), filaCabecera = document.createElement('tr');
    ['Documento / versión','Etapa','Persona / área','Decisión','Comentario','Fecha','Acción'].forEach(t => filaCabecera.append(crear('th', '', t)));
    cabecera.append(filaCabecera); tabla.append(cabecera);
    const cuerpo = document.createElement('tbody');
    if (!revisiones.length) {
      const fila = document.createElement('tr'), celda = crear('td', '', 'Aún no hay revisiones asociadas a versiones de este proceso.');
      celda.colSpan = 7; fila.append(celda); cuerpo.append(fila);
    }
    for (const revision of revisiones) {
      const documento = records.find(d => d.id === revision.documentRecordId && d.processId === proceso.id && d.type === 'Versión documental');
      const fila = document.createElement('tr');
      const nombre = documento ? `${documento.documentType || 'Documento'} · versión ${documento.documentVersion || 'Sin versión'}` : 'Versión no disponible; revisar';
      const etapa = documento?.documentStage || documento?.recordArea || 'Sin etapa indicada';
      [nombre, etapa, `${revision.responsible || 'Sin persona'} · ${revision.reviewArea || 'Sin área'}`,
        revision.recordStatus || 'Sin decisión', revision.detail || 'Sin comentario', revision.date || 'Sin fecha'].forEach(valor => fila.append(crear('td', '', valor)));
      const accion = document.createElement('td');
      if (documento?.fileContent) {
        const boton = crear('button', '', 'Ver versión');
        boton.type = 'button'; boton.setAttribute('aria-label', `Ver versión: ${nombre}`);
        boton.addEventListener('click', () => abrirVersion(documento));
        accion.append(boton);
      } else if (documento) {
        const boton = crear('button', '', 'Ver registro documental');
        boton.type = 'button'; boton.dataset.act = 'editrecord'; boton.dataset.id = documento.id; accion.append(boton);
      } else accion.append(crear('span', '', 'Sin versión vinculada'));
      fila.append(accion); cuerpo.append(fila);
    }
    tabla.append(cuerpo); contenedor.append(tabla); panel.append(contenedor); app.append(panel);
  }
  let filtroValidaciones = {proceso:'', valor:'todas'};
  function orientarValidaciones(app, proceso) {
    const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Validaciones internas');
    const tabla = panel?.querySelector('table');
    const existente = panel?.querySelector('button[data-act="addrecord"]');
    if (!panel || !tabla || !existente || panel.querySelector('.ux-validaciones-guia')) return;
    const validaciones = records.filter(r => r.processId === proceso.id && ['Validación RFI','Validación licitación'].includes(r.type));
    const porId = new Map(validaciones.map(r => [r.id, r]));
    const guia = crear('div', 'ux-validaciones-guia');
    guia.append(crear('strong', '', 'Qué revisar antes de continuar'));
    guia.append(crear('p', 'ux-nota', 'Este resumen aplica las reglas internas actuales solo a los registros ingresados. No verifica identidad, facultades ni requisitos institucionales.'));
    const secciones = crear('div', 'ux-validaciones-resumen');
    for (const [tipo, titulo] of [['Validación RFI','RFI'],['Validación licitación','Licitación']]) {
      const filas = validaciones.filter(r=>r.type === tipo);
      const aprobadas = filas.filter(r=>r.recordStatus === 'Aprobado').length;
      const tarjeta = crear('div', 'ux-validaciones-tarjeta');
      tarjeta.append(crear('strong', '', titulo));
      tarjeta.append(crear('p', '', filas.length ? `${aprobadas} de ${filas.length} ${filas.length === 1 ? 'validación registrada está marcada como aprobada' : 'validaciones registradas están marcadas como aprobadas'}.` : 'Aún no hay validaciones registradas.'));
      if (tipo === 'Validación licitación') {
        for (const area of ['Abastecimiento','Jurídica']) {
          const coincidencias = filas.filter(r=>String(r.reviewArea || '').trim().toLocaleLowerCase('es') === area.toLocaleLowerCase('es'));
          const texto = !coincidencias.length ? 'Sin registrar con ese nombre' :
            coincidencias.every(r=>r.recordStatus === 'Aprobado') ? 'Registros de esta área marcados como aprobados' : 'Tiene registros no aprobados';
          tarjeta.append(crear('p', '', `${area}: ${texto}.`));
        }
        if (filas.some(r=>String(r.reviewArea || '').trim().toLocaleLowerCase('es') === 'juridica'))
          tarjeta.append(crear('p', 'ux-nota', 'Para el control actual, selecciona «Jurídica» con tilde en el área.'));
        tarjeta.append(crear('p', 'ux-nota', 'La revisión técnica y las facultades de cada persona requieren definición institucional; este resumen no las verifica.'));
      }
      secciones.append(tarjeta);
    }
    guia.append(secciones); panel.querySelector('h3').after(guia);
    existente.textContent = '+ Registrar validación RFI';
    const licitacion = crear('button', 'ux-validacion-accion', '+ Registrar validación de licitación');
    licitacion.type = 'button'; licitacion.addEventListener('click', () => recordForm({type:'Validación licitación'}));
    existente.after(licitacion);
    if (filtroValidaciones.proceso !== proceso.id) filtroValidaciones = {proceso:proceso.id, valor:'todas'};
    const controles = crear('div', 'ux-filtro-validaciones');
    const etiqueta = crear('label');
    etiqueta.append(crear('span', '', 'Mostrar validaciones'));
    const selector = document.createElement('select');
    for (const [valor,texto] of [['todas','Todas'],['rfi','Solo RFI'],['licitacion','Solo licitación'],['revisar','No aprobadas'],['aprobadas','Marcadas como aprobadas']])
      selector.add(new Option(texto, valor));
    selector.value = filtroValidaciones.valor; etiqueta.append(selector); controles.append(etiqueta);
    const estado = crear('p', 'ux-nota'); estado.setAttribute('role', 'status'); controles.append(estado);
    const contenedor = tabla.closest('.tablewrap'); contenedor?.classList.add('ux-validaciones-tabla');
    contenedor?.before(controles);
    const actualizar = () => {
      const filas = [...tabla.querySelectorAll('tbody tr')].filter(f=>f.querySelector('[data-act="editrecord"]'));
      let mostradas = 0;
      for (const fila of filas) {
        const id = fila.querySelector('[data-act="editrecord"]').dataset.id;
        const registro = porId.get(id);
        const valor = selector.value;
        const coincide = !!registro && (valor === 'todas' || (valor === 'rfi' && registro.type === 'Validación RFI') ||
          (valor === 'licitacion' && registro.type === 'Validación licitación') ||
          (valor === 'revisar' && registro.recordStatus !== 'Aprobado') ||
          (valor === 'aprobadas' && registro.recordStatus === 'Aprobado'));
        fila.hidden = !coincide;
        if (coincide) mostradas++;
      }
      estado.textContent = `Mostrando ${mostradas} de ${filas.length} validaciones de este proceso.`;
      filtroValidaciones = {proceso:proceso.id, valor:selector.value};
    };
    selector.addEventListener('change', actualizar);
    actualizar();
  }
  const filtrosBitacora = new Map();
  const normalizarBusquedaBitacora = valor => String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  const fechaBitacora = valor => {
    const fecha = String(valor || '');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return '';
    const analizada = new Date(fecha + 'T00:00:00Z');
    return !Number.isNaN(analizada.valueOf()) && analizada.toISOString().slice(0,10) === fecha ? fecha : '';
  };
  function areaBitacora(registro, porId) {
    if (registro.recordArea) return {area:registro.recordArea, origen:'registrada'};
    const documento = registro.documentRecordId && porId.get(registro.documentRecordId);
    const etapaDocumento = registro.documentStage || (documento?.type === 'Versión documental' ? documento.documentStage : '');
    const areaDocumento = areaPorEtapaDocumento[etapaDocumento];
    if (areaDocumento) return {area:areaDocumento, origen:'etapa documental'};
    const tipos = {
      RFI:['RFI','Pregunta RFI','Respuesta RFI','Validación RFI','Observación RFI'],
      'Licitación':['Bases','Licitación','Pregunta licitación','Aclaración licitación','Oferta','Evaluación','Adjudicación','Validación licitación','Observación licitación'],
      'Contrato y operación':['Contrato','Orden de compra','Recepción','Garantía','SLA / KPI','Modificación contractual','Recepción final','Cierre contractual'],
      Implementación:['Hito de implementación','Observación de implementación','Acuerdo de proyecto','Entregable de proyecto'],
      Operación:['Hito de operación'],
      Continuidad:['Aprendizaje para renovación'],
      Finanzas:['Cuota planificada','Factura','Nota de crédito','Pago','Reverso','Costo único','Costo recurrente']
    };
    const coincidencia = Object.entries(tipos).find(([, nombres]) => nombres.includes(registro.type));
    return coincidencia ? {area:coincidencia[0], origen:'inferida del tipo'} : {area:'Sin etapa indicada', origen:'sin definir'};
  }
  const baseCronograma = ['Tarea','Hito de implementación','Hito de operación','Entregable de proyecto','Validación RFI','Validación licitación'];
  const basePendientes = ['Tarea','Validación RFI','Validación licitación','Garantía','Hito de implementación','Entregable de proyecto'];
  function requiereSeguimiento(registro, base) {
    return base.includes(registro.type) ||
      ((window.MOP_TIPOS_SEGUIMIENTO || []).includes(registro.type) && !!String(registro.dueDate || '').trim());
  }
  function descripcionPlazo(registro) {
    if (['Completado','Aprobado'].includes(registro.recordStatus)) return 'Cerrado';
    if (!registro.dueDate) return 'Sin vencimiento';
    if (!fechaBitacora(registro.dueDate)) return 'Fecha de vencimiento inválida; revisar';
    return deadlineLabel(registro);
  }
  function integrarCronograma(app, proceso) {
    const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Cronograma y tareas');
    const cuerpo = panel?.querySelector('tbody');
    if (!panel || !cuerpo) return;
    const delProceso = records.filter(r => r.processId === proceso.id);
    const porId = new Map(delProceso.map(r => [r.id, r]));
    const actividades = delProceso.filter(r => requiereSeguimiento(r, baseCronograma))
      .sort((a,b) => (fechaBitacora(a.dueDate) || '9999').localeCompare(fechaBitacora(b.dueDate) || '9999'));
    cuerpo.replaceChildren();
    if (!actividades.length) {
      const fila = document.createElement('tr'), celda = crear('td', '', 'No hay actividades con seguimiento registradas.');
      celda.colSpan=7; fila.append(celda); cuerpo.append(fila);
    }
    for (const r of actividades) {
      const fila=document.createElement('tr'), tipo=crear('td', '', r.type || 'Sin tipo'), estado=crear('td', '', r.recordStatus || 'Sin estado');
      const area=areaBitacora(r, porId);
      tipo.append(crear('small', '', area.origen === 'inferida del tipo' ? `Etapa sugerida: ${area.area}` : `Etapa: ${area.area}`));
      estado.append(crear('small', '', descripcionPlazo(r)));
      fila.append(crear('td', '', r.detail || 'Sin detalle'), tipo, crear('td', '', r.responsible || 'Sin asignar'),
        crear('td', '', r.date || '—'), crear('td', '', r.dueDate || '—'), estado);
      const accion=document.createElement('td'), boton=crear('button', '', 'Abrir');
      boton.type='button';boton.dataset.act='editrecord';boton.dataset.id=r.id;accion.append(boton);fila.append(accion);cuerpo.append(fila);
    }
    const texto=panel.querySelector('.section-title .muted');
    if (texto) texto.textContent='Tareas, hitos y otras actividades con vencimiento de este proceso. Los plazos son datos registrados manualmente.';
  }
  function integrarPendientes(app) {
    const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Pendientes y vencimientos');
    const cuerpo=panel?.querySelector('tbody');
    if (!panel || !cuerpo) return;
    const cartera=filtered(), procesosPorId=new Map(cartera.map(p=>[p.id,p]));
    const pendientes=records.filter(r=>procesosPorId.has(r.processId) && requiereSeguimiento(r,basePendientes) &&
      !['Completado','Aprobado'].includes(r.recordStatus))
      .sort((a,b)=>(fechaBitacora(a.dueDate)||'9999').localeCompare(fechaBitacora(b.dueDate)||'9999'));
    const conteo=panel.querySelector('.count-badge');if(conteo)conteo.textContent=`${pendientes.length} pendiente${pendientes.length===1?'':'s'}`;
    const texto=panel.querySelector('.section-title .muted');
    if(texto)texto.textContent='Registros no marcados como aprobados ni completados: tareas y revisiones, además de otras actividades con vencimiento indicado en la cartera filtrada.';
    cuerpo.replaceChildren();
    if(!pendientes.length){const fila=document.createElement('tr'),celda=crear('td','','No hay pendientes registrados para estos filtros.');celda.colSpan=5;fila.append(celda);cuerpo.append(fila)}
    for(const r of pendientes.slice(0,12)){
      const proceso=procesosPorId.get(r.processId),fila=document.createElement('tr');
      const actividad=document.createElement('td');actividad.append(crear('strong','',r.detail || 'Sin detalle'),crear('small','',`${r.type} · ${r.recordStatus || 'Sin estado'}`));
      const expediente=crear('td','',proceso.name || r.processId);expediente.append(crear('small','',r.processId));
      const plazo=crear('td','',descripcionPlazo(r));plazo.append(crear('small','',r.dueDate || 'Fecha pendiente'));
      const accion=document.createElement('td');
      const revisar=crear('button','','Revisar actividad');revisar.type='button';
      revisar.setAttribute('aria-label',`Revisar actividad: ${r.detail || 'Sin detalle'} · ${r.processId}`);
      revisar.addEventListener('click',()=>{
        const actual=processes.find(x=>x.id===r.processId), registro=records.find(x=>x.id===r.id && x.processId===r.processId);
        if(!actual || !registro){alert('La actividad ya no está disponible. Actualiza la vista.');return}
        vistaOrigen=view;selected=actual.id;tab='Cronograma';render();recordForm(registro);
      });
      const abrir=crear('button','','Abrir proceso');abrir.type='button';abrir.dataset.act='open';abrir.dataset.id=r.processId;
      abrir.setAttribute('aria-label',`Abrir proceso: ${proceso.name || r.processId} · ${r.processId}`);
      accion.append(revisar,abrir);
      fila.append(actividad,expediente,crear('td','',r.responsible || 'Sin responsable'),plazo,accion);cuerpo.append(fila);
    }
    for(const anterior of [...panel.querySelectorAll(':scope > p.muted')]) if(anterior.textContent.startsWith('Se muestran los primeros'))anterior.remove();
    if(pendientes.length>12)panel.append(crear('p','muted', 'Se muestran las primeras 12 actividades, ordenadas por vencimiento.'));
  }
  function orientarBitacora(app, proceso) {
    const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Bitácora completa del expediente');
    const tabla = panel?.querySelector('table'), contenedor = tabla?.closest('.tablewrap');
    if (!panel || !tabla || !contenedor || panel.querySelector('.ux-filtro-bitacora')) return;
    const registros = records.filter(r => r.processId === proceso.id);
    const porId = new Map(registros.map(r => [r.id, r]));
    const filas = [...tabla.querySelectorAll('tbody tr')].map(fila => {
      const id = fila.querySelector('[data-act="editrecord"]')?.dataset.id;
      const registro = porId.get(id);
      return registro ? {fila, registro, etapa:areaBitacora(registro, porId)} : null;
    }).filter(Boolean);
    for (const {fila, etapa, registro} of filas) {
      const etiqueta = crear('small', 'ux-etapa-bitacora', etapa.origen === 'inferida del tipo' ?
        `Etapa sugerida por tipo: ${etapa.area}` : etapa.origen === 'sin definir' ?
          'Etapa sin definir' : `Etapa: ${etapa.area}`);
      fila.cells[1]?.append(etiqueta);
      if (registro.date && !fechaBitacora(registro.date))
        fila.cells[0]?.append(crear('small', 'ux-etapa-bitacora', 'Fecha no válida; revisar'));
    }
    const estado = filtrosBitacora.get(proceso.id) || {etapa:'', texto:'', desde:'', hasta:''};
    const controles = crear('div', 'ux-filtro-bitacora');
    controles.append(crear('strong', '', 'Encontrar registros de este proceso'));
    const campos = crear('div', 'ux-bitacora-campos');
    const etiquetaEtapa = crear('label'); etiquetaEtapa.append(crear('span', '', 'Etapa'));
    const etapa = document.createElement('select'); etapa.name='ux-etapa-bitacora';
    etapa.add(new Option('Todas las etapas', ''));
    for (const valor of [...new Set(filas.map(x=>x.etapa.area))].sort((a,b)=>a.localeCompare(b,'es')))
      etapa.add(new Option(valor, valor));
    etapa.value = estado.etapa;
    etiquetaEtapa.append(etapa); campos.append(etiquetaEtapa);
    const etiquetaTexto = crear('label'); etiquetaTexto.append(crear('span', '', 'Buscar en la bitácora'));
    const texto = document.createElement('input'); texto.type='search'; texto.placeholder='Actividad, persona o referencia';
    texto.value=estado.texto; etiquetaTexto.append(texto); campos.append(etiquetaTexto); controles.append(campos);
    const fechas = document.createElement('details'); fechas.className='ux-bitacora-fechas';
    fechas.append(crear('summary', '', 'Filtrar por fechas · opcional'));
    const camposFecha = crear('div', 'ux-bitacora-campos');
    const crearFecha = (nombre, valor) => {
      const etiqueta=crear('label'); etiqueta.append(crear('span', '', nombre));
      const input=document.createElement('input'); input.type='date'; input.value=valor;
      etiqueta.append(input); camposFecha.append(etiqueta); return input;
    };
    const desde=crearFecha('Desde', estado.desde), hasta=crearFecha('Hasta', estado.hasta);
    fechas.append(camposFecha, crear('p', 'ux-nota', 'Con un rango de fechas se excluyen los registros sin fecha válida.'));
    fechas.open=!!(estado.desde || estado.hasta); controles.append(fechas);
    const acciones=crear('div', 'ux-bitacora-acciones'), limpiar=crear('button', '', 'Limpiar filtros de bitácora');
    limpiar.type='button'; acciones.append(limpiar);
    const resumen=crear('p', 'ux-nota'); resumen.setAttribute('role','status'); acciones.append(resumen); controles.append(acciones);
    contenedor.classList.add('ux-bitacora-tabla'); contenedor.before(controles);
    const actualizar = () => {
      filtrosBitacora.set(proceso.id, {etapa:etapa.value, texto:texto.value, desde:desde.value, hasta:hasta.value});
      const rangoInvalido=!!(desde.value && hasta.value && desde.value > hasta.value);
      const termino=normalizarBusquedaBitacora(texto.value.trim());
      let visibles=0;
      for (const item of filas) {
        const r=item.registro;
        const buscable=normalizarBusquedaBitacora([r.type,r.detail,r.reference,r.responsible,r.reviewArea].join(' '));
        const fecha=fechaBitacora(r.date);
        const coincideFecha=(!desde.value && !hasta.value) || (!!fecha && (!desde.value || fecha>=desde.value) && (!hasta.value || fecha<=hasta.value));
        const coincide=!rangoInvalido && (!etapa.value || item.etapa.area===etapa.value) && (!termino || buscable.includes(termino)) && coincideFecha;
        item.fila.hidden=!coincide;
        if (coincide) visibles++;
      }
      resumen.textContent=rangoInvalido ? 'La fecha «Desde» no puede ser posterior a «Hasta».' :
        `Mostrando ${visibles} de ${filas.length} ${filas.length === 1 ? 'registro' : 'registros'} de este proceso.`;
    };
    for (const control of [etapa,texto,desde,hasta]) control.addEventListener(control === texto ? 'input' : 'change', actualizar);
    limpiar.addEventListener('click', () => {etapa.value='';texto.value='';desde.value='';hasta.value='';fechas.open=false;actualizar();texto.focus()});
    actualizar();
  }
  function mejorarTablas() {
    document.querySelectorAll('#app .tablewrap').forEach(contenedor => {
      if (!contenedor.querySelector('table')) return;
      const titulo = contenedor.closest('section')?.querySelector('h2,h3')?.textContent.trim() || 'datos';
      const filas = contenedor.querySelectorAll('tbody tr');
      const sinDatos = filas.length === 1 && filas[0].cells.length === 1 && filas[0].cells[0].colSpan > 1;
      const encabezados = [...contenedor.querySelectorAll('thead th')].map(x => x.textContent.trim());
      const carteraMovil = !selected && view === 'Cartera' && !sinDatos &&
        encabezados.join('|') === 'Servicio / proceso|Etapa actual|Responsable|Próxima acción|Presupuesto|Acción' &&
        [...filas].every(fila => fila.cells.length === encabezados.length);
      const reporteMovil = !selected && view === 'Reportes' && !sinDatos &&
        encabezados.join('|') === 'Servicio|ID proceso|Proceso|Etapa|Responsable|ID RFI|ID licitación|Término|Facturado neto|Pagado neto|Saldo facturado|Expediente' &&
        [...filas].every(fila => fila.cells.length === encabezados.length);
      const movimientosMovil = !!selected && view !== 'Reportes' && tab === 'Finanzas' && !sinDatos &&
        !!contenedor.closest('.ux-movimientos-financieros') &&
        encabezados.join('|') === 'Fecha|Tipo|Cuota|Origen|Monto|Acción';
      const renovacionesMovil = !!selected && tab === 'Servicio y renovaciones' && !sinDatos &&
        encabezados.join('|') === 'Proceso|RFI|Licitación|Etapa / estado|Contrato hasta|Facturado / pagado|Acción' &&
        [...filas].every(fila => fila.cells.length === encabezados.length);
      const revisionesMovil = !!selected && tab === 'Validaciones' && !sinDatos &&
        !!contenedor.closest('.ux-revisiones-documentales') &&
        encabezados.join('|') === 'Documento / versión|Etapa|Persona / área|Decisión|Comentario|Fecha|Acción';
      const validacionesMovil = !!selected && tab === 'Validaciones' && !sinDatos &&
        !!contenedor.closest('section.panel')?.querySelector('.ux-validaciones-guia') &&
        encabezados.join('|') === 'Documento|Persona / rol|Área|Estado|Comentario|Fecha|Acción';
      const bitacoraMovil = !!selected && tab === 'Bitácora completa' && !sinDatos &&
        !!contenedor.closest('section.panel')?.querySelector('.ux-filtro-bitacora') &&
        encabezados.join('|') === 'Fecha|Tipo / etapa|Actividad y referencia|Responsable / estado|Monto|Acción';
      const cronogramaMovil = !!selected && tab === 'Cronograma' && !sinDatos &&
        encabezados.join('|') === 'Actividad|Tipo|Responsable|Fecha registrada|Vencimiento|Estado / plazo|Acción';
      const pendientesMovil = !selected && view === 'Inicio' && !sinDatos &&
        encabezados.join('|') === 'Qué revisar|Proceso|Responsable|Vencimiento|Acción';
      const adaptable = carteraMovil || reporteMovil || movimientosMovil || renovacionesMovil || revisionesMovil || validacionesMovil || bitacoraMovil || cronogramaMovil || pendientesMovil;
      contenedor.classList.toggle('ux-tabla-vacia', sinDatos);
      contenedor.classList.toggle('ux-cartera-movil', adaptable);
      if (adaptable) for (const fila of filas) [...fila.cells].forEach((celda, i) => {
        celda.dataset.label = encabezados[i];
        if (reporteMovil && !celda.textContent.trim() && !celda.querySelector('button')) celda.textContent = 'No informado';
      });
      contenedor.setAttribute('role', 'region');
      contenedor.setAttribute('aria-label', adaptable ? `Listado de ${titulo}` :
        `Tabla de ${titulo}; desplaza horizontalmente para ver todas las columnas`);
      contenedor.tabIndex = 0;
      if (!sinDatos && !adaptable) {
        const ayuda = crear('p', 'ux-tabla-ayuda', 'En pantallas pequeñas, desliza la tabla hacia los lados para ver todas las columnas.');
        contenedor.before(ayuda);
      }
    });
  }
  function mejorarPantalla() {
    const app = document.querySelector('#app');
    if (!app) return;
    if (!selected && view === 'PAC y presupuesto' && app.querySelector('#pac-ano')) {
      const sinPlanes = [...app.querySelectorAll('td')].some(celda => celda.textContent.trim() === 'Sin planes para los filtros seleccionados.');
      if (sinPlanes) {
        const aviso = crear('p', 'notice ux-pac-sin-datos', 'No hay planes para el año y los filtros seleccionados. Los ceros de los totales y tablas son sumas vacías, no confirman un presupuesto ni pagos de $0.');
        aviso.setAttribute('role', 'status');
        app.prepend(aviso);
      }
      const guia = crear('nav', 'panel ux-pac-guia');
      guia.setAttribute('aria-label', 'Ir a una sección del PAC');
      guia.append(crear('strong', '', 'Ir a: '));
      let destinos = [
        ['Resumen', 'Indicadores de programación PAC'],
        ['Programación', 'Control PAC y programación financiera'],
        ['Presupuesto global', 'Asignación global por subtítulo'],
        ['Comparación', 'Comparación financiera declarada'],
      ];
      if (![...app.querySelectorAll('h3')].some(h => h.textContent.trim().startsWith('Indicadores de programación PAC'))) {
        destinos = destinos.filter(([etiqueta]) => etiqueta !== 'Resumen' && etiqueta !== 'Comparación');
      }
      const estado = crear('span', 'ux-nota');
      estado.setAttribute('role', 'status');
      for (const [etiqueta, titulo] of destinos) {
        const boton = crear('button', '', etiqueta);
        boton.type = 'button';
        boton.addEventListener('click', () => {
          const destino = [...app.querySelectorAll('h2,h3')].find(h => h.textContent.trim().startsWith(titulo));
          if (!destino) { estado.textContent = 'La sección aún está cargando. Inténtalo nuevamente.'; return; }
          estado.textContent = '';
          destino.tabIndex = -1;
          destino.scrollIntoView({block:'start'});
          destino.focus({preventScroll:true});
        });
        guia.append(boton, document.createTextNode(' '));
      }
      guia.append(estado);
      app.prepend(guia);
    }
    if (!selected && view === 'Inicio') {
      const aviso = crear('p', 'notice ux-origen-datos', 'Datos de esta vista: solo este navegador y sitio. No se sincronizan automáticamente con otras cuentas, equipos ni con la aplicación conectada de prueba.');
      aviso.setAttribute('role', 'status');
      app.prepend(aviso);
    }
    if (!selected && view === 'Cartera') {
      const contador = [...app.querySelectorAll('section.panel h3')].find(h => h.textContent.trim() === '1 procesos');
      if (contador) contador.textContent = '1 proceso';
    }
    if (!selected && view === 'Configuración y Respaldo') ordenarRespaldo(app);
    if (!selected && view === 'Reportes') {
      const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Reportes de gestión');
      const aviso = panel?.querySelector('.notice');
      if (aviso) aviso.after(crear('p', 'ux-nota', 'Facturado neto: facturas menos notas de crédito. Pagado neto: pagos menos reversos. Saldo facturado: facturado neto menos pagado neto, según los registros del proceso.'));
      const corte = panel?.querySelector('h3 + p');
      if (corte) corte.textContent = corte.textContent.replace(/\b1 procesos incluidos\b/, '1 proceso incluido');
    }
    const panelFiltros = app.querySelector('[aria-label="Filtros de cartera"]');
    if (panelFiltros) {
      const busqueda = crear('label', 'ux-busqueda-cartera');
      busqueda.append(crear('span', '', 'Buscar proceso o responsable'));
      const texto = document.createElement('input');
      texto.type = 'search';
      texto.dataset.filter = 'q';
      texto.maxLength = 200;
      texto.placeholder = 'Nombre, ID, servicio o responsable';
      texto.value = filters.q || '';
      const ayuda = crear('small', '', 'Busca por nombre, ID, servicio, responsable, RFI o licitación en esta cartera.');
      busqueda.append(texto, ayuda);
      panelFiltros.prepend(busqueda);
      const aplicarBusqueda = evento => {
        if (evento.isComposing) return;
        filters.q = texto.value;
        const anterior = document.querySelector('#search');
        if (anterior) anterior.value = texto.value;
        render();
      };
      texto.addEventListener('input', aplicarBusqueda);
      texto.addEventListener('compositionend', aplicarBusqueda);
      const nombres = {q:'Búsqueda', stage:'Etapa', status:'Estado', unit:'Unidad', year:'Año RFI',
        tenderYear:'Año licitación', rfiId:'ID RFI', mpId:'ID licitación', serviceKey:'Servicio'};
      const activos = Object.entries(nombres).filter(([clave]) => String(filters[clave] || '').trim());
      if (activos.length) {
        const resumen = crear('p', 'ux-filtros-activos');
        resumen.setAttribute('role', 'status');
        resumen.append(crear('strong', '', 'Filtros activos: '));
        resumen.append(document.createTextNode(activos.map(([clave, titulo]) => `${titulo}: ${filters[clave]}`).join(' · ')));
        panelFiltros.append(resumen);
      }
    }
    if (!selected && view === 'Inicio') {
      integrarPendientes(app);
      const ayuda = app.querySelector('.help-start');
      if (ayuda && processes.length === 0) {
        ayuda.open = true;
        ayuda.querySelector('summary')?.after(crear('p', 'ux-aviso', 'Aún no hay procesos en este navegador. Crea uno para comenzar o importa un respaldo que hayas verificado.'));
        const titulo = app.querySelector('.cards');
        if (titulo) titulo.before(crear('p', 'ux-nota', 'Los indicadores muestran cero porque aún no hay procesos registrados; no representan resultados reales.'));
      } else if (ayuda && filtered().length === 0) {
        ayuda.after(crear('p', 'ux-aviso', 'Ningún proceso coincide con los filtros actuales. Puedes limpiarlos para ampliar la búsqueda.'));
      }
    }
    const p = selected && processes.find(item => item.id === selected);
    if (p && tab === 'Resumen') {
      const panel = app.querySelector('.workspace-overview');
      if (panel) {
        const [destino, explicacion] = etapaSeccion(p.stage || '');
        const bloque = crear('section', 'ux-proximo-paso');
        bloque.setAttribute('aria-label', 'Orientación por etapa');
        bloque.append(crear('strong', '', 'Siguiente paso orientativo'), crear('p', '', explicacion));
        if (destino !== 'Resumen') {
          const boton = crear('button', '', `Ir a ${destino} →`);
          boton.type = 'button'; boton.dataset.act = 'tab'; boton.dataset.tab = destino;
          bloque.append(boton);
        } else bloque.append(botonEditar(p, 'purchaseRoute', 'Completar planificación'));
        panel.after(bloque);
      }
      compactarPlanificacion(app, p);
      actualizarConteos(app, p);
      const tipos = records.filter(r => r.processId === p.id).map(r => r.type);
      const tarjetas = [...app.querySelectorAll('section.cards .card')];
      const faltantes = [
        ['Facturación neta', ['Factura','Nota de crédito']],
        ['Pagado neto', ['Pago','Reverso']],
        ['Saldo DTE', ['Factura','Nota de crédito','Pago','Reverso']]
      ];
      for (const [titulo, registros] of faltantes) {
        const tarjeta = tarjetas.find(x => x.firstChild?.textContent.trim() === titulo);
        if (tarjeta && !registros.some(tipo => tipos.includes(tipo))) tarjeta.append(crear('small', 'ux-sin-datos', 'Sin movimientos registrados'));
      }
    }
    if (p && tab === 'Finanzas') {
      movimientosFinancieros(app, p);
      rutaExpediente(app, p);
      const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Plan de pagos por cuota');
      if (panel) {
        const guia = crear('div', 'ux-guia');
        guia.append(crear('strong', '', 'Cómo seguir los pagos'));
        const lista = crear('ol');
        ['Revisa el monto y las fechas del contrato.', 'Crea o revisa sus cuotas planificadas.', 'Registra cada factura en su cuota y vincula pagos o notas de crédito a la factura correspondiente.', 'Compara lo planificado, facturado y pagado; revisa el saldo antes de tomar decisiones.'].forEach(texto => lista.append(crear('li', '', texto)));
        guia.append(lista, crear('p', 'ux-nota', 'Son registros internos; no acreditan recepción conforme, pago oficial ni conciliación.'));
        guia.append(botonEditar(p, 'contractAmount', 'Revisar datos del contrato'));
        const propios = records.filter(r => r.processId === p.id);
        const cuotas = propios.filter(r => r.type === 'Cuota planificada');
        const facturas = propios.filter(r => r.type === 'Factura' && cuotas.some(c => c.id === r.installmentId));
        const accesos = crear('div', 'ux-accesos-pago');
        accesos.setAttribute('aria-label', 'Acciones guiadas de facturación y pago');
        const factura = crear('button', '', 'Registrar factura');
        factura.type = 'button'; factura.disabled = !cuotas.length;
        factura.addEventListener('click', () => recordForm({type:'Factura'}));
        const pago = crear('button', '', 'Registrar pago');
        pago.type = 'button'; pago.disabled = !facturas.length;
        pago.addEventListener('click', () => recordForm({type:'Pago'}));
        accesos.append(factura, pago);
        const ayuda = crear('p', 'ux-nota', !cuotas.length ? 'Para registrar una factura, primero agrega o genera una cuota.' :
          !facturas.length ? 'Para registrar un pago, primero vincula una factura a una cuota de este proceso.' :
          'Selecciona la cuota correspondiente; para el pago, elige también la factura de origen.');
        accesos.append(ayuda); guia.append(accesos);
        panel.querySelector('h3').after(guia);
        revisarPlanFinanciero(guia, p);
      }
      const resumen = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Resumen financiero interno');
      const aviso = resumen?.querySelector('.notice');
      if (aviso) aviso.textContent = 'Los movimientos nuevos verifican relaciones y límites básicos; revisa los registros anteriores. Esto no sustituye una conciliación oficial.';
      if (resumen) {
        const problemas = movimientosConProblemas(p.id);
        const cifras = calculateFinancialSummary(p.id);
        const fechasIncompletas = records.filter(r => r.processId === p.id && ['Factura','Nota de crédito','Pago','Reverso'].includes(r.type) && !fechaBitacora(r.date)).length;
        if (fechasIncompletas) {
          const fechaAviso = crear('p', 'ux-aviso', `${fechasIncompletas} movimiento(s) no tienen fecha válida: figuran en este resumen, pero se excluyen del PAC por año. Abre los movimientos y completa sus fechas.`);
          fechaAviso.setAttribute('role', 'status'); resumen.append(fechaAviso);
        }
        if (problemas.length || cifras.net < 0 || cifras.paid < 0 || cifras.balance < 0) {
          const advertencia = crear('p', 'ux-aviso', problemas.length ?
            `${problemas.length} movimiento(s) presentan montos o vínculos por revisar. Los totales pueden incluir esos registros; no los interpretes como conciliados.` :
            'Los totales tienen saldos negativos; revisa facturas, notas de crédito, pagos y reversos antes de tomar decisiones.');
          advertencia.setAttribute('role', 'status');
          resumen.append(advertencia);
          const acceso = crear('a', 'ux-ir-movimientos', 'Revisar movimientos del proceso ↓');
          acceso.href = '#ux-movimientos-financieros'; resumen.append(acceso);
          app.querySelector('.ux-movimientos-financieros')?.setAttribute('id', 'ux-movimientos-financieros');
        }
      }
    }
    if (p && tab === 'Resumen') rutaExpediente(app, p);
    if (p && tab === 'Documentos') {
      const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Documentos y referencias');
      const resumen = panel?.querySelector('.section-title .muted');
      if (resumen) resumen.textContent = 'Esta tabla muestra registros y referencias. Las versiones cargadas se gestionan más abajo y permanecen solo en este navegador.';
      const aviso = panel?.querySelector('.notice');
      if (aviso) aviso.textContent = 'Los archivos locales no se sincronizan ni cuentan con custodia institucional; no se verifica su contenido y el historial no es inmutable.';
      if (panel && !panel.querySelector('.ux-ir-versiones')) {
        const enlace = crear('a', 'ux-ir-versiones', 'Ir a documentos y versiones locales ↓');
        enlace.href = '#documentos-locales'; panel.querySelector('.section-title')?.after(enlace);
      }
    }
    if (p && tab === 'Validaciones') { orientarValidaciones(app, p); revisionesDocumentales(app, p); }
    if (p && tab === 'Bitácora completa') orientarBitacora(app, p);
    if (p && tab === 'Cronograma') integrarCronograma(app, p);
    if (p) integrarEtapa(app, p);
    if (p && tab === 'Libro de implementación') documentosImplementacion(app, p);
    if (p && (tab === 'RFI' || tab === 'Continuidad')) aprendizajesAnteriores(app, p);
    if (p && tab === 'Continuidad') {
      const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Continuidad contractual');
      if (panel) {
        const info = crear('div', 'ux-guia');
        info.append(crear('strong', '', 'Preparación del proceso sucesor'));
        const dias = p.leadDays === '' || p.leadDays == null ? 180 : Number(p.leadDays);
        const inicio = fechaOrientativa(p.endDate, dias);
        let texto = p.recurrent === 'No' ? 'El proceso está marcado como no recurrente. Confirma si necesita una nueva contratación.' :
          p.recurrent !== 'Sí' ? 'Define si el servicio es recurrente antes de planificar la continuidad.' :
          inicio ? `Fecha orientativa para iniciar la preparación: ${inicio} (${dias} días antes del término registrado).` : 'Completa la fecha de término y una anticipación válida para calcular una fecha orientativa.';
        info.append(crear('p', '', texto));
        const sucesor = p.successor && processes.find(x => x.id === p.successor);
        const mismoServicio = item => !!normalizarServicio(p.serviceKey) && normalizarServicio(item.serviceKey) === normalizarServicio(p.serviceKey);
        if (sucesor && mismoServicio(sucesor)) info.append(crear('p', '', `Sucesor registrado: ${sucesor.id} · ${sucesor.name || 'Sin nombre'} · Etapa: ${sucesor.stage || 'Sin informar'}.`));
        else if (p.successor) {
          info.append(crear('p', 'ux-aviso', `El sucesor ${p.successor} no se encontró en este servicio. Revisa el vínculo; no se ha modificado.`));
          const enlace = [...panel.querySelectorAll('button[data-act="open"]')].find(b => b.dataset.id === p.successor);
          if (enlace && !sucesor) { enlace.disabled = true; enlace.textContent = 'Sucesor no disponible'; }
          else if (enlace) enlace.textContent = 'Revisar expediente vinculado de otro servicio';
        }
        const anteriores = processes.filter(item => item.id !== p.id && item.successor === p.id);
        if (anteriores.length > 1) info.append(crear('p', 'ux-aviso', 'Más de un proceso indica este expediente como sucesor. Revisa esas relaciones.'));
        for (const anterior of anteriores) {
          if (!mismoServicio(anterior)) {
            info.append(crear('p', 'ux-aviso', `El proceso ${anterior.id} apunta a este expediente, pero su servicio es distinto o no está informado. Revisa el vínculo.`));
            continue;
          }
          info.append(crear('p', '', `Antecesor registrado: ${anterior.id} · ${anterior.name || 'Sin nombre'} · Etapa: ${anterior.stage || 'Sin informar'}.`));
          const abrir = crear('button', '', `Abrir antecesor ${anterior.id}`);
          abrir.type = 'button'; abrir.dataset.act = 'open'; abrir.dataset.id = anterior.id; info.append(abrir);
        }
        info.append(crear('p', 'ux-nota', 'La fecha es orientativa. Un sucesor registrado no acredita cobertura contractual efectiva.'));
        info.append(botonEditar(p, 'recurrent', 'Editar datos de continuidad'));
        if (!p.successor) {
          const elegirSucesor = botonEditar(p, 'successor', 'Seleccionar proceso sucesor');
          elegirSucesor.disabled = !normalizarServicio(p.serviceKey);
          const crearSucesor = crear('button', '', 'Crear iniciativa para este servicio');
          crearSucesor.type = 'button'; crearSucesor.disabled = !normalizarServicio(p.serviceKey);
          crearSucesor.addEventListener('click', () => processForm({serviceKey:p.serviceKey}));
          info.append(crearSucesor, elegirSucesor, crear('p', 'ux-nota', normalizarServicio(p.serviceKey) ?
            'Para una renovación nueva, crea una iniciativa con el servicio prellenado. Al guardarla, usa «Seleccionar proceso sucesor» para vincularla; no se copian pagos ni documentos.' :
            'Primero indica el servicio común en los datos del proceso para crear una iniciativa relacionada.'));
        }
        panel.querySelector('h3').after(info);
        const linea = [...panel.querySelectorAll(':scope > p')].find(x => x.textContent.startsWith('Recurrente:'));
        if (linea) linea.textContent = `Recurrente: ${p.recurrent || 'Sin definir'} · Sucesor: ${p.successor || 'No informado'} · Anticipación: ${Number.isInteger(dias) && dias >= 0 ? dias : 'No válida'} días`;
      }
    }
    mejorarTablas();
  }
  render = function (...args) {
    const detalleAnterior = document.querySelector('#app details.advanced');
    const estabaAbierto = detalleAnterior?.open;
    const focoAnterior = document.activeElement;
    const filtroEnFoco = focoAnterior?.dataset?.filter;
    const reporteEnFoco = focoAnterior?.id === 'reporte-tipo';
    const inicio = filtroEnFoco === 'q' ? focoAnterior.selectionStart : null;
    const fin = filtroEnFoco === 'q' ? focoAnterior.selectionEnd : null;
    const resultado = anterior.apply(this, args);
    mejorarPantalla();
    const nuevoDetalle = document.querySelector('#app details.advanced');
    if (detalleAnterior && nuevoDetalle) nuevoDetalle.open = estabaAbierto;
    if (filtroEnFoco) {
      const reemplazo = [...document.querySelectorAll('#app [data-filter]')].find(c => c.dataset.filter === filtroEnFoco);
      reemplazo?.focus({preventScroll:true});
      if (filtroEnFoco === 'q' && inicio !== null && fin !== null) reemplazo?.setSelectionRange(inicio, fin);
    }
    if (reporteEnFoco) document.querySelector('#reporte-tipo')?.focus({preventScroll:true});
    return resultado;
  };

  document.addEventListener('keydown', evento => {
    const actual = evento.target.closest?.('button[role="tab"]');
    const barra = actual?.closest('[role="tablist"]');
    if (!barra || !['ArrowLeft','ArrowRight','Home','End'].includes(evento.key)) return;
    const opciones = [...barra.querySelectorAll('button[role="tab"]')];
    const indice = opciones.indexOf(actual);
    const siguiente = evento.key === 'Home' ? 0 : evento.key === 'End' ? opciones.length - 1 :
      (indice + (evento.key === 'ArrowRight' ? 1 : -1) + opciones.length) % opciones.length;
    evento.preventDefault();
    const nombre = opciones[siguiente]?.dataset.tab;
    opciones[siguiente]?.click();
    [...document.querySelectorAll('button[role="tab"]')].find(b => b.dataset.tab === nombre)?.focus();
  });
  document.querySelector('#nav')?.addEventListener('click', evento => {
    if (!evento.target.closest('button[data-view]') || !matchMedia('(max-width:700px)').matches) return;
    document.querySelector('#nav').classList.remove('open');
    document.querySelector('#navtoggle')?.setAttribute('aria-expanded', 'false');
  });

  const abrirRegistro = recordForm;
  recordForm = function (...args) {
    abrirRegistro.apply(this, args);
    const form = document.querySelector('#recordform');
    if (!form) return;
    const tipo = form.elements.type;
    const cuota = form.elements.installmentId;
    const origen = form.elements.sourceId;
    const contextoFinanciero = crear('div', 'ux-contexto-financiero');
    contextoFinanciero.setAttribute('aria-label', 'Vínculos financieros seleccionados');
    contextoFinanciero.setAttribute('aria-live', 'polite');
    cuota.closest('details')?.append(contextoFinanciero);
    const actualizarContextoFinanciero = () => {
      contextoFinanciero.replaceChildren();
      if (!['Factura','Nota de crédito','Pago','Reverso'].includes(tipo.value)) return;
      const cuotaActual = records.find(r => r.id === cuota.value && r.processId === selected && r.type === 'Cuota planificada');
      const origenActual = records.find(r => r.id === origen.value && r.processId === selected && r.installmentId === cuota.value &&
        (tipo.value === 'Reverso' ? r.type === 'Pago' : ['Pago','Nota de crédito'].includes(tipo.value) && r.type === 'Factura'));
      const importe = r => r.amount !== '' && r.amount != null && Number.isFinite(Number(r.amount)) ? money(r.amount) : 'monto sin informar';
      contextoFinanciero.append(crear('strong', '', 'Antes de guardar'));
      contextoFinanciero.append(crear('p', '', cuotaActual ?
        `Cuota seleccionada: ${cuotaActual.detail || 'Sin detalle'} · ${cuotaActual.date || 'Sin fecha'} · ${importe(cuotaActual)}.` :
        'Selecciona una cuota de este proceso.'));
      if (tipo.value !== 'Factura') contextoFinanciero.append(crear('p', '', origenActual ?
        `${origenActual.type} de origen: ${origenActual.detail || 'Sin detalle'} · ${importe(origenActual)}.` :
        `Selecciona ${tipo.value === 'Reverso' ? 'el pago' : 'la factura'} de origen de esta cuota.`));
      contextoFinanciero.append(crear('small', '', 'Estos datos son informados internamente y no confirman pagos oficiales.'));
    };
    const actualizarAyudaFinanciera = () => {
      form.querySelectorAll('.ux-dependencia-financiera').forEach(n => n.remove());
      if (!['Factura','Nota de crédito','Pago','Reverso'].includes(tipo.value)) return;
      const etiquetaCuota = cuota.closest('label');
      if (cuota.options.length <= 1) {
        const aviso = crear('small', 'ux-dependencia-financiera', 'Este proceso aún no tiene cuotas. Cancela este registro y usa «Agregar cuota» en Finanzas antes de continuar.');
        aviso.setAttribute('role', 'status'); etiquetaCuota?.append(aviso);
      }
      if (!['Nota de crédito','Pago','Reverso'].includes(tipo.value) || !cuota.value || origen.options.length > 1) return;
      const textoAviso = tipo.value === 'Reverso' ?
        'No hay pagos con factura de origen válida para esta cuota. Registra o corrige primero el pago.' :
        'No hay facturas registradas para esta cuota. Registra primero el documento de origen.';
      const aviso = crear('small', 'ux-dependencia-financiera', textoAviso);
      aviso.setAttribute('role', 'status'); origen.closest('label')?.append(aviso);
    };
    const configurar = () => {
      const t = tipo.value;
      const revision = ['Validación RFI','Validación licitación','Observación RFI','Observación licitación','Contraparte técnica'].includes(t);
      const movimiento = ['Factura','Nota de crédito','Pago','Reverso'].includes(t);
      const requisitos = {date:movimiento && !args[0]?.id, responsible:revision, reviewArea:revision, recordStatus:['Validación RFI','Validación licitación'].includes(t),
        installmentId:movimiento, sourceId:['Nota de crédito','Pago','Reverso'].includes(t), amount:movimiento,
        documentType:t === 'Versión documental', documentVersion:t === 'Versión documental'};
      Object.entries(requisitos).forEach(([nombre, requerido]) => {
        const campo = form.elements[nombre];
        campo.required = requerido;
        campo.setAttribute('aria-required', String(requerido));
        if (!requerido) { campo.removeAttribute('aria-invalid'); campo.closest('label')?.querySelector('.ux-error-campo')?.remove(); }
      });
      form.elements.amount.min = movimiento ? '1' : '0';
      let ayudaFecha = form.querySelector('.ux-fecha-financiera');
      if (!ayudaFecha) { ayudaFecha = crear('small', 'ux-fecha-financiera'); form.elements.date.closest('label')?.append(ayudaFecha); }
      ayudaFecha.textContent = movimiento ? (args[0]?.id ? 'Los movimientos sin fecha no aparecen en el PAC por año. Completa la fecha si la conoces.' : 'Obligatoria para incluir el movimiento en el PAC del año correspondiente.') : '';
    };
    const mostrarError = campo => {
      const etiqueta = campo.closest('label');
      if (!etiqueta) return;
      let mensaje = etiqueta.querySelector('.ux-error-campo');
      if (!mensaje) { mensaje = crear('small', 'ux-error-campo'); mensaje.setAttribute('role', 'alert'); etiqueta.append(mensaje); }
      mensaje.textContent = campo.validity.valueMissing ? 'Completa este campo para continuar.' : campo.validationMessage;
      campo.setAttribute('aria-invalid', 'true');
      const panel = campo.closest('details'); if (panel) panel.open = true;
    };
    form.addEventListener('invalid', e => mostrarError(e.target), true);
    form.addEventListener('input', e => {
      if (e.target.validity?.valid) { e.target.removeAttribute('aria-invalid'); e.target.closest('label')?.querySelector('.ux-error-campo')?.remove(); }
    });
    tipo.addEventListener('change', configurar);
    tipo.addEventListener('change', actualizarAyudaFinanciera);
    cuota.addEventListener('change', actualizarAyudaFinanciera);
    tipo.addEventListener('change', actualizarContextoFinanciero);
    cuota.addEventListener('change', actualizarContextoFinanciero);
    origen.addEventListener('change', actualizarContextoFinanciero);
    form.querySelector('[aria-label="Área del registro"]')?.addEventListener('change', configurar);
    configurar();
    actualizarAyudaFinanciera();
    actualizarContextoFinanciero();
  };
  // Acceso al módulo de personas; el servicio valida la sesión y el rol.
  const navegacion = document.querySelector('#nav');
  if (navegacion && location.pathname.startsWith('/referencia/')) {
    const personas = document.createElement('button');
    personas.type = 'button';
    personas.textContent = 'Personas y perfiles';
    personas.addEventListener('click', () => location.assign('/?modulo=administracion'));
    navegacion.append(personas);
  }
  // La carga inicial puede haber terminado antes de instalar las ayudas.
  if (document.querySelector('#app')?.children.length) mejorarPantalla();
})();
