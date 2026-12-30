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
    await page.getByRole('link',{name:'Acceso privado'}).click();
    await page.getByText('El acceso privado con usuario y contraseña aún no está habilitado.',{exact:false}).waitFor();
    assert.equal(await page.locator('input[type="password"]').count(),0);
    const dimensiones = await page.evaluate(() => ({ancho:document.documentElement.clientWidth, contenido:document.documentElement.scrollWidth}));
    assert.ok(dimensiones.contenido <= dimensiones.ancho, 'No debe haber desbordamiento horizontal');
    await page.getByRole('link',{name:'Ver demostración actual'}).click();
    await page.locator('#nav button').first().waitFor({state:'attached'});
    await context.close();
  }
  console.log('Portada pública y enlace a la demostración verificados en dos tamaños.');
} finally { await browser.close(); }
