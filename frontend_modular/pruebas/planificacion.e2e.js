import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';

execFileSync(process.execPath, [fileURLToPath(new URL('./pac-fechas.cjs', import.meta.url))], {stdio:'inherit'});
execFileSync(process.execPath, [fileURLToPath(new URL('./orientacion-compra.cjs', import.meta.url))], {stdio:'inherit'});

const browser = await chromium.launch({headless: true});
try {
  const context = await browser.newContext({viewport: {width: 1440, height: 900}});
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', error => errores.push(error.message));
  await page.goto('http://127.0.0.1:4174/', {waitUntil: 'networkidle'});
  await page.locator('#nav button').first().waitFor();
  await page.getByText('Aún no hay procesos en este navegador.', {exact:false}).waitFor();
  assert.equal(await page.locator('.help-start').evaluate(el => el.open), true);
  await page.locator('button[data-act="new"]').first().click();
  const form = page.locator('#processform');
  await form.locator('[name="id"]').fill('QA-PLAN-1');
  await form.locator('[name="name"]').fill('Fibra ficticia');
  await form.locator('[name="serviceKey"]').fill('Internet QA');
  assert.equal(await form.locator('[name="rfiId"]').isVisible(), false);
  assert.equal(await form.locator('[name="stage"]').inputValue(), 'Idea / necesidad');
  assert.equal(await form.locator('[name="status"]').inputValue(), 'En preparación');
  await form.getByText('Agregar otros datos ahora · opcional', {exact:true}).click();
  await form.locator('input[type="file"]').setInputFiles({
    name:'iniciativa-qa.pdf', mimeType:'application/pdf', buffer:Buffer.from('%PDF-1.4 contenido ficticio')
  });
  await form.getByText('RFI · completar cuando corresponda', {exact: true}).click();
  await form.locator('[name="rfiId"]').fill('RFI-QA-1');
  await form.getByText('Licitación · completar cuando corresponda', {exact: true}).click();
  await form.locator('[name="mp"]').fill('LIC-QA-1');
  await form.getByText('Planificación inicial · opcional', {exact: true}).click();
  await form.locator('[name="purchaseRoute"]').selectOption('licitacion_publica');
  await form.locator('[name="serviceNature"]').selectOption('recurrente');
  await form.locator('[name="tenderComplexity"]').selectOption('alta');
  await form.locator('[name="amountUtm"]').fill('5000,0001');
  await form.locator('[aria-label="Orientación de contratación"]').getByText(/Sobre 5.000 UTM/).waitFor();
  await form.locator('[name="needObjective"]').fill('Mejorar conectividad ficticia');
  await form.locator('[name="needSites"]').fill('Sede QA');
  await form.locator('[name="needDate"]').fill('2027-10-01');
  await form.locator('[name="pacReference"]').fill('PAC-QA');
  await form.locator('[name="needAlternatives"]').fill('Alternativa de prueba');
  await form.locator('[name="continuityImpact"]').fill('Riesgo ficticio');
  await form.locator('[name="purchaseMethod"]').fill('Revisión pendiente');
  await form.locator('[name="purchaseReason"]').fill('Fundamento ficticio');
  await form.locator('[name="rfiDecision"]').selectOption('no-prevista');
  await form.getByRole('button', {name: 'Guardar proceso'}).click();
  await page.getByText(/completa su fundamento y el responsable/).waitFor();
  await form.locator('[name="marketAnalysis"]').fill('Análisis de mercado ficticio');
  await form.locator('[name="rfiDecisionReason"]').fill('Antecedentes suficientes para la prueba');
  await form.locator('[name="rfiDecisionOwner"]').fill('Responsable ficticio');
  await form.getByRole('button', {name: 'Guardar proceso'}).click();
  await page.locator('#dialog').waitFor({state: 'hidden'});
  const adjunto = await page.evaluate(() => processes.find(p => p.id === 'QA-PLAN-1')?.initiativeAttachment);
  assert.match(adjunto, /iniciativa-qa\.pdf/);
  await page.locator('#nav button').filter({hasText: 'Cartera'}).click();
  const fila = page.getByRole('row').filter({hasText: 'QA-PLAN-1'});
  await fila.getByRole('button', {name: 'Abrir'}).click();
  const panel = page.locator('[aria-label="Planificación inicial"]');
  await panel.getByText('Ver antecedentes y ruta de compra', {exact:true}).click();
  await panel.getByText('Mejorar conectividad ficticia', {exact: true}).waitFor();
  await panel.getByText('PAC-QA', {exact: true}).waitFor();
  await panel.getByText('Licitación pública', {exact: true}).waitFor();
  await panel.getByText('Servicio recurrente', {exact: true}).waitFor();
  await panel.getByText('5000,0001', {exact: true}).waitFor();
  await panel.getByText('No se prevé consulta', {exact: true}).waitFor();
  await panel.getByText('Análisis de mercado ficticio', {exact: true}).waitFor();
  await page.locator('button[data-act="edit"]').click();
  await form.getByText('Planificación inicial · opcional', {exact: true}).click();
  assert.equal(await form.locator('[name="needSites"]').inputValue(), 'Sede QA');
  assert.equal(await form.locator('[name="purchaseRoute"]').inputValue(), 'licitacion_publica');
  assert.equal(await form.locator('[name="amountUtm"]').inputValue(), '5000,0001');
  assert.equal(await form.locator('[name="rfiDecision"]').inputValue(), 'no-prevista');
  assert.equal(await form.locator('[name="rfiDecisionOwner"]').inputValue(), 'Responsable ficticio');
  await form.locator('[name="needSites"]').fill('Sede QA actualizada');
  await form.getByRole('button', {name: 'Guardar proceso'}).click();
  await page.locator('#dialog').waitFor({state: 'hidden'});
  await page.locator('[aria-label="Planificación inicial"]').getByText('Ver antecedentes y ruta de compra', {exact:true}).click();
  await page.locator('[aria-label="Planificación inicial"]').getByText('Sede QA actualizada').waitFor();
  await page.locator('#nav button').filter({hasText: 'Cartera'}).click();
  await page.locator('button[data-act="new"]').first().click();
  await page.locator('#processform [name="serviceKey"]').fill('Internet QA');
  await page.getByText(/mismo servicio o nombre/).waitFor();
  await form.locator('[name="id"]').fill('QA-PLAN-2');
  await form.locator('[name="name"]').fill('Renovación ficticia');
  await form.getByText('Agregar otros datos ahora · opcional', {exact:true}).click();
  await form.getByText('RFI · completar cuando corresponda', {exact: true}).click();
  await form.locator('[name="rfiId"]').fill('  rfi-qa-1  ');
  await form.getByText('Licitación · completar cuando corresponda', {exact: true}).click();
  await form.locator('[name="mp"]').fill('LIC-QA-2');
  await form.getByRole('button', {name: 'Guardar proceso'}).click();
  await page.getByText(/ID de RFI ya está asociado a otro proceso/).waitFor();
  await form.locator('[name="rfiId"]').fill('RFI-QA-2');
  await form.locator('[name="mp"]').fill('  lic-qa-1  ');
  await form.getByRole('button', {name: 'Guardar proceso'}).click();
  await page.getByText(/ID de licitación ya está asociado a otro proceso/).waitFor();
  await form.locator('[name="mp"]').fill('LIC-QA-2');
  await form.locator('[name="serviceKey"]').fill('  internet qa  ');
  await form.getByRole('button', {name: 'Guardar proceso'}).click();
  await page.locator('#dialog').waitFor({state: 'hidden'});
  await page.getByRole('row').filter({hasText: 'QA-PLAN-2'}).waitFor();
  await page.locator('button[data-act="new"]').first().click();
  await form.locator('[name="id"]').fill('QA-PLAN-3');
  await form.locator('[name="name"]').fill('Licencias ficticias');
  await form.locator('[name="serviceKey"]').fill('Licencias QA');
  await form.locator('[name="owner"]').fill('Responsable QA');
  await form.getByRole('button', {name: 'Guardar proceso'}).click();
  await page.locator('#dialog').waitFor({state: 'hidden'});
  await page.getByRole('row').filter({hasText: 'QA-PLAN-3'}).getByText('Idea / necesidad').waitFor();
  const busqueda = page.getByRole('searchbox', {name:'Buscar proceso o responsable'});
  await busqueda.focus();
  await page.keyboard.type('Responsable QA', {delay:20});
  await page.getByRole('row').filter({hasText:'QA-PLAN-3'}).waitFor();
  assert.equal(await page.getByRole('row').filter({hasText:'QA-PLAN-1'}).count(), 0);
  assert.equal(await busqueda.inputValue(), 'Responsable QA');
  assert.equal(await busqueda.evaluate(e => e === document.activeElement), true);
  await page.locator('.ux-filtros-activos').getByText('Búsqueda: Responsable QA', {exact:false}).waitFor();
  await busqueda.fill('QA-PLAN-1');
  await page.getByRole('row').filter({hasText:'QA-PLAN-1'}).waitFor();
  assert.equal(await page.getByRole('row').filter({hasText:'QA-PLAN-3'}).count(), 0);
  await busqueda.fill('');
  await page.locator('details.advanced summary').first().click();
  const servicio = page.locator('select[data-filter="serviceKey"]');
  assert.equal(await servicio.locator('option').count(), 3);
  await servicio.selectOption({label: 'Internet QA'});
  assert.equal(await page.locator('details.advanced').first().evaluate(e => e.open), true);
  await page.locator('.ux-filtros-activos').getByText('Servicio: Internet QA', {exact:false}).waitFor();
  await busqueda.fill('Renovación');
  await page.getByRole('row').filter({hasText:'QA-PLAN-2'}).waitFor();
  assert.equal(await page.getByRole('row').filter({hasText:'QA-PLAN-1'}).count(), 0);
  assert.equal(await page.locator('details.advanced').first().evaluate(e => e.open), true);
  await busqueda.fill('');
  await page.locator('select[data-filter="stage"]').focus();
  await page.locator('select[data-filter="stage"]').selectOption('Idea / necesidad');
  assert.equal(await page.locator('details.advanced').first().evaluate(e => e.open), true);
  await page.locator('.ux-filtros-activos').getByText('Etapa: Idea / necesidad', {exact:false}).waitFor();
  assert.equal(await page.locator('select[data-filter="stage"]').evaluate(e => e === document.activeElement), true);
  await page.locator('select[data-filter="stage"]').selectOption('');
  await page.getByRole('row').filter({hasText: 'QA-PLAN-1'}).waitFor();
  await page.getByRole('row').filter({hasText: 'QA-PLAN-2'}).waitFor();
  assert.equal(await page.getByRole('row').filter({hasText: 'QA-PLAN-3'}).count(), 0);
  await page.getByRole('row').filter({hasText: 'QA-PLAN-1'}).getByRole('button', {name: 'Abrir'}).click();
  await page.getByText('Más secciones del expediente', {exact: true}).click();
  await page.locator('button[data-act="tab"][data-tab="Servicio y renovaciones"]').first().click();
  const relacionados = page.locator('section.panel').filter({has: page.getByRole('heading', {name: 'Servicio: Internet QA'})});
  await relacionados.getByRole('row').filter({hasText: 'QA-PLAN-1'}).waitFor();
  await relacionados.getByRole('row').filter({hasText: 'QA-PLAN-2'}).waitFor();
  assert.equal(await relacionados.getByRole('row').filter({hasText: 'QA-PLAN-3'}).count(), 0);
  await page.evaluate(async () => {
    const operacion = db.transaction('records', 'readwrite');
    const almacen = operacion.objectStore('records');
    for (const registro of [
      {id: 'factura-1', processId: 'QA-PLAN-1', type: 'Factura', amount: 1000},
      {id: 'pago-1', processId: 'QA-PLAN-1', type: 'Pago', amount: 400},
      {id: 'factura-2', processId: 'QA-PLAN-2', type: 'Factura', amount: 3000},
      {id: 'pago-2', processId: 'QA-PLAN-2', type: 'Pago', amount: 1200},
      {id: 'factura-3', processId: 'QA-PLAN-3', type: 'Factura', amount: 9000},
      {id:'qa-tarea-otro', processId:'QA-PLAN-2', type:'Tarea', recordArea:'RFI', detail:'Tarea de otro proceso'},
    ]) almacen.put(registro);
    await new Promise((resolve, reject) => {
      operacion.oncomplete = resolve;
      operacion.onerror = () => reject(operacion.error);
    });
    await refresh();
    render();
  });
  const primera = relacionados.getByRole('row').filter({hasText: 'QA-PLAN-1'});
  const segunda = relacionados.getByRole('row').filter({hasText: 'QA-PLAN-2'});
  assert.match(await primera.innerText(), /1\.000/);
  assert.match(await primera.innerText(), /400/);
  assert.match(await segunda.innerText(), /3\.000/);
  assert.match(await segunda.innerText(), /1\.200/);
  // El formulario adapta tipos y campos a la sección sin mezclar expedientes.
  await page.locator('button[role="tab"][data-tab="RFI"]').click();
  await page.locator('#app button[data-act="addrecord"]').first().click();
  let actividad = page.locator('#recordform');
  assert.equal(await actividad.locator('[name="type"]').inputValue(), 'RFI');
  assert.equal(await actividad.locator('[name="type"] option[value="Pago"]').count(), 0);
  await actividad.locator('[name="type"]').selectOption('Validación RFI');
  assert.equal(await actividad.locator('[name="responsible"]').isVisible(), true);
  assert.equal(await actividad.locator('[name="amount"]').isVisible(), false);
  await actividad.locator('[name="detail"]').fill('Revisión técnica ficticia');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  assert.equal(await actividad.locator('[name="responsible"]').getAttribute('aria-invalid'), 'true');
  await actividad.getByText('Completa este campo para continuar.').first().waitFor();
  await actividad.locator('[name="responsible"]').fill('Persona QA');
  await actividad.locator('[name="reviewArea"]').fill('Contraparte técnica');
  await actividad.locator('[name="recordStatus"]').selectOption('Aprobado');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  await page.locator('#dialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(() => records.some(r => r.processId === 'QA-PLAN-1' && r.type === 'Validación RFI' && r.responsible === 'Persona QA' && r.recordArea === 'RFI')), true);
  await page.locator('#app button[data-act="addrecord"]').first().click();
  await actividad.locator('[name="type"]').selectOption('Tarea');
  await actividad.locator('[name="detail"]').fill('Seguimiento exclusivo RFI');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  await page.locator('#dialog').waitFor({state:'hidden'});
  await page.getByText('Seguimiento exclusivo RFI', {exact:false}).waitFor();
  assert.equal(await page.getByText('Tarea de otro proceso', {exact:false}).count(), 0);
  await page.locator('button[role="tab"][data-tab="Licitación"]').click();
  await page.locator('#app button[data-act="addrecord"]').first().click();
  assert.equal(await actividad.locator('[name="type"] option[value="Pago"]').count(), 0);
  await actividad.locator('[name="type"]').selectOption('Oferta');
  assert.equal(await actividad.locator('[name="evaluationCriterion"]').isVisible(), true);
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  await page.locator('#app button[data-act="addrecord"]').first().click();
  await actividad.locator('[name="type"]').selectOption('Tarea');
  await actividad.locator('[name="detail"]').fill('Seguimiento exclusivo licitación');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  await page.locator('#dialog').waitFor({state:'hidden'});
  await page.getByText('Seguimiento exclusivo licitación', {exact:false}).waitFor();
  assert.equal(await page.getByText('Seguimiento exclusivo RFI', {exact:false}).count(), 0);
  await page.locator('button[role="tab"][data-tab="RFI"]').click();
  await page.getByText('Seguimiento exclusivo RFI', {exact:false}).waitFor();
  assert.equal(await page.getByText('Seguimiento exclusivo licitación', {exact:false}).count(), 0);
  await page.locator('button[role="tab"][data-tab="Resumen"]').click();
  await page.locator('.guided-card[data-tab="RFI"]').getByText('2 registros', {exact:true}).waitFor();
  await page.locator('.guided-card[data-tab="Licitación"]').getByText('1 registro', {exact:true}).waitFor();
  await page.evaluate(() => recordForm(records.find(r => r.detail === 'Seguimiento exclusivo licitación')));
  assert.equal(await actividad.locator('[aria-label="Área del registro"]').inputValue(), 'Licitación');
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  await page.evaluate(async () => {
    await tx('records','readwrite',s=>s.put({id:'qa-registro-anterior',processId:'QA-PLAN-1',type:'RFI',detail:'Antecedente anterior'}));
    await refresh(); render();
    recordForm(records.find(r=>r.id==='qa-registro-anterior'));
  });
  await actividad.getByText('Registro anterior sin área guardada.', {exact:false}).waitFor();
  await actividad.locator('[name="detail"]').fill('Antecedente anterior actualizado');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  await page.locator('#dialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(() => records.find(r=>r.id==='qa-registro-anterior').recordArea || ''), '');
  await page.locator('button[role="tab"][data-tab="Finanzas"]').click();
  await page.locator('#app button[data-act="addrecord"]').first().click();
  await actividad.locator('[name="type"]').selectOption('Factura');
  await actividad.getByText('Este proceso aún no tiene cuotas.', {exact:false}).waitFor();
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  await page.evaluate(async () => {
    const tx = db.transaction('records', 'readwrite'), store = tx.objectStore('records');
    for (const r of [
      {id:'qa-cuota-a',processId:'QA-PLAN-1',type:'Cuota planificada',detail:'Cuota A'},
      {id:'qa-cuota-b',processId:'QA-PLAN-1',type:'Cuota planificada',detail:'Cuota B'},
      {id:'qa-factura-a',processId:'QA-PLAN-1',type:'Factura',detail:'Factura A',installmentId:'qa-cuota-a',amount:1000},
      {id:'qa-factura-extra',processId:'QA-PLAN-1',type:'Factura',detail:'Factura adicional',installmentId:'qa-cuota-a',amount:1000},
      {id:'qa-factura-b',processId:'QA-PLAN-1',type:'Factura',detail:'Factura B',installmentId:'qa-cuota-b',amount:1000},
      {id:'qa-pago-a',processId:'QA-PLAN-1',type:'Pago',detail:'Pago A',installmentId:'qa-cuota-a',sourceId:'qa-factura-a',amount:100},
      {id:'qa-origen-cuota-invalido',processId:'QA-PLAN-1',type:'Pago',detail:'Referencia de otra cuota',installmentId:'qa-cuota-a',sourceId:'qa-factura-b',amount:10},
      {id:'qa-origen-proceso-invalido',processId:'QA-PLAN-1',type:'Pago',detail:'Referencia de otro proceso',installmentId:'qa-cuota-a',sourceId:'factura-2',amount:10}
    ]) store.put(r);
    await new Promise((resolve,reject) => {tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)});
    await refresh(); render();
  });
  await page.locator('button[role="tab"][data-tab="Finanzas"]').click();
  await page.getByText('Cómo seguir los pagos', {exact:true}).waitFor();
  const movimientos = page.locator('.ux-movimientos-financieros');
  assert.doesNotMatch(await movimientos.innerText(), /3\.000/);
  await movimientos.getByText('Factura · Factura A', {exact:true}).first().waitFor();
  const pagoConCuota = movimientos.getByRole('row').filter({hasText:'Pago A'});
  await pagoConCuota.getByText('Cuota A', {exact:true}).waitFor();
  await pagoConCuota.getByText('Factura · Factura A', {exact:true}).waitFor();
  await pagoConCuota.getByRole('button', {name:'Ver cuota: Cuota A'}).click();
  assert.equal(await actividad.locator('[name="type"]').inputValue(), 'Cuota planificada');
  await actividad.locator('[aria-label="Área del registro"]').selectOption('RFI');
  await actividad.locator('[name="type"]').selectOption('RFI');
  const avisoCuota = page.waitForEvent('dialog', {timeout:5000}).then(async d=>{const mensaje=d.message();await d.accept();return mensaje});
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  assert.match(await avisoCuota, /cuota tiene movimientos vinculados/i);
  assert.equal(await page.evaluate(() => records.find(r=>r.id==='qa-cuota-a').type), 'Cuota planificada');
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  await pagoConCuota.getByRole('button', {name:'Ver factura de origen: Factura A'}).click();
  assert.equal(await actividad.locator('[name="type"]').inputValue(), 'Factura');
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  for (const detalle of ['Referencia de otra cuota','Referencia de otro proceso']) {
    const filaInvalida = movimientos.getByRole('row').filter({hasText:detalle});
    await filaInvalida.getByText('Origen no válido para este proceso y cuota; revisar', {exact:true}).waitFor();
    assert.equal(await filaInvalida.getByRole('button', {name:/de origen/}).count(), 0);
  }
  await pagoConCuota.getByRole('button', {name:'Ver / editar movimiento'}).click();
  assert.equal(await actividad.locator('[name="type"]').inputValue(), 'Pago');
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  await page.getByRole('button', {name:'Revisar datos del contrato'}).click();
  assert.equal(await form.locator('[name="contractAmount"]').isVisible(), true);
  await form.getByRole('button', {name:'Cancelar'}).click();
  await page.getByText(/no acreditan recepción conforme, pago oficial ni conciliación/).waitFor();
  await page.locator('#app button[data-act="addrecord"]').first().click();
  await actividad.locator('[name="type"]').selectOption('Pago');
  await actividad.locator('[name="installmentId"]').selectOption('qa-cuota-a');
  assert.deepEqual(await actividad.locator('[name="sourceId"] option').evaluateAll(os=>os.map(o=>o.value)), ['', 'qa-factura-a', 'qa-factura-extra']);
  await actividad.locator('[name="type"]').selectOption('Reverso');
  await actividad.locator('[name="installmentId"]').selectOption('qa-cuota-b');
  await actividad.getByText('No hay pagos con factura de origen válida para esta cuota.', {exact:false}).waitFor();
  await actividad.locator('[name="installmentId"]').selectOption('qa-cuota-a');
  assert.deepEqual(await actividad.locator('[name="sourceId"] option').evaluateAll(os=>os.map(o=>o.value)), ['', 'qa-pago-a']);
  await actividad.locator('[name="type"]').selectOption('Nota de crédito');
  await actividad.locator('[name="sourceId"]').selectOption('qa-factura-a');
  await actividad.locator('[name="detail"]').fill('Nota excesiva ficticia');
  await actividad.locator('[name="amount"]').fill('950');
  assert.deepEqual(await actividad.evaluate(f => [...f.elements].filter(e => !e.checkValidity()).map(e => e.name || e.outerHTML)), []);
  let avisoPendiente = page.waitForEvent('dialog', {timeout:5000}).then(async d => {const mensaje=d.message(); await d.accept(); return mensaje});
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  let aviso = await avisoPendiente;
  assert.match(aviso, /pagos netos y notas de crédito/i);
  assert.equal(await page.evaluate(() => records.some(r => r.detail === 'Nota excesiva ficticia')), false);
  await actividad.locator('[name="detail"]').fill('Nota válida ficticia');
  await actividad.locator('[name="amount"]').fill('800');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  await page.locator('#dialog').waitFor({state:'hidden'});
  assert.equal(await page.evaluate(() => records.some(r => r.detail === 'Nota válida ficticia' && r.sourceId === 'qa-factura-a')), true);
  await page.evaluate(() => recordForm(records.find(r => r.id === 'qa-factura-a')));
  await actividad.locator('[aria-label="Área del registro"]').selectOption('RFI');
  await actividad.locator('[name="type"]').selectOption('RFI');
  avisoPendiente = page.waitForEvent('dialog', {timeout:5000}).then(async d => {const mensaje=d.message(); await d.accept(); return mensaje});
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  aviso = await avisoPendiente;
  assert.match(aviso, /tiene movimientos vinculados/i);
  assert.equal(await page.evaluate(() => records.find(r => r.id === 'qa-factura-a').type), 'Factura');
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  const principales = ['Resumen','RFI','Licitación','Contrato y operación','Finanzas','Continuidad'];
  const adicionales = ['Cronograma','Validaciones','Documentos','Bitácora completa',
    'Registros','Trazabilidad','Libro de implementación','Servicio y renovaciones'];
  for (const tamano of [{width:1440,height:900}, {width:390,height:844}]) {
    await page.setViewportSize(tamano);
    for (const seccion of [...principales, ...adicionales]) {
      if (adicionales.includes(seccion) && !await page.locator('.more-sections').evaluate(el => el.open)) {
        await page.getByText('Más secciones del expediente', {exact:true}).click();
      }
      const boton = page.locator('button[role="tab"]').filter({hasText:seccion});
      await boton.click();
      assert.equal(await page.locator('button[role="tab"]').filter({hasText:seccion}).getAttribute('aria-selected'), 'true', seccion);
    }
    assert.equal(await page.locator('button[role="tab"]').count(), 14);
  }
  await page.locator('button[role="tab"][data-tab="Resumen"]').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('button[role="tab"][data-tab="Resumen"]').getAttribute('aria-selected'), 'true');
  await page.locator('[aria-label="Orientación por etapa"]').getByText('Siguiente paso orientativo').waitFor();
  await page.locator('[aria-label="Orientación por etapa"]').getByRole('button', {name:'Completar planificación'}).click();
  assert.equal(await form.locator('[name="purchaseRoute"]').isVisible(), true);
  await form.getByRole('button', {name:'Cancelar'}).click();
  await page.locator('button[role="tab"][data-tab="Resumen"]').focus();
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('button[role="tab"][data-tab="RFI"]').getAttribute('aria-selected'), 'true');
  assert.equal(await page.locator('button[role="tab"][data-tab="RFI"]').evaluate(e => e === document.activeElement), true);
  await page.evaluate(async () => {
    const p = processes.find(x => x.id === 'QA-PLAN-1');
    Object.assign(p, {recurrent:'Sí', endDate:'2028-12-31', leadDays:365, successor:'QA-PLAN-2'});
    await tx('processes','readwrite',s=>s.put(p)); await refresh(); render();
  });
  await page.locator('button[role="tab"][data-tab="Continuidad"]').click();
  await page.getByText(/Fecha orientativa para iniciar la preparación: 01-01-2028/).waitFor();
  await page.getByText(/Sucesor registrado: QA-PLAN-2/).waitFor();
  await page.getByText(/no acredita cobertura contractual efectiva/).waitFor();
  await page.getByRole('button', {name:'Editar datos de continuidad'}).click();
  assert.equal(await form.locator('[name="recurrent"]').isVisible(), true);
  await form.getByRole('button', {name:'Cancelar'}).click();
  await page.evaluate(async () => {const p=processes.find(x=>x.id==='QA-PLAN-1');p.leadDays=0;await tx('processes','readwrite',s=>s.put(p));await refresh();render()});
  await page.getByText(/Anticipación: 0 días/).waitFor();
  await page.locator('button[role="tab"][data-tab="Finanzas"]').click();
  assert.equal(await page.locator('.ux-tabla-ayuda').first().isVisible(), true);
  assert.equal(await page.locator('.tablewrap[role="region"][tabindex="0"]').count() > 0, true);
  const botonPagoMovil = page.locator('.ux-movimientos-financieros').getByRole('row').filter({hasText:'Pago A'}).getByRole('button', {name:'Ver / editar movimiento'});
  const cajaPagoMovil = await botonPagoMovil.boundingBox();
  assert.ok(cajaPagoMovil && cajaPagoMovil.x >= 0 && cajaPagoMovil.x + cajaPagoMovil.width <= 390);
  const origenMovil = page.locator('.ux-movimientos-financieros').getByRole('row').filter({hasText:'Pago A'}).getByRole('button', {name:'Ver factura de origen: Factura A'});
  const cajaOrigen = await origenMovil.boundingBox();
  assert.ok(cajaOrigen && cajaOrigen.x >= 0 && cajaOrigen.x + cajaOrigen.width <= 390);
  await origenMovil.click();
  assert.equal(await actividad.locator('[name="type"]').inputValue(), 'Factura');
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  await botonPagoMovil.click();
  assert.equal(await actividad.locator('[name="type"]').inputValue(), 'Pago');
  await actividad.getByRole('button', {name:'Cancelar'}).click();
  await page.locator('button[data-act="back"]').first().click();
  const buscarMovil = page.getByRole('searchbox', {name:'Buscar proceso o responsable'});
  await buscarMovil.fill('QA-PLAN-2');
  await page.getByRole('row').filter({hasText:'QA-PLAN-2'}).waitFor();
  await page.getByRole('heading', {name:'1 proceso', exact:true}).waitFor();
  assert.equal(await page.getByRole('row').filter({hasText:'QA-PLAN-1'}).count(), 0);
  await page.locator('button[data-act="clear"]').click();
  assert.equal(await buscarMovil.inputValue(), '');
  assert.equal(await page.locator('.ux-filtros-activos').count(), 0);
  await page.getByRole('row').filter({hasText:'QA-PLAN-1'}).waitFor();
  const abrirMovil = page.getByRole('row').filter({hasText:'QA-PLAN-1'}).getByRole('button', {name:'Abrir ficha 360°'});
  const cajaMovil = await abrirMovil.boundingBox();
  assert.ok(cajaMovil && cajaMovil.x >= 0 && cajaMovil.x + cajaMovil.width <= 390);
  if (!await page.locator('#nav').evaluate(e => e.classList.contains('open'))) await page.locator('#navtoggle').click();
  await page.locator('#nav button').filter({hasText:'Inicio'}).click();
  assert.equal(await page.locator('#navtoggle').getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#nav').evaluate(e => e.classList.contains('open')), false);
  assert.equal(await page.locator('#title').textContent(), 'Inicio');
  assert.deepEqual(errores, []);
  await context.close();
  // Respaldo y restauración completos entre navegadores aislados, con adjunto ficticio.
  const origen = await browser.newContext({viewport:{width:1440,height:900}, acceptDownloads:true});
  const primeraPagina = await origen.newPage();
  await primeraPagina.goto('http://127.0.0.1:4174/', {waitUntil:'networkidle'});
  await primeraPagina.locator('button[data-act="new"]').first().click();
  await primeraPagina.locator('#processform [name="id"]').fill('QA-RESP-1');
  await primeraPagina.locator('#processform [name="name"]').fill('Respaldo ficticio');
  await primeraPagina.locator('#processform').getByRole('button', {name:'Guardar proceso'}).click();
  await primeraPagina.locator('#dialog').waitFor({state:'hidden'});
  await primeraPagina.locator('#nav button').filter({hasText:'Cartera'}).click();
  await primeraPagina.getByRole('row').filter({hasText:'QA-RESP-1'}).getByRole('button', {name:'Abrir'}).click();
  await primeraPagina.locator('button[role="tab"][data-tab="RFI"]').click();
  await primeraPagina.locator('#app button[data-act="addrecord"]').first().click();
  await primeraPagina.locator('#recordform [name="detail"]').fill('RFI ficticio con adjunto');
  await primeraPagina.locator('#recordform input[type="file"]').setInputFiles({name:'ejemplo.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4 prueba aislada')});
  await primeraPagina.locator('#recordform').getByRole('button', {name:'Guardar registro'}).click();
  await primeraPagina.locator('#dialog').waitFor({state:'hidden'});
  await primeraPagina.locator('#nav button').filter({hasText:'Reportes'}).click();
  const selectorReporte = primeraPagina.locator('#reporte-tipo');
  await selectorReporte.focus();
  await selectorReporte.selectOption('finanzas');
  assert.equal(await selectorReporte.evaluate(e=>e===document.activeElement), true);
  await primeraPagina.getByText('1 proceso incluido', {exact:false}).waitFor();
  await primeraPagina.getByText('Facturado neto: facturas menos notas de crédito.', {exact:false}).waitFor();
  await primeraPagina.setViewportSize({width:390,height:844});
  const filaReporte = primeraPagina.getByRole('row').filter({hasText:'QA-RESP-1'});
  await filaReporte.waitFor();
  const enlaceReporte = filaReporte.getByRole('button', {name:'Abrir expediente'});
  const ubicacion = await enlaceReporte.boundingBox();
  assert.ok(ubicacion && ubicacion.x >= 0 && ubicacion.x + ubicacion.width <= 390);
  assert.equal(await filaReporte.getByText('No informado').count() > 0, true);
  await enlaceReporte.click();
  assert.equal(await primeraPagina.locator('#title').textContent(), 'Ficha 360°');
  await primeraPagina.locator('button[data-act="back"]').first().click();
  assert.equal(await primeraPagina.locator('#title').textContent(), 'Reportes');
  assert.equal(await primeraPagina.locator('#reporte-tipo').inputValue(), 'finanzas');
  await primeraPagina.setViewportSize({width:1440,height:900});
  const [reporte] = await Promise.all([
    primeraPagina.waitForEvent('download'),
    primeraPagina.getByRole('button', {name:'Descargar CSV'}).click()
  ]);
  assert.match(readFileSync(await reporte.path(), 'utf8'), /QA-RESP-1/);
  await primeraPagina.getByRole('searchbox', {name:'Buscar proceso o responsable'}).fill('sin coincidencia');
  const [sinResultados] = await Promise.all([
    primeraPagina.waitForEvent('download'),
    primeraPagina.getByRole('button', {name:'Descargar CSV'}).click()
  ]);
  assert.doesNotMatch(readFileSync(await sinResultados.path(), 'utf8'), /QA-RESP-1/);
  await primeraPagina.locator('#nav button').filter({hasText:'Configuración y Respaldo'}).click();
  await primeraPagina.getByRole('heading', {name:'1. Guardar una copia'}).waitFor();
  await primeraPagina.getByRole('heading', {name:'2. Revisar o restaurar una copia'}).waitFor();
  assert.equal(await primeraPagina.evaluate(() => !!(document.querySelector('.ux-backup-paso .notice').compareDocumentPosition(document.querySelector('#importfile')) & Node.DOCUMENT_POSITION_FOLLOWING)), true);
  await primeraPagina.getByRole('button', {name:'Agregar copia QA sin reemplazar'}).waitFor();
  const [descarga] = await Promise.all([
    primeraPagina.waitForEvent('download'),
    primeraPagina.getByRole('button', {name:'Exportar respaldo JSON'}).click()
  ]);
  const contenido = readFileSync(await descarga.path());
  const copia = JSON.parse(contenido.toString('utf8'));
  assert.equal(copia.processes.length, 1);
  assert.equal(copia.records.length, 1);
  assert.equal(copia.records[0].recordArea, 'RFI');
  assert.match(copia.records[0].recordAttachment, /ejemplo\.pdf/);
  const destino = await browser.newContext({viewport:{width:1440,height:900}});
  const segundaPagina = await destino.newPage();
  await segundaPagina.goto('http://127.0.0.1:4174/', {waitUntil:'networkidle'});
  await segundaPagina.locator('#nav button').filter({hasText:'Configuración y Respaldo'}).click();
  await segundaPagina.locator('#importfile').setInputFiles({name:'respaldo-qa.json',mimeType:'application/json',buffer:contenido});
  await segundaPagina.locator('#backup-preview').getByText(/1 procesos y 1 registros/).waitFor();
  const confirmacion = segundaPagina.waitForEvent('dialog').then(async d=>{const texto=d.message();await d.accept();return texto});
  await segundaPagina.getByRole('button', {name:'Validar y restaurar (reemplaza datos)'}).click();
  assert.match(await confirmacion, /reemplazarán/);
  await segundaPagina.waitForFunction(() => processes.some(p=>p.id==='QA-RESP-1') && records.some(r=>r.detail==='RFI ficticio con adjunto'));
  assert.equal(await segundaPagina.evaluate(() => records[0].recordAttachment), copia.records[0].recordAttachment);
  assert.equal(await segundaPagina.evaluate(() => records[0].recordArea), 'RFI');
  await origen.close(); await destino.close();
  console.log('Planificación, edición y advertencia de similares validadas con datos ficticios.');
} finally {
  await browser.close();
}
execFileSync(process.execPath, [fileURLToPath(new URL('./documentos-ux.e2e.js', import.meta.url))], {stdio:'inherit'});
