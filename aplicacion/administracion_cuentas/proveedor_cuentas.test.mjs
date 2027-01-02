import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearProveedorCuentas} from './proveedor_cuentas.mjs';

const invitacion={nombre:'Persona QA',correo:'PERSONA@example.com',perfil:'consulta'};
function entorno({creacion,verificacion}={}) {
  const llamadas=[];
  const admin={createUser:async datos=>{llamadas.push(['crear',datos]);return creacion ?? {data:{user:{id:'usuario-qa'}}};}};
  const auth={resendVerificationEmail:async datos=>{llamadas.push(['verificar',datos]);return verificacion ?? {data:{}};}};
  return {llamadas,proveedor:crearProveedorCuentas({admin,auth,callbackURL:'https://app.example.com/acceso',origenesPermitidos:['https://app.example.com']})};
}
test('crea una cuenta con clave aleatoria y solicita verificación sin afirmar entrega',async()=>{
  const {proveedor,llamadas}=entorno();
  assert.deepEqual(await proveedor.crearCuentaSinActivar(invitacion),{estado:'verificacion_solicitada',id:'usuario-qa'});
  assert.equal(llamadas[0][1].email,'persona@example.com');
  assert.ok(llamadas[0][1].password.length>=32);
  assert.equal('emailVerified' in llamadas[0][1],false);
  assert.deepEqual(llamadas[1][1],{email:'persona@example.com',callbackURL:'https://app.example.com/acceso'});
});
test('no reintenta ni solicita verificación si la creación es incierta',async()=>{
  const {proveedor,llamadas}=entorno({creacion:{error:{code:'TIMEOUT'}}});
  assert.deepEqual(await proveedor.crearCuentaSinActivar(invitacion),{estado:'revisar_manualmente',motivo:'creacion_no_confirmada'});
  assert.equal(llamadas.length,1);
});
test('conserva la identidad para reconciliación si falla la verificación',async()=>{
  const {proveedor}=entorno({verificacion:{error:{code:'ERROR'}}});
  assert.deepEqual(await proveedor.crearCuentaSinActivar(invitacion),{estado:'verificacion_no_solicitada',id:'usuario-qa'});
});
test('rechaza perfiles de administrador y destinos no confiables',async()=>{
  const {proveedor,llamadas}=entorno();
  await assert.rejects(proveedor.crearCuentaSinActivar({...invitacion,perfil:'administrador'}));
  assert.equal(llamadas.length,0);
  assert.throws(()=>crearProveedorCuentas({admin:{createUser(){}},auth:{resendVerificationEmail(){}},callbackURL:'https://otro.example.com/',origenesPermitidos:['https://app.example.com']}),/HTTPS permitido/);
});
