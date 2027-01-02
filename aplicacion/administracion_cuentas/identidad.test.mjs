import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearVerificadorIdentidad} from './identidad.mjs';

const config={backendUrl:'https://backend.ejemplo.cl',clavePublicable:'clave-publicable-ficticia'};
test('envía la credencial al backend y obtiene la identidad de la fila filtrada',async()=>{
  let solicitud;
  const verificar=crearVerificadorIdentidad({...config,fetchSeguro:async(url,opciones)=>{
    solicitud={url:String(url),opciones};return {ok:true,status:200,json:async()=>[{user_id:'persona-qa',perfil:'consulta'}]};
  }});
  assert.deepEqual(await verificar('token-ficticio'),{id:'persona-qa'});
  assert.equal(solicitud.url,'https://backend.ejemplo.cl/rest/perfiles_cuenta?select=user_id,perfil');
  assert.equal(solicitud.opciones.headers.Authorization,'Bearer token-ficticio');
  assert.equal(solicitud.opciones.redirect,'error');
});
test('rechaza credenciales sin perfil, inválidas o con acceso denegado',async()=>{
  let llamadas=0;
  const verificar=crearVerificadorIdentidad({...config,fetchSeguro:async()=>{llamadas++;return {ok:false,status:401}}});
  assert.equal(await verificar(''),null);assert.equal(llamadas,0);assert.equal(await verificar('caducado'),null);
  const sinPerfil=crearVerificadorIdentidad({...config,fetchSeguro:async()=>({ok:true,status:200,json:async()=>[]})});
  assert.equal(await sinPerfil('token-ficticio'),null);
});
test('no concede acceso por respuestas inesperadas ni errores del backend',async()=>{
  const varias=crearVerificadorIdentidad({...config,fetchSeguro:async()=>({ok:true,status:200,json:async()=>[{user_id:'a'},{user_id:'b'}]})});
  assert.equal(await varias('token-ficticio'),null);
  const fallo=crearVerificadorIdentidad({...config,fetchSeguro:async()=>({ok:false,status:503})});
  await assert.rejects(fallo('token-ficticio'),/verificar la identidad/);
  assert.throws(()=>crearVerificadorIdentidad({...config,backendUrl:'http://backend.ejemplo.cl'}),/HTTPS/);
});
