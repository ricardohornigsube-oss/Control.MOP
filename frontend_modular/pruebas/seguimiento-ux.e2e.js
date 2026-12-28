import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const navegador = await chromium.launch({headless:true});
try {
  const contexto = await navegador.newContext({viewport:{width:1440,height:900}});
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', e => errores.push(e.message));
  await pagina.goto('http://127.0.0.1:4174/', {waitUntil:'networkidle'});
  for (const [id,nombre,servicio] of [['QA-SEG-1','Conectividad ficticia','Servicio A'],['QA-SEG-2','Licencias ficticias','Servicio B']]) {
    await pagina.locator('button[data-act="new"]').first().click();
    const form=pagina.locator('#processform');
    await form.locator('[name="id"]').fill(id);
    await form.locator('[name="name"]').fill(nombre);
    await form.locator('[name="serviceKey"]').fill(servicio);
    await form.getByRole('button', {name:'Guardar proceso'}).click();
    await pagina.locator('#dialog').waitFor({state:'hidden'});
  }
  await pagina.locator('#nav button').filter({hasText:'Cartera'}).click();
  await pagina.getByRole('row').filter({hasText:'QA-SEG-1'}).getByRole('button', {name:'Abrir'}).click();
  const actividad = pagina.locator('#recordform');
  async function agregar(etapa,tipo,detalle,persona,fecha,estado) {
    await pagina.locator(`button[role="tab"][data-tab="${etapa}"]`).click();
    await pagina.locator('#app button[data-act="addrecord"]').first().click();
    await actividad.locator('[name="type"]').selectOption(tipo);
    await actividad.locator('[name="detail"]').fill(detalle);
    await actividad.getByText('Responsables y revisión', {exact:true}).click();
    await actividad.locator('[name="responsible"]').fill(persona);
    await actividad.locator('[name="dueDate"]').fill(fecha);
    await actividad.locator('[name="recordStatus"]').selectOption(estado);
    if (await actividad.locator('[name="provider"]').isVisible()) await actividad.locator('[name="provider"]').fill('Oferente ficticio');
    await actividad.getByRole('button', {name:'Guardar registro'}).click();
    await pagina.locator('#dialog').waitFor({state:'hidden'});
  }
  await agregar('RFI','Pregunta RFI','Consulta pendiente QA','Ana QA','2028-01-10','Pendiente');
  await agregar('Licitación','Pregunta licitación','Aclaración pendiente QA','Bruno QA','2028-02-10','Pendiente');
  await agregar('RFI','Respuesta RFI','Respuesta completada QA','Clara QA','2028-03-10','Completado');
  assert.equal(await pagina.evaluate(() => records.find(r=>r.detail==='Consulta pendiente QA').recordArea), 'RFI');
  await pagina.getByRole('button', {name:'Ver plazos del proceso'}).click();
  const cronograma=pagina.locator('section.panel').filter({has:pagina.getByRole('heading',{name:'Cronograma y tareas'})});
  assert.equal(await cronograma.locator('tbody tr').count(), 3);
  const consulta=cronograma.getByRole('row').filter({hasText:'Consulta pendiente QA'});
  await consulta.getByText('Ana QA', {exact:true}).waitFor();
  await consulta.getByText('2028-01-10', {exact:true}).waitFor();
  await cronograma.getByRole('row').filter({hasText:'Respuesta completada QA'}).getByText('Cerrado', {exact:true}).waitFor();
  await pagina.locator('button[data-act="back"]').first().click();
  await pagina.getByRole('row').filter({hasText:'QA-SEG-2'}).getByRole('button', {name:'Abrir'}).click();
  await agregar('RFI','Pregunta RFI','Actividad de otro proceso','Otra persona','2028-01-11','Pendiente');
  await pagina.locator('#nav button').filter({hasText:'Inicio'}).click();
  await pagina.locator('details.advanced summary').first().click();
  await pagina.locator('select[data-filter="serviceKey"]').selectOption({label:'Servicio A'});
  const pendientes=pagina.locator('section.panel').filter({has:pagina.getByRole('heading',{name:'Pendientes y vencimientos'})});
  await pendientes.getByText('2 pendientes', {exact:true}).waitFor();
  await pendientes.getByText('Consulta pendiente QA', {exact:true}).waitFor();
  await pendientes.getByText('Aclaración pendiente QA', {exact:true}).waitFor();
  assert.equal(await pendientes.getByText('Respuesta completada QA', {exact:true}).count(), 0);
  assert.equal(await pendientes.getByText('Actividad de otro proceso', {exact:true}).count(), 0);
  await pagina.setViewportSize({width:390,height:844});
  const revisar=pendientes.getByRole('button', {name:'Revisar actividad: Consulta pendiente QA · QA-SEG-1'});
  const caja=await revisar.boundingBox();
  assert.ok(caja && caja.x >= 0 && caja.x+caja.width <= 390);
  await revisar.click();
  assert.equal(await actividad.locator('[name="detail"]').inputValue(), 'Consulta pendiente QA');
  assert.equal(await actividad.locator('[name="responsible"]').inputValue(), 'Ana QA');
  assert.equal(await actividad.locator('[name="dueDate"]').inputValue(), '2028-01-10');
  await actividad.getByText('Responsables y revisión', {exact:true}).click();
  await actividad.locator('[name="recordStatus"]').selectOption('Completado');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  await pagina.locator('#dialog').waitFor({state:'hidden'});
  await cronograma.getByRole('row').filter({hasText:'Consulta pendiente QA'}).getByText('Cerrado', {exact:true}).waitFor();
  await pagina.locator('#navtoggle').click();
  await pagina.locator('#nav button').filter({hasText:'Inicio'}).click();
  await pendientes.getByText('1 pendiente', {exact:true}).waitFor();
  assert.equal(await pendientes.getByText('Consulta pendiente QA', {exact:true}).count(), 0);
  await pagina.evaluate(async () => {
    await tx('records','readwrite',s=>s.put({id:'qa-seg-fecha-invalida',processId:'QA-SEG-1',type:'Pregunta RFI',detail:'Plazo inválido ficticio',recordArea:'RFI',dueDate:'2028-02-31',recordStatus:'Pendiente'}));
    await refresh(); render();
  });
  await pendientes.getByText('2 pendientes', {exact:true}).waitFor();
  await pendientes.getByRole('row').filter({hasText:'Plazo inválido ficticio'}).getByText('Fecha de vencimiento inválida; revisar', {exact:false}).waitFor();
  assert.deepEqual(errores, []);
  await contexto.close();
  console.log('Responsables, vencimientos y seguimiento integrado comprobados con datos ficticios.');
} finally {
  await navegador.close();
}
