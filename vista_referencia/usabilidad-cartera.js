/* Ayudas de navegación y validación: no modifica registros ni decisiones. */
(() => {
  const anterior = render;
  const crear = (tag, clase, texto) => {
    const nodo = document.createElement(tag);
    if (clase) nodo.className = clase;
    if (texto) nodo.textContent = texto;
    return nodo;
  };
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
  function mejorarTablas() {
    document.querySelectorAll('#app .tablewrap').forEach(contenedor => {
      if (!contenedor.querySelector('table')) return;
      const titulo = contenedor.closest('section')?.querySelector('h2,h3')?.textContent.trim() || 'datos';
      const filas = contenedor.querySelectorAll('tbody tr');
      const sinDatos = filas.length === 1 && filas[0].cells.length === 1 && filas[0].cells[0].colSpan > 1;
      contenedor.classList.toggle('ux-tabla-vacia', sinDatos);
      contenedor.setAttribute('role', 'region');
      contenedor.setAttribute('aria-label', `Tabla de ${titulo}; desplaza horizontalmente para ver todas las columnas`);
      contenedor.tabIndex = 0;
      if (!sinDatos) {
        const ayuda = crear('p', 'ux-tabla-ayuda', 'En pantallas pequeñas, desliza la tabla hacia los lados para ver todas las columnas.');
        contenedor.before(ayuda);
      }
    });
  }
  function mejorarPantalla() {
    const app = document.querySelector('#app');
    if (!app) return;
    if (!selected && view === 'Inicio') {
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
        }
        panel.after(bloque);
      }
    }
    if (p && tab === 'Finanzas') {
      const panel = [...app.querySelectorAll('section.panel')].find(x => x.querySelector('h3')?.textContent.trim() === 'Plan de pagos por cuota');
      if (panel) {
        const guia = crear('div', 'ux-guia');
        guia.append(crear('strong', '', 'Cómo seguir los pagos'));
        const lista = crear('ol');
        ['Revisa el monto y las fechas del contrato.', 'Crea o revisa sus cuotas planificadas.', 'Registra cada factura en su cuota y vincula pagos o notas de crédito a la factura correspondiente.', 'Compara lo planificado, facturado y pagado; revisa el saldo antes de tomar decisiones.'].forEach(texto => lista.append(crear('li', '', texto)));
        guia.append(lista, crear('p', 'ux-nota', 'Son registros internos; no acreditan recepción conforme, pago oficial ni conciliación.'));
        panel.querySelector('h3').after(guia);
      }
    }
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
        if (sucesor) info.append(crear('p', '', `Sucesor registrado: ${sucesor.id} · ${sucesor.name || 'Sin nombre'} · Etapa: ${sucesor.stage || 'Sin informar'}.`));
        info.append(crear('p', 'ux-nota', 'La fecha es orientativa. Un sucesor registrado no acredita cobertura contractual efectiva.'));
        panel.querySelector('h3').after(info);
      }
    }
    mejorarTablas();
  }
  render = function (...args) { const resultado = anterior.apply(this, args); mejorarPantalla(); return resultado; };

  const abrirRegistro = recordForm;
  recordForm = function (...args) {
    abrirRegistro.apply(this, args);
    const form = document.querySelector('#recordform');
    if (!form) return;
    const tipo = form.elements.type;
    const configurar = () => {
      const t = tipo.value;
      const revision = ['Validación RFI','Validación licitación','Observación RFI','Observación licitación','Contraparte técnica'].includes(t);
      const movimiento = ['Factura','Nota de crédito','Pago','Reverso'].includes(t);
      const requisitos = {responsible:revision, reviewArea:revision, recordStatus:['Validación RFI','Validación licitación'].includes(t),
        installmentId:movimiento, sourceId:['Nota de crédito','Pago','Reverso'].includes(t), amount:movimiento,
        documentType:t === 'Versión documental', documentVersion:t === 'Versión documental'};
      Object.entries(requisitos).forEach(([nombre, requerido]) => {
        const campo = form.elements[nombre];
        campo.required = requerido;
        campo.setAttribute('aria-required', String(requerido));
        if (!requerido) { campo.removeAttribute('aria-invalid'); campo.closest('label')?.querySelector('.ux-error-campo')?.remove(); }
      });
      form.elements.amount.min = movimiento ? '1' : '0';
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
    form.querySelector('[aria-label="Área del registro"]')?.addEventListener('change', configurar);
    configurar();
  };
  // La carga inicial puede haber terminado antes de instalar las ayudas.
  if (document.querySelector('#app')?.children.length) mejorarPantalla();
})();
