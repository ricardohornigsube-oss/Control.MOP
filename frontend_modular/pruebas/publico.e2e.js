import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser = await chromium.launch({headless:true});
try {
  for (const viewport of [{width:1440,height:900},{width:390,height:844}]) {
    const context = await browser.newContext({viewport});
    const page = await context.newPage();
    const base = process.env.MOP_QA_URL || 'http://127.0.0.1:4174/';
    const response = await page.goto(new URL('publico.html',base).href,{waitUntil:'networkidle'});
    assert.equal(response.status(),200);
    await page.getByRole('heading',{name:/Una visión clara de cada proceso/}).waitFor();
    await page.getByRole('link',{name:'Acceso privado',exact:true}).click();
    await page.getByRole('heading',{name:'Acceso privado'}).waitFor();
    await page.getByText('El acceso privado todavía no está habilitado en esta dirección. No ingreses credenciales.').waitFor();
    assert.equal(await page.locator('input[name="password"]').isDisabled(),true);
    assert.equal(await page.getByRole('button',{name:'Ingresar'}).isDisabled(),true);
    const dimensiones = await page.evaluate(() => ({ancho:document.documentElement.clientWidth, contenido:document.documentElement.scrollWidth}));
    assert.ok(dimensiones.contenido <= dimensiones.ancho, 'No debe haber desbordamiento horizontal');
    await page.getByRole('link',{name:'Volver al sitio público',exact:true}).click();
    await page.getByRole('heading',{name:/Una visión clara de cada proceso/}).waitFor();
    assert.ok(new URL(page.url()).pathname.endsWith('/publico.html'));
    await context.close();
  }
  console.log('Portada y página de ingreso bloqueada sin servidor verificadas en dos tamaños.');
} finally { await browser.close(); }
