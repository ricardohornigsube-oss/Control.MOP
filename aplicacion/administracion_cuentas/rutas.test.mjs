import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {crearServicioAdministracion} from './servicio.mjs';
import {crearRutasCuentas} from './rutas.mjs';

async function conServidor(prueba) {
  const llamadas=[];
  const servicio=crearServicioAdministracion({
    verificarSesion:async token=>token==='admin-ficticio'?{id:'admin-qa'}:token==='lector-ficticio'?{id:'lector-qa'}:null,
    obtenerPerfil:async id=>id==='admin-qa'?'administrador':'consulta',
    registrarSolicitud:async datos=>{llamadas.push(datos);return {id:'1'}},
    listarSolicitudes:async()=>[],
    listarPerfiles:async()=>[{user_id:'persona-qa',perfil:'consulta'}],
    cambiarPerfil:async datos=>{llamadas.push(datos);return {perfil:datos.perfil,cambiado:true}},
  });
  const servidor=createServer(crearRutasCuentas(servicio,{origenesPermitidos:['https://app.ejemplo.cl']}));
  await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const url=`http://127.0.0.1:${servidor.address().port}/api/administracion/invitaciones`;
  try {await prueba(url,llamadas)} finally {await new Promise(resolve=>servidor.close(resolve))}
}
const cuerpo=JSON.stringify({nombre:'Persona QA',correo:'qa@ejemplo.cl',perfil:'consulta',rol:'administrador'});
test('la ruta rechaza anónimos y usuarios no administradores',()=>conServidor(async(url,llamadas)=>{
  assert.equal((await fetch(url)).status,401);
  assert.equal((await fetch(url,{headers:{Authorization:'Bearer lector-ficticio'}})).status,403);
  const respuesta=await fetch(url,{method:'POST',headers:{Authorization:'Bearer lector-ficticio','Content-Type':'application/json'},body:cuerpo});
  assert.equal(respuesta.status,403);assert.deepEqual(llamadas,[]);
}));
test('solo el administrador cambia un perfil no privilegiado',()=>conServidor(async(url,llamadas)=>{
  const destino=url.replace('/invitaciones','/perfiles/persona-qa');
  const enviar=(token,perfil)=>fetch(destino,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({perfil})});
  assert.equal((await enviar('lector-ficticio','gestion')).status,403);
  assert.equal((await enviar('admin-ficticio','administrador')).status,400);
  const r=await enviar('admin-ficticio','gestion');
  assert.equal(r.status,200);assert.deepEqual(await r.json(),{perfil:'gestion',cambiado:true});
  assert.deepEqual(llamadas,[{actorId:'admin-qa',userId:'persona-qa',perfil:'gestion'}]);
}));
test('los perfiles requieren administrador y no aceptan escrituras',()=>conServidor(async(url)=>{
  const perfiles=url.replace('/invitaciones','/perfiles');
  assert.equal((await fetch(perfiles)).status,401);
  assert.equal((await fetch(perfiles,{headers:{Authorization:'Bearer lector-ficticio'}})).status,403);
  const respuesta=await fetch(perfiles,{headers:{Authorization:'Bearer admin-ficticio'}});
  assert.deepEqual(await respuesta.json(),{perfiles:[{user_id:'persona-qa',perfil:'consulta'}]});
  assert.equal((await fetch(perfiles,{method:'POST',headers:{Authorization:'Bearer admin-ficticio'}})).status,405);
}));
test('procesar requiere administrador y falla cerrado sin proveedor',()=>conServidor(async(url)=>{
  const destino=url+'/1/procesar';
  assert.equal((await fetch(destino,{method:'POST'})).status,401);
  assert.equal((await fetch(destino,{method:'POST',headers:{Authorization:'Bearer lector-ficticio'}})).status,403);
  assert.equal((await fetch(destino,{method:'POST',headers:{Authorization:'Bearer admin-ficticio'}})).status,503);
  assert.equal((await fetch(destino,{headers:{Authorization:'Bearer admin-ficticio'}})).status,405);
}));
test('el administrador registra solo una solicitud pendiente, no una cuenta',()=>conServidor(async(url,llamadas)=>{
  const respuesta=await fetch(url,{method:'POST',headers:{Authorization:'Bearer admin-ficticio','Content-Type':'application/json'},body:cuerpo});
  assert.equal(respuesta.status,202);assert.deepEqual(await respuesta.json(),{id:'1',estado:'pendiente'});
  assert.equal(llamadas.length,1);assert.equal(llamadas[0].actorId,'admin-qa');assert.equal('rol' in llamadas[0],false);
}));
test('rechaza cuerpo inválido y no revela errores internos',()=>conServidor(async(url,llamadas)=>{
  const headers={Authorization:'Bearer admin-ficticio','Content-Type':'application/json'};
  assert.equal((await fetch(url,{method:'POST',headers,body:'{'})).status,400);
  assert.equal((await fetch(url,{method:'POST',headers,body:JSON.stringify({nombre:'QA',correo:'qa@ejemplo.cl',perfil:'administrador'})})).status,400);
  assert.equal((await fetch(url,{method:'POST',headers:{Authorization:'Bearer admin-ficticio','Content-Type':'text/plain'},body:cuerpo})).status,415);
  assert.deepEqual(llamadas,[]);
}));
test('solo permite el origen configurado y no elimina la autenticación',()=>conServidor(async(url)=>{
  const permitido=await fetch(url,{method:'OPTIONS',headers:{Origin:'https://app.ejemplo.cl','Access-Control-Request-Method':'POST'}});
  assert.equal(permitido.status,204);assert.equal(permitido.headers.get('access-control-allow-origin'),'https://app.ejemplo.cl');
  assert.equal((await fetch(url,{headers:{Origin:'https://otro.ejemplo.cl',Authorization:'Bearer admin-ficticio'}})).status,403);
  assert.equal((await fetch(url,{headers:{Origin:'https://app.ejemplo.cl'}})).status,401);
}));
