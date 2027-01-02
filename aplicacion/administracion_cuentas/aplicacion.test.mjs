import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {crearAplicacionCuentas} from './aplicacion.mjs';

async function conAplicacion(prueba) {
  const escrituras=[];
  const perfiles={'admin-qa':'administrador','lector-qa':'consulta'};
  const pool={connect:async()=>({
    async query(sql,parametros){
      if(sql.startsWith('SELECT perfil'))return {rows:perfiles[parametros[0]]?[{perfil:perfiles[parametros[0]]}]:[]};
      if(sql.startsWith('INSERT')){escrituras.push(parametros);return {rows:[{id:'1'}]};}
      return {rows:[]};
    },release(){},
  })};
  const fetchSeguro=async(_url,opciones)=>{
    const token=opciones.headers.Authorization;
    if(token==='Bearer token-admin')return {ok:true,status:200,json:async()=>[{user_id:'admin-qa',perfil:'administrador'}]};
    if(token==='Bearer token-lector')return {ok:true,status:200,json:async()=>[{user_id:'lector-qa',perfil:'consulta'}]};
    return {ok:false,status:401};
  };
  const servidor=createServer(crearAplicacionCuentas({pool,backendUrl:'https://backend.ejemplo.cl',clavePublicable:'publica-qa',fetchSeguro}));
  await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  try {await prueba(`http://127.0.0.1:${servidor.address().port}/api/administracion/invitaciones`,escrituras)}
  finally {await new Promise(resolve=>servidor.close(resolve))}
}
const cuerpo=JSON.stringify({nombre:'Persona QA',correo:'qa@ejemplo.cl',perfil:'consulta'});
test('la aplicación completa rechaza anónimos y lectores antes de registrar',()=>conAplicacion(async(url,escrituras)=>{
  const headers={'Content-Type':'application/json'};
  assert.equal((await fetch(url,{method:'POST',headers,body:cuerpo})).status,401);
  assert.equal((await fetch(url,{method:'POST',headers:{...headers,Authorization:'Bearer token-lector'},body:cuerpo})).status,403);
  assert.deepEqual(escrituras,[]);
}));
test('la aplicación completa registra solo una solicitud pendiente del administrador',()=>conAplicacion(async(url,escrituras)=>{
  const respuesta=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer token-admin'},body:cuerpo});
  assert.equal(respuesta.status,202);
  assert.deepEqual(await respuesta.json(),{id:'1',estado:'pendiente'});
  assert.deepEqual(escrituras,[['Persona QA','qa@ejemplo.cl','consulta','admin-qa']]);
}));
