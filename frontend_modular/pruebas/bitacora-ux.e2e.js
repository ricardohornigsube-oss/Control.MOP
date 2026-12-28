import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const navegador = await chromium.launch({headless:true});
try {
  const contexto = await navegador.newContext({viewport:{width:1440,height:900}});
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', error => errores.push(error.message));
  await pagina.goto('http://127.0.0.1:4174/', {waitUntil:'networkidle'});
  for (const [id,nombre] of [['QA-BIT-1','Servicio ficticio'],['QA-BIT-2','Otro servicio']]) {
    await pagina.locator('button[data-act="new"]').first().click();
    await pagina.locator('#processform [name="id"]').fill(id);
    await pagina.locator('#processform [name="name"]').fill(nombre);
    await pagina.locator('#processform').getByRole('button', {name:'Guardar proceso'}).click();
    await pagina.locator('#dialog').waitFor({state:'hidden'});
  }
  await pagina.evaluate(async () => {
    const t=db.transaction('records','readwrite'), s=t.objectStore('records');
    for (const r of [
      {id:'qa-brfi',processId:'QA-BIT-1',type:'Tarea',recordArea:'RFI',detail:'Revisar consulta',responsible:'Ana QA',date:'2028-01-10'},
      {id:'qa-blic',processId:'QA-BIT-1',type:'Licitación',recordArea:'Licitación',detail:'Bases técnicas',responsible:'Bruno QA',date:'2028-02-15'},
      {id:'qa-bcont',processId:'QA-BIT-1',type:'Contrato',recordArea:'Contrato y operación',detail:'Contrato sin fecha'},
      {id:'qa-bant',processId:'QA-BIT-1',type:'Tarea',detail:'Registro antiguo sin área',date:'2028-01-20'},
      {id:'qa-bfact',processId:'QA-BIT-1',type:'Factura',detail:'Factura histórica',date:'2028-03-01'},
      {id:'qa-botro',processId:'QA-BIT-2',type:'Tarea',recordArea:'RFI',detail:'Registro de otro proceso',date:'2028-01-10'}
    ]) s.put(r);
    await new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=no});
    await refresh(); render();
  });
  await pagina.locator('#nav button').filter({hasText:'Cartera'}).click();
  await pagina.getByRole('row').filter({hasText:'QA-BIT-1'}).getByRole('button', {name:'Abrir'}).click();
  await pagina.getByText('Más secciones del expediente', {exact:true}).click();
  await pagina.locator('button[role="tab"][data-tab="Bitácora completa"]').click();
  const panel = pagina.locator('section.panel').filter({has:pagina.getByRole('heading',{name:'Bitácora completa del expediente'})});
  const filtro = panel.locator('.ux-filtro-bitacora');
  const tabla = panel.locator('.ux-bitacora-tabla');
  await filtro.getByText('Mostrando 5 de 5 registros de este proceso.', {exact:true}).waitFor();
  assert.equal(await panel.getByText('Registro de otro proceso', {exact:false}).count(), 0);
  await tabla.getByRole('row').filter({hasText:'Registro antiguo sin área'}).getByText('Etapa sin definir', {exact:true}).waitFor();
  await tabla.getByRole('row').filter({hasText:'Factura histórica'}).getByText('Etapa sugerida por tipo: Finanzas', {exact:true}).waitFor();
  assert.equal(await pagina.evaluate(() => records.find(r=>r.id==='qa-bant').recordArea || ''), '');
  await filtro.getByRole('combobox', {name:'Etapa',exact:true}).selectOption('RFI');
  await filtro.getByText('Mostrando 1 de 5 registros de este proceso.', {exact:true}).waitFor();
  assert.equal(await tabla.getByRole('row').filter({hasText:'Revisar consulta'}).isVisible(), true);
  assert.equal(await tabla.locator('tbody tr').filter({hasText:'Bases técnicas'}).isVisible(), false);
  await filtro.getByRole('combobox', {name:'Etapa',exact:true}).selectOption('');
  await filtro.getByLabel('Buscar en la bitácora').fill('tecnicas');
  await filtro.getByText('Mostrando 1 de 5 registros de este proceso.', {exact:true}).waitFor();
  assert.equal(await tabla.getByRole('row').filter({hasText:'Bases técnicas'}).isVisible(), true);
  await filtro.getByLabel('Buscar en la bitácora').fill('');
  await filtro.getByText('Filtrar por fechas · opcional', {exact:true}).click();
  await filtro.getByLabel('Desde', {exact:true}).fill('2028-01-01');
  await filtro.getByLabel('Hasta', {exact:true}).fill('2028-01-31');
  await filtro.getByText('Mostrando 2 de 5 registros de este proceso.', {exact:true}).waitFor();
  assert.equal(await tabla.locator('tbody tr').filter({hasText:'Contrato sin fecha'}).isVisible(), false);
  await pagina.evaluate(async () => {
    await tx('records','readwrite',s=>s.put({id:'qa-fecha-invalida',processId:'QA-BIT-1',type:'Tarea',detail:'Fecha imposible',date:'2028-02-31'}));
    await refresh(); render();
  });
  await filtro.getByText('Mostrando 2 de 6 registros de este proceso.', {exact:true}).waitFor();
  assert.equal(await tabla.locator('tbody tr').filter({hasText:'Fecha imposible'}).isVisible(), false);
  await filtro.getByLabel('Desde', {exact:true}).fill('2028-04-01');
  await filtro.getByText('La fecha «Desde» no puede ser posterior a «Hasta».', {exact:true}).waitFor();
  await filtro.getByRole('button', {name:'Limpiar filtros de bitácora'}).click();
  await filtro.getByText('Mostrando 6 de 6 registros de este proceso.', {exact:true}).waitFor();
  await tabla.getByRole('row').filter({hasText:'Fecha imposible'}).getByText('Fecha no válida; revisar', {exact:true}).waitFor();
  await filtro.getByRole('combobox', {name:'Etapa',exact:true}).selectOption('RFI');
  await pagina.locator('button[role="tab"][data-tab="RFI"]').click();
  await pagina.getByText('Más secciones del expediente', {exact:true}).click();
  await pagina.locator('button[role="tab"][data-tab="Bitácora completa"]').click();
  assert.equal(await filtro.getByRole('combobox', {name:'Etapa',exact:true}).inputValue(), 'RFI');
  await pagina.setViewportSize({width:390,height:844});
  const fila = tabla.getByRole('row').filter({hasText:'Revisar consulta'});
  const boton = fila.getByRole('button', {name:'Ver / editar'});
  const caja = await boton.boundingBox();
  assert.ok(caja && caja.x >= 0 && caja.x+caja.width <= 390);
  await boton.click();
  assert.equal(await pagina.locator('#recordform [name="detail"]').inputValue(), 'Revisar consulta');
  await pagina.locator('#recordform').getByRole('button', {name:'Cancelar'}).click();
  assert.deepEqual(errores, []);
  await contexto.close();
  console.log('Búsqueda, etapas, fechas y separación de la bitácora comprobadas con datos ficticios.');
} finally {
  await navegador.close();
}
