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
  await page.getByRole('button',{name:'Volver a la cartera',exact:true}).click();
  await page.getByRole('row').filter({hasText:'QA-INTEGRADO-01'}).waitFor();
  assert.deepEqual(errores,[]);
  await context.close();
  console.log('Ingreso, creación y reapertura contra servidor SQLite de prueba verificados.');
} finally {
  await browser.close();
}
