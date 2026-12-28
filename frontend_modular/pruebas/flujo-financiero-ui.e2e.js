import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const navegador = await chromium.launch({headless:true});
try {
  const contexto = await navegador.newContext({viewport:{width:1440,height:900}});
  const pagina = await contexto.newPage();
  const errores = [];
  pagina.on('pageerror', error => errores.push(error.message));
  await pagina.goto(process.env.MOP_QA_URL || 'http://127.0.0.1:4174/', {waitUntil:'networkidle'});
  await pagina.locator('button[data-act="new"]').first().click();
  const proceso = pagina.locator('#processform');
  await proceso.locator('[name="id"]').fill('QA-FLUJO-UI');
  await proceso.locator('[name="name"]').fill('Servicio de prueba de pagos');
  await proceso.locator('[name="serviceKey"]').fill('Conectividad ficticia');
  await proceso.getByRole('button', {name:'Guardar proceso'}).click();
  await pagina.locator('#dialog').waitFor({state:'hidden'});
  await pagina.locator('#nav button').filter({hasText:'Cartera'}).click();
  await pagina.getByRole('row').filter({hasText:'QA-FLUJO-UI'}).getByRole('button',{name:'Abrir'}).click();
  await pagina.locator('button[role="tab"][data-tab="Finanzas"]').click();
  const accesos = pagina.locator('[aria-label="Acciones guiadas de facturación y pago"]');
  assert.equal(await accesos.getByRole('button',{name:'Registrar factura'}).isDisabled(), true);
  assert.equal(await accesos.getByRole('button',{name:'Registrar pago'}).isDisabled(), true);
  await accesos.getByText('Para registrar una factura, primero agrega o genera una cuota.').waitFor();
  await pagina.getByRole('button',{name:'Revisar datos del contrato'}).click();
  await proceso.locator('[name="contractAmount"]').fill('2000');
  await proceso.locator('[name="contractMonths"]').fill('2');
  await proceso.locator('[name="contractStart"]').fill('2028-01-01');
  await proceso.getByRole('button',{name:'Guardar proceso'}).click();
  await pagina.locator('#dialog').waitFor({state:'hidden'});
  pagina.once('dialog', dialogo => dialogo.accept());
  await pagina.getByRole('button',{name:'Generar cuotas desde contrato'}).click();
  const plan = pagina.locator('section.panel').filter({has:pagina.getByRole('heading',{name:'Plan de pagos por cuota'})});
  await plan.getByText('El total de las cuotas coincide con el monto contractual informado.').waitFor();
  assert.equal(await plan.getByRole('button',{name:'Editar cuota'}).count(), 2);
  assert.equal(await accesos.getByRole('button',{name:'Registrar factura'}).isEnabled(), true);
  assert.equal(await accesos.getByRole('button',{name:'Registrar pago'}).isDisabled(), true);
  await accesos.getByText('Para registrar un pago, primero vincula una factura a una cuota de este proceso.').waitFor();
  await pagina.setViewportSize({width:390,height:844});
  const caja = await accesos.getByRole('button',{name:'Registrar factura'}).boundingBox();
  assert.ok(caja && caja.x >= 0 && caja.x + caja.width <= 390);
  async function movimiento(tipo,detalle,monto,origen) {
    await accesos.getByRole('button',{name:`Registrar ${tipo.toLowerCase()}`}).click();
    const form = pagina.locator('#recordform');
    assert.equal(await form.locator('[name="type"]').inputValue(), tipo);
    await form.locator('[name="detail"]').fill(detalle);
    await form.locator('[name="amount"]').fill(String(monto));
    assert.deepEqual(await form.locator('[name="installmentId"] option').allTextContents(), ['Sin cuota asociada','Cuota 1 de 2 · 2028-01-01','Cuota 2 de 2 · 2028-02-01']);
    await form.locator('[name="installmentId"]').selectOption({label:'Cuota 1 de 2 · 2028-01-01'});
    const vinculos = form.locator('[aria-label="Vínculos financieros seleccionados"]');
    await vinculos.getByText(/Cuota seleccionada: Cuota 1 de 2/).waitFor();
    if (origen) {
      await vinculos.getByText('Selecciona la factura de origen de esta cuota.').waitFor();
      await form.locator('[name="sourceId"]').selectOption({index:1});
      await vinculos.getByText(/Factura de origen: Factura QA/).waitFor();
    }
    await form.getByRole('button',{name:'Guardar registro'}).click();
    await pagina.locator('#dialog').waitFor({state:'hidden'});
  }
  await movimiento('Factura','Factura QA',1000,false);
  assert.equal(await accesos.getByRole('button',{name:'Registrar pago'}).isEnabled(), true);
  await movimiento('Pago','Pago QA',400,true);
  const resumen = pagina.locator('section.panel').filter({has:pagina.getByRole('heading',{name:'Resumen financiero interno'})});
  await resumen.getByText(/Facturado bruto:.*1\.000/).waitFor();
  await resumen.getByText(/Pagos netos:.*400.*Saldo DTE:.*600/).waitFor();
  const movimientos = pagina.locator('.ux-movimientos-financieros');
  await movimientos.getByRole('row').filter({hasText:'Pago QA'}).getByText('Factura · Factura QA',{exact:true}).waitFor();
  await pagina.setViewportSize({width:1440,height:900});
  await pagina.reload({waitUntil:'networkidle'});
  await pagina.locator('#nav button').filter({hasText:'Cartera'}).click();
  await pagina.getByRole('row').filter({hasText:'QA-FLUJO-UI'}).getByRole('button',{name:'Abrir'}).click();
  await pagina.locator('button[role="tab"][data-tab="Finanzas"]').click();
  await movimientos.getByRole('row').filter({hasText:'Pago QA'}).waitFor();
  assert.deepEqual(errores, []);
  console.log('Flujo financiero desde la interfaz: contrato, cuotas, factura, pago y persistencia comprobados.');
  await contexto.close();
} finally {await navegador.close();}
