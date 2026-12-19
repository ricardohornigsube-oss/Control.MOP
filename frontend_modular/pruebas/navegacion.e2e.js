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
      await page.locator('aside[aria-label="Navegación"]').getByRole('button', {name: vista, exact: true}).click();
      await page.getByRole('heading', {level: 1, name: vista, exact: true}).waitFor();
      assert.equal(await page.locator('aside[aria-label="Navegación"]').getByRole('button', {name: vista, exact: true}).getAttribute('aria-current'), 'page');
    }
    assert.deepEqual(errores, [], 'La navegación no debe producir excepciones JavaScript');
    await context.close();
  }

  // Datos ficticios confinados a un contexto de navegador descartable en CI.
  const context = await browser.newContext({viewport: {width: 1440, height: 900}});
  const page = await context.newPage();
  await page.goto(base, {waitUntil: 'networkidle'});
  await page.evaluate(async () => {
    await new Promise((resolve, reject) => {
      const request = indexedDB.open('mop-vista-publica-referencia-v1', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('processes', {keyPath: 'id'});
        db.createObjectStore('records', {keyPath: 'id'}).createIndex('processId', 'processId');
      };
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction(['processes', 'records'], 'readwrite');
        tx.objectStore('processes').add({id:'QA-FIBRA', name:'Internet QA', serviceKey:'Fibra QA', stage:'Redacción RFI', rfiId:'RFI-QA', year:2026});
        tx.objectStore('processes').add({id:'QA-LICENCIAS', name:'Licencias QA', serviceKey:'Software QA', stage:'Idea / necesidad'});
        tx.objectStore('records').add({id:'REG-FIBRA', processId:'QA-FIBRA', type:'Acuerdo de proyecto', detail:'Registro exclusivo fibra'});
        tx.objectStore('records').add({id:'REG-LICENCIAS', processId:'QA-LICENCIAS', type:'Acuerdo de proyecto', detail:'Registro exclusivo licencias'});
        tx.oncomplete = () => {db.close(); resolve();};
        tx.onerror = () => {db.close(); reject(tx.error);};
      };
    });
  });
  await page.reload({waitUntil:'networkidle'});
  await page.locator('aside[aria-label="Navegación"]').getByRole('button', {name:'Cartera', exact:true}).click();
  await page.getByRole('row').filter({hasText:'QA-FIBRA'}).waitFor();
  await page.locator('select[name="servicio"]').selectOption('Fibra QA');
  assert.equal(await page.getByRole('row').filter({hasText:'QA-FIBRA'}).count(), 1);
  assert.equal(await page.getByRole('row').filter({hasText:'QA-LICENCIAS'}).count(), 0);
  await page.getByRole('row').filter({hasText:'QA-FIBRA'}).getByRole('button', {name:'Abrir'}).click();
  await page.getByRole('heading', {name:'Internet QA', exact:true}).waitFor();
  await page.getByText('Registro exclusivo fibra', {exact:true}).waitFor();
  assert.equal(await page.getByText('Registro exclusivo licencias', {exact:true}).count(), 0);
  await page.getByText('Agregar una nota de implementación', {exact:true}).click();
  await page.locator('select[name="type"]').selectOption('Hito de implementación');
  await page.locator('textarea[name="detail"]').fill('Hito ficticio persistente QA');
  await page.getByRole('button', {name:'Guardar nota local'}).click();
  await page.getByText('Nota guardada en este navegador.', {exact:true}).waitFor();
  await page.getByRole('button', {name:'Volver a la cartera'}).click();
  await page.getByRole('heading', {name:'Cartera de procesos'}).waitFor();
  await page.getByRole('row').filter({hasText:'QA-FIBRA'}).getByRole('button', {name:'Abrir'}).click();
  await page.getByText('Hito ficticio persistente QA', {exact:true}).waitFor();
  await context.close();
  console.log('Filtros y aislamiento entre dos procesos ficticios verificados.');
  console.log('Navegación React verificada en escritorio y móvil, sin datos reales.');
} finally {
  await browser.close();
}
