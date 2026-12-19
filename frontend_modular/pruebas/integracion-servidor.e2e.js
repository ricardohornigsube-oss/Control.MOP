import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({headless:true});
try {
  const context = await browser.newContext({viewport:{width:1440,height:900}});
  const page = await context.newPage();
  const errores = [];
  page.on('pageerror', error => errores.push(error.message));
  await page.goto('http://127.0.0.1:8765/', {waitUntil:'networkidle'});
  await page.locator('#loginForm [name="username"]').fill('admin');
  await page.locator('#loginForm [name="password"]').fill('clave-ficticia-exclusiva-para-pruebas');
  await page.locator('#loginForm button').click();
  await page.locator('#workspace:not([hidden])').waitFor();
  await page.goto('http://127.0.0.1:8765/modular/', {waitUntil:'networkidle'});
  await page.locator('aside[aria-label="Navegación"]').getByRole('button',{name:'Cartera',exact:true}).click();
  await page.getByText('Agregar servicio',{exact:true}).click();
  await page.locator('form').filter({hasText:'Guardar servicio'}).locator('input[name="name"]').fill('Fibra integración QA');
  await page.getByRole('button',{name:'Guardar servicio',exact:true}).click();
  await page.getByText('Servicio creado.',{exact:true}).waitFor();
  await page.getByText('Crear proceso',{exact:true}).click();
  const formulario = page.locator('form').filter({hasText:'Crear iniciativa'});
  await formulario.locator('[name="id"]').fill('QA-INTEGRADO-01');
  await formulario.locator('[name="name"]').fill('Proceso integrado QA');
  await formulario.locator('[name="service_id"]').selectOption({label:'Fibra integración QA'});
  await formulario.getByRole('button',{name:'Crear iniciativa'}).click();
  await page.getByText('Proceso creado como iniciativa.',{exact:true}).waitFor();
  await page.getByRole('row').filter({hasText:'QA-INTEGRADO-01'}).getByRole('button',{name:'Abrir'}).click();
  await page.getByRole('heading',{name:'Proceso integrado QA',exact:true}).waitFor();
  await page.getByRole('button',{name:'Servicio y renovaciones',exact:true}).click();
  await page.getByRole('heading',{name:'Servicio y renovaciones',exact:true}).waitFor();
  await page.getByRole('cell',{name:'QA-INTEGRADO-01 · Proceso integrado QA',exact:true}).waitFor();

  await page.getByRole('button',{name:'Resumen',exact:true}).click();
  await page.getByText('Actualizar identificadores y años',{exact:true}).click();
  await page.locator('input[name="rfi_id"]').fill('RFI-INT-QA');
  await page.getByRole('button',{name:'Guardar ID RFI'}).click();
  await page.getByText('Datos guardados en este proceso.',{exact:true}).waitFor();
  await page.locator('input[name="tender_id"]').fill('LIC-INT-QA');
  await page.getByRole('button',{name:'Guardar ID licitación'}).click();
  await page.waitForFunction(() => document.body.textContent.includes('LIC-INT-QA'));
  await page.getByRole('button',{name:'RFI',exact:true}).click();
  await page.getByText('Registrar consulta',{exact:true}).click();
  await page.locator('input[name="provider"]').fill('Empresa QA');
  await page.locator('input[name="question"]').fill('¿Cuál es el plazo ficticio?');
  await page.locator('input[name="question_date"]').fill('2026-01-05');
  await page.getByRole('button',{name:'Guardar consulta'}).click();
  await page.getByText('¿Cuál es el plazo ficticio?',{exact:true}).waitFor();
  await page.getByText('Registrar versión',{exact:true}).click();
  await page.locator('input[name="description"]').fill('Versión RFI ficticia');
  await page.getByRole('button',{name:'Guardar versión'}).click();
  await page.getByRole('heading',{name:'Versión 1 · Versión RFI ficticia'}).waitFor();
  await page.getByText('Adjuntar documento',{exact:true}).click();
  await page.locator('input[name="archivo"]').setInputFiles({name:'rfi-qa.txt',mimeType:'text/plain',buffer:Buffer.from('Archivo ficticio QA')});
  await page.getByRole('button',{name:'Adjuntar archivo'}).click();
  const adjunto=page.getByRole('link',{name:'rfi-qa.txt'});
  await adjunto.waitFor();
  const descarga=await page.request.get(new URL(await adjunto.getAttribute('href'),page.url()).toString());
  assert.equal(descarga.status(),200);
  assert.equal(await descarga.text(),'Archivo ficticio QA');
  await page.getByText('Agregar revisión',{exact:true}).click();
  await page.locator('input[name="reviewer"]').fill('Revisor ficticio');
  await page.locator('select[name="decision"]').selectOption('conforme');
  await page.locator('input[name="comment"]').fill('Revisión QA');
  await page.getByRole('button',{name:'Registrar revisión'}).click();
  await page.getByText(/Revisor ficticio · conforme · Revisión QA/).waitFor();
  const revisionRfi=page.locator('li').filter({hasText:'Revisor ficticio · conforme · Revisión QA'});
  await revisionRfi.getByText(/cuenta que registró: admin/i).waitFor();
  assert.match(await revisionRfi.textContent(),/Fecha del servidor: \\d{4}-\\d{2}-\\d{2}/);


  await page.getByRole('button',{name:'Licitación',exact:true}).click();
  await page.getByText('Registrar versión',{exact:true}).click();
  await page.locator('input[name="description"]').fill('Bases ficticias QA');
  await page.getByRole('button',{name:'Guardar versión'}).click();
  await page.getByRole('heading',{name:'Versión 1 · Bases ficticias QA'}).waitFor();
  await page.getByText('Agregar revisión',{exact:true}).click();
  const revisionBases=page.locator('form').filter({has:page.getByRole('button',{name:'Registrar revisión'})});
  for (const area of ['Tecnica','Abastecimiento','Juridica']) {
    await page.locator('select[name="area"]').selectOption(area);
    await page.locator('input[name="reviewer"]').fill('Revisor '+area);
    await page.locator('select[name="decision"]').selectOption('conforme');
    await revisionBases.locator('input[name="comment"]').fill('Conformidad ficticia '+area);
    await page.getByRole('button',{name:'Registrar revisión'}).click();
    await page.getByText(new RegExp('Revisor '+area+' · conforme · Conformidad ficticia')).waitFor();
  }

  const estadoBases=page.locator('[aria-label="Estado orientativo de la última versión"]');
  await estadoBases.getByText('Jurídica: Conformidad declarada',{exact:true}).waitFor();
  await page.locator('input[name="description"]').fill('Bases modificadas QA');
  await page.getByRole('button',{name:'Guardar versión'}).click();
  await page.getByRole('heading',{name:'Versión 2 · Bases modificadas QA'}).waitFor();
  await estadoBases.getByText('Contraparte técnica: Pendiente',{exact:true}).waitFor();
  await estadoBases.getByText('Abastecimiento: Pendiente',{exact:true}).waitFor();
  await estadoBases.getByText('Jurídica: Pendiente',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Contratos y pagos',exact:true}).click();
  await page.getByText('Crear contrato',{exact:true}).click();
  const contrato = page.locator('form').filter({hasText:'Crear contrato y cuotas'});
  await contrato.locator('[name="reference"]').fill('CT-INT-QA');
  await contrato.locator('[name="provider"]').fill('Proveedor ficticio');
  await contrato.locator('[name="start_date"]').fill('2026-01-01');
  await contrato.locator('[name="months"]').fill('2');
  await contrato.locator('[name="initial_amount"]').fill('200000');
  let enviosContrato=0;
  await page.route('**/api/contracts', async route=>{
    if(route.request().method()==='POST'){
      enviosContrato++;
      await new Promise(resolve=>setTimeout(resolve,300));
    }
    await route.continue();
  });
  await contrato.evaluate(form=>{form.requestSubmit();form.requestSubmit()});

  await page.getByText('Contrato y cuotas registrados.',{exact:true}).waitFor();
  assert.equal(enviosContrato,1,'Un doble envío no debe crear solicitudes simultáneas');
  await page.getByRole('heading',{name:'CT-INT-QA · Proveedor ficticio'}).waitFor();
  await page.getByText('Agregar anotación',{exact:true}).click();
  const libro=page.locator('section[aria-label="Libro de implementación de CT-INT-QA"]');
  await libro.locator('[name="subject"]').fill('Hito ficticio QA');
  await libro.locator('[name="details"]').fill('Implementación completada en entorno de prueba');
  await libro.getByRole('button',{name:'Guardar anotación'}).click();
  await libro.getByText('Hito ficticio QA',{exact:true}).waitFor();
  await page.getByText('Registrar movimiento en cuota 1',{exact:true}).click();
  const movimiento = page.locator('details').filter({has:page.getByText('Registrar movimiento en cuota 1',{exact:true})}).locator('form');
  await movimiento.locator('[name="amount"]').fill('100000');
  await movimiento.locator('[name="reference"]').fill('FACT-QA-1');
  await movimiento.getByRole('button',{name:'Registrar movimiento'}).click();
  await page.getByText('Ver movimientos de cuota 1 (1)',{exact:true}).waitFor();
  await movimiento.locator('[name="type"]').selectOption('pago');
  await movimiento.locator('[name="source_id"]').selectOption({index:1});
  await movimiento.locator('[name="amount"]').fill('60000');
  await movimiento.locator('[name="reference"]').fill('PAGO-QA-1');
  await movimiento.getByRole('button',{name:'Registrar movimiento'}).click();
  await page.getByText('Ver movimientos de cuota 1 (2)',{exact:true}).waitFor();
  await movimiento.locator('[name="type"]').selectOption('reverso');
  await movimiento.locator('[name="source_id"]').selectOption({index:1});
  await movimiento.locator('[name="amount"]').fill('10000');
  await movimiento.locator('[name="reference"]').fill('REV-QA-1');
  await movimiento.getByRole('button',{name:'Registrar movimiento'}).click();
  await page.getByText('Ver movimientos de cuota 1 (3)',{exact:true}).waitFor();
  const cuotaUno = page.getByRole('row').filter({hasText:'1 · 2026-01-01'});
  await cuotaUno.waitFor();
  const celdas = await cuotaUno.locator('td').allTextContents();
  assert.deepEqual(celdas.slice(1).map(t=>t.replace(/\s/g,'')), ['$100.000','$100.000','$50.000','$50.000']);

  await movimiento.locator('[name="type"]').selectOption('pago');
  await movimiento.locator('[name="source_id"]').selectOption({index:1});
  await movimiento.locator('[name="amount"]').fill('50001');
  await movimiento.locator('[name="reference"]').fill('PAGO-EXCESIVO-QA');
  const respuestaRechazada = page.waitForResponse(r=>r.url().endsWith('/api/financial-movements') && r.request().method()==='POST');
  await movimiento.getByRole('button',{name:'Registrar movimiento'}).click();
  assert.equal((await respuestaRechazada).status(),400);
  await page.getByText('Movimiento inválido o monto excede el documento relacionado',{exact:true}).waitFor();
  assert.equal(await page.getByText('Ver movimientos de cuota 1 (3)',{exact:true}).count(),1);
  const saldosTrasRechazo=await cuotaUno.locator('td').allTextContents();
  assert.deepEqual(saldosTrasRechazo,celdas);

  // El servidor guarda, pero el cliente recibe un error simulado.
  await page.route('**/api/financial-movements', async route=>{
    const real=await route.fetch();
    assert.equal(real.status(),201);
    await route.fulfill({status:503,contentType:'application/json',body:'{"error":"respuesta simulada"}'});
  }, {times:1});
  await movimiento.locator('[name="amount"]').fill('1000');
  await movimiento.locator('[name="reference"]').fill('RESPUESTA-PERDIDA-QA');
  await movimiento.getByRole('button',{name:'Registrar movimiento'}).click();
  await page.getByText('No se pudo confirmar el resultado. Revisa el registro antes de volver a enviarlo.',{exact:true}).waitFor();
  const estadoReal=await page.request.get('http://127.0.0.1:8765/api/contracts?process=QA-INTEGRADO-01');
  const body=await estadoReal.json();
  const guardados=body.contracts[0].installments[0].movements.filter(m=>m.reference==='RESPUESTA-PERDIDA-QA');
  assert.equal(guardados.length,1,'La operación pudo guardarse pese a no confirmarse en pantalla');
  await page.getByRole('button',{name:'Volver a la cartera',exact:true}).click();
  await page.getByRole('row').filter({hasText:'QA-INTEGRADO-01'}).waitFor();
  assert.deepEqual(errores,[]);
  await context.close();
  console.log('Ingreso, creación y reapertura contra servidor SQLite de prueba verificados.');
} finally {
  await browser.close();
}
