import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch({headless:true});
try {
  for(const viewport of [{width:1440,height:900},{width:390,height:844}]) {
    const context=await browser.newContext({viewport});
    const page=await context.newPage();
    const errores=[];
    page.on('pageerror',error=>errores.push(error.message));
    const respuesta=await page.goto('https://ricardohornigsube-oss.github.io/Control.MOP/',{waitUntil:'networkidle'});
    assert.equal(respuesta.status(),200);
    await page.locator('#nav button').first().waitFor({state:'attached'});
    if(viewport.width<700) await page.locator('#navtoggle').click();
    for(const vista of ['Inicio','Cartera','Tablero por etapas','Contratos y Continuidad','Finanzas','PAC y presupuesto','Reportes','Configuración y Respaldo']){
      if(viewport.width<700 && !await page.locator('#nav').evaluate(e=>e.classList.contains('open'))) await page.locator('#navtoggle').click();
      await page.locator('#nav button').filter({hasText:vista}).click();
      assert.equal(await page.locator('#title').textContent(),vista);
    }
    if(viewport.width<700 && !await page.locator('#nav').evaluate(e=>e.classList.contains('open'))) await page.locator('#navtoggle').click();
    await page.locator('#nav button').filter({hasText:'Inicio'}).click();
    await page.locator('button[data-act="new"]').first().click();
    await page.getByText('Agregar otros datos ahora · opcional',{exact:true}).click();
    await page.getByText('Planificación inicial · opcional',{exact:true}).click();
    await page.locator('#processform [name="needObjective"]').waitFor({state:'visible'});
    await page.locator('#processform [name="pacReference"]').waitFor({state:'visible'});
    await page.locator('#processform [name="purchaseRoute"]').selectOption('licitacion_publica');
    await page.locator('#processform [name="amountUtm"]').fill('5000,0001');
    await page.locator('#processform [aria-label="Orientación de contratación"]').getByText(/Sobre 5.000 UTM/).waitFor();
    await page.locator('#processform').getByRole('button',{name:'Cancelar'}).click();
    await page.locator('button[data-act="new"]').first().click();
    await page.locator('#processform [name="id"]').fill('QA-UX-PUBLICA');
    await page.locator('#processform [name="name"]').fill('Proceso ficticio de navegación');
    await page.locator('#processform [name="serviceKey"]').fill('Servicio ficticio');
    assert.equal(await page.locator('#processform [name="rfiId"]').isVisible(),false);
    assert.equal(await page.locator('#processform [name="stage"]').inputValue(),'Idea / necesidad');
    assert.equal(await page.locator('#processform [name="status"]').inputValue(),'En preparación');
    await page.locator('#processform').getByRole('button',{name:'Guardar proceso'}).click();
    await page.locator('#dialog').waitFor({state:'hidden'});
    if(viewport.width<700 && !await page.locator('#nav').evaluate(e=>e.classList.contains('open'))) await page.locator('#navtoggle').click();
    await page.locator('#nav button').filter({hasText:'Cartera'}).click();
    await page.getByRole('row').filter({hasText:'QA-UX-PUBLICA'}).getByRole('button',{name:'Abrir'}).click();
    const principales=['Resumen','RFI','Licitación','Contrato y operación','Finanzas','Continuidad'];
    const adicionales=['Cronograma','Validaciones','Documentos','Bitácora completa','Registros',
      'Trazabilidad','Libro de implementación','Servicio y renovaciones'];
    for(const seccion of [...principales,...adicionales]){
      if(adicionales.includes(seccion) && !await page.locator('.more-sections').evaluate(el=>el.open))
        await page.getByText('Más secciones del expediente',{exact:true}).click();
      await page.locator('button[role="tab"]').filter({hasText:seccion}).click();
      assert.equal(await page.locator('button[role="tab"]').filter({hasText:seccion}).getAttribute('aria-selected'),'true');
    }
    assert.equal(await page.locator('button[role="tab"]').count(),14);
    assert.deepEqual(errores,[],'La página principal no debe lanzar excepciones en la navegación');
    await context.close();
  }
  const context=await browser.newContext();
  const page=await context.newPage();
  const response=await page.goto('https://ricardohornigsube-oss.github.io/Control.MOP/react.html',{waitUntil:'networkidle'});
  assert.equal(response.status(),200);
  await page.getByRole('heading',{name:'Centro de control'}).waitFor();
  await page.locator('aside[aria-label="Navegación"]').getByRole('button',{name:'Cartera',exact:true}).click();
  await page.getByRole('heading',{name:'Cartera de procesos'}).waitFor();
  await context.close();
  console.log('Navegación pública principal y React comprobada en sesiones aisladas.');
} finally {await browser.close();}
