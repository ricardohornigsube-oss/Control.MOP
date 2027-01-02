import {test} from 'node:test';
import assert from 'node:assert/strict';
import {exigirAdministrador,prepararInvitacion} from './politicas.mjs';

const sesion={id:'admin-ficticio'};
const solicitud={nombre:' Persona QA ',correo:' QA@ejemplo.cl ',perfil:'consulta'};
test('solo una sesión con rol obtenido del servidor puede preparar la invitación',()=>{
  assert.throws(()=>prepararInvitacion(null,'administrador',solicitud),e=>e.codigo===401);
  assert.throws(()=>prepararInvitacion(sesion,'consulta',solicitud),e=>e.codigo===403);
  assert.throws(()=>prepararInvitacion(sesion,undefined,{...solicitud,rol:'administrador'}),e=>e.codigo===403);
  assert.deepEqual(prepararInvitacion(sesion,'administrador',solicitud),{nombre:'Persona QA',correo:'qa@ejemplo.cl',perfil:'consulta',autorId:'admin-ficticio'});
});
test('rechaza datos inválidos y la concesión de administración mediante invitación',()=>{
  for(const datos of [null,{...solicitud,correo:'no-es-correo'},{...solicitud,nombre:'  '},{...solicitud,perfil:'administrador'},{...solicitud,perfil:'desconocido'}])
    assert.throws(()=>prepararInvitacion(sesion,'administrador',datos),e=>e.codigo===400);
});
test('rechaza identidades ausentes y roles desconocidos',()=>{
  assert.throws(()=>exigirAdministrador({id:' '},'administrador'),e=>e.codigo===401);
  assert.throws(()=>exigirAdministrador(sesion,'editor'),e=>e.codigo===403);
});
