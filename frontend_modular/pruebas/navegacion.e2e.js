import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const base = 'http://127.0.0.1:4173/Control.MOP/';
const browser = await chromium.launch({headless: true});
try {
  for (const viewport of [{width: 1440, height: 900}, {width: 390, height: 844}]) {
    const context = await browser.newContext({viewport});
    const page = await context.newPage();
    const errores = [];
    page.on('pageerror', error => errores.push(error.message));
    const response = await page.goto(base, {waitUntil: 'networkidle'});
    assert.equal(response.status(), 200, 'La aplicación debe abrir');
    await page.getByRole('heading', {name: 'Centro de control'}).waitFor();
    for (const vista of ['Cartera', 'Tablero por etapas', 'Finanzas', 'Reportes', 'Configuración y respaldo', 'Inicio']) {
      await page.getByRole('navigation', {name: 'Navegación'}).getByRole('button', {name: vista, exact: true}).click();
      await page.getByRole('heading', {level: 1, name: vista, exact: true}).waitFor();
      assert.equal(await page.getByRole('navigation', {name: 'Navegación'}).getByRole('button', {name: vista, exact: true}).getAttribute('aria-current'), 'page');
    }
    assert.deepEqual(errores, [], 'La navegación no debe producir excepciones JavaScript');
    await context.close();
  }
  console.log('Navegación React verificada en escritorio y móvil, sin datos reales.');
} finally {
  await browser.close();
}
