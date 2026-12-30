import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({headless:true});
try {
  const context = await browser.newContext({viewport:{width:1440,height:900}});
  const pagina = await context.newPage();
  const base = process.env.MOP_QA_URL || 'http://127.0.0.1:4174/';
  await pagina.goto(new URL('index.html',base).href,{waitUntil:'networkidle'});
  async function crear(p,id) {
    await p.locator('button[data-act="new"]').first().click();
    await p.locator('#processform [name="id"]').fill(id);
    await p.locator('#processform [name="name"]').fill('Proceso ficticio QA');
    await p.locator('#processform').getByRole('button',{name:'Guardar proceso'}).click();
    await p.locator('#dialog').waitFor({state:'hidden'});
  }
  await crear(pagina,'QA-ORIGINAL');
  await pagina.goto(new URL('acceso.html',base).href,{waitUntil:'networkidle'});
  const nueva = pagina.waitForEvent('popup');
  await pagina.getByRole('link',{name:'Abrir demostración vacía'}).click();
  const demo = await nueva;
  await demo.waitForLoadState('networkidle');
  await demo.getByText('Demostración aislada: comienza vacía', {exact:false}).waitFor();
  await demo.getByText('Aún no hay procesos en este navegador.',{exact:false}).waitFor();
  assert.equal(await demo.evaluate(() => processes.length),0);
  await crear(demo,'QA-DEMO');
  await demo.reload({waitUntil:'networkidle'});
  assert.deepEqual(await demo.evaluate(() => processes.map(p=>p.id)),['QA-DEMO']);
  await pagina.goto(new URL('index.html',base).href,{waitUntil:'networkidle'});
  assert.deepEqual(await pagina.evaluate(() => processes.map(p=>p.id)),['QA-ORIGINAL']);
  await pagina.goto(new URL('acceso.html',base).href,{waitUntil:'networkidle'});
  const otra = pagina.waitForEvent('popup');
  await pagina.getByRole('link',{name:'Abrir demostración vacía'}).click();
  const demoNueva = await otra;
  await demoNueva.waitForLoadState('networkidle');
  await demoNueva.getByText('Aún no hay procesos en este navegador.',{exact:false}).waitFor();
  assert.equal(await demoNueva.evaluate(() => processes.length),0);
  await context.close();
  console.log('Demostración nueva y aislada; recarga y conservación de datos originales verificadas.');
} finally {await browser.close();}
