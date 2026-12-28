import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const navegador = await chromium.launch({headless:true});
try {
  const contexto = await navegador.newContext({viewport:{width:1440,height:900}});
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', e => errores.push(e.message));
  await pagina.goto('http://127.0.0.1:4174/', {waitUntil:'networkidle'});
  for (const [id,nombre] of [['QA-VAL-1','Proceso de validación'],['QA-VAL-2','Otro proceso']]) {
    await pagina.locator('button[data-act="new"]').first().click();
    await pagina.locator('#processform [name="id"]').fill(id);
    await pagina.locator('#processform [name="name"]').fill(nombre);
    await pagina.locator('#processform').getByRole('button', {name:'Guardar proceso'}).click();
    await pagina.locator('#dialog').waitFor({state:'hidden'});
  }
  await pagina.locator('#nav button').filter({hasText:'Cartera'}).click();
  await pagina.getByRole('row').filter({hasText:'QA-VAL-1'}).getByRole('button', {name:'Abrir'}).click();
  await pagina.getByText('Más secciones del expediente', {exact:true}).click();
  await pagina.locator('button[role="tab"][data-tab="Validaciones"]').click();
  const guia = pagina.locator('.ux-validaciones-guia');
  await guia.getByText('Aún no hay validaciones registradas.', {exact:true}).first().waitFor();
  await guia.getByText('no las verifica', {exact:false}).waitFor();
  const actividad = pagina.locator('#recordform');
  async function registrar(boton,tipo,detalle,persona,area,estado) {
    await pagina.getByRole('button', {name:boton,exact:true}).click();
    assert.equal(await actividad.locator('[name="type"]').inputValue(), tipo);
    await actividad.locator('[name="detail"]').fill(detalle);
    await actividad.locator('[name="responsible"]').fill(persona);
    await actividad.locator('[name="reviewArea"]').fill(area);
    await actividad.locator('[name="recordStatus"]').selectOption(estado);
    await actividad.getByRole('button', {name:'Guardar registro'}).click();
    await pagina.locator('#dialog').waitFor({state:'hidden'});
  }
  await registrar('+ Registrar validación RFI','Validación RFI','Revisión RFI QA','Revisor RFI','Contraparte técnica','Pendiente');
  await registrar('+ Registrar validación de licitación','Validación licitación','Abastecimiento QA','Revisora Abastecimiento','Abastecimiento','Aprobado');
  await registrar('+ Registrar validación de licitación','Validación licitación','Jurídica QA','Revisor Jurídico','juridica','Pendiente');
  const rfi = guia.locator('.ux-validaciones-tarjeta').filter({hasText:'RFI'});
  const licitacion = guia.locator('.ux-validaciones-tarjeta').filter({hasText:'Licitación'});
  await rfi.getByText('0 de 1 validación registrada está marcada como aprobada.', {exact:true}).waitFor();
  await licitacion.getByText('1 de 2 validaciones registradas están marcadas como aprobadas.', {exact:true}).waitFor();
  await licitacion.getByText('selecciona «Jurídica» con tilde', {exact:false}).waitFor();
  assert.equal(await pagina.evaluate(() => records.find(r=>r.detail==='Jurídica QA').recordArea), 'Licitación');
  await pagina.evaluate(async () => {
    await tx('records','readwrite',s=>s.put({id:'qa-validacion-otro',processId:'QA-VAL-2',type:'Validación RFI',detail:'Validación de otro proceso',recordStatus:'Aprobado'}));
    await refresh(); render();
  });
  assert.equal(await pagina.getByText('Validación de otro proceso', {exact:false}).count(), 0);
  const filtro = pagina.getByLabel('Mostrar validaciones');
  await filtro.selectOption('rfi');
  await pagina.getByText('Mostrando 1 de 3 validaciones de este proceso.', {exact:true}).waitFor();
  assert.equal(await pagina.getByRole('row').filter({hasText:'Abastecimiento QA'}).isVisible(), false);
  await filtro.selectOption('revisar');
  await pagina.getByText('Mostrando 2 de 3 validaciones de este proceso.', {exact:true}).waitFor();
  await filtro.selectOption('revisar');
  await pagina.setViewportSize({width:390,height:844});
  const fila = pagina.getByRole('row').filter({hasText:'Jurídica QA'});
  const editar = fila.getByRole('button', {name:'Editar'});
  const caja = await editar.boundingBox();
  assert.ok(caja && caja.x >= 0 && caja.x+caja.width <= 390);
  await editar.click();
  await actividad.locator('[name="reviewArea"]').fill('Jurídica');
  await actividad.locator('[name="recordStatus"]').selectOption('Aprobado');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  await pagina.locator('#dialog').waitFor({state:'hidden'});
  await licitacion.getByText('2 de 2 validaciones registradas están marcadas como aprobadas.', {exact:true}).waitFor();
  await pagina.getByText('Mostrando 1 de 3 validaciones de este proceso.', {exact:true}).waitFor();
  assert.equal(await fila.isVisible(), false);
  assert.equal(await pagina.evaluate(() => validationReady('QA-VAL-1','Validación licitación')), true);
  assert.equal(await pagina.evaluate(() => validationReady('QA-VAL-1','Validación RFI')), false);
  await filtro.selectOption('aprobadas');
  await pagina.getByText('Mostrando 2 de 3 validaciones de este proceso.', {exact:true}).waitFor();
  const proceso = pagina.locator('#processform');
  await pagina.locator('button[data-act="edit"]').click();
  await proceso.getByText('RFI · completar cuando corresponda', {exact:true}).click();
  await proceso.locator('[name="rfiId"]').fill('QA-RFI-VALIDACION');
  await proceso.locator('[name="stage"]').selectOption('Publicación RFI registrada');
  await proceso.getByRole('button', {name:'Guardar proceso'}).click();
  await pagina.locator('#formerror').getByText('Registre al menos un validador RFI', {exact:false}).waitFor();
  await proceso.getByRole('button', {name:'Cancelar'}).click();
  await filtro.selectOption('rfi');
  await pagina.getByRole('row').filter({hasText:'Revisión RFI QA'}).getByRole('button', {name:'Editar'}).click();
  await actividad.locator('[name="recordStatus"]').selectOption('Aprobado');
  await actividad.getByRole('button', {name:'Guardar registro'}).click();
  await pagina.locator('#dialog').waitFor({state:'hidden'});
  await pagina.locator('button[data-act="edit"]').click();
  await proceso.getByText('RFI · completar cuando corresponda', {exact:true}).click();
  await proceso.locator('[name="rfiId"]').fill('QA-RFI-VALIDACION');
  await proceso.locator('[name="stage"]').selectOption('Publicación RFI registrada');
  await proceso.getByRole('button', {name:'Guardar proceso'}).click();
  await pagina.locator('#dialog').waitFor({state:'hidden'});
  assert.equal(await pagina.evaluate(() => processes.find(p=>p.id==='QA-VAL-1').stage), 'Publicación RFI registrada');
  assert.deepEqual(errores, []);
  await contexto.close();
  console.log('Validaciones por etapa, filtros y reglas internas comprobados con datos ficticios.');
} finally {
  await navegador.close();
}
