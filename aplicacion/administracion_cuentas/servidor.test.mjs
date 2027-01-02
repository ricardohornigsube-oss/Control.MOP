import {test} from 'node:test';
import assert from 'node:assert/strict';
import {configuracionServidor, iniciarServidor} from './servidor.mjs';

const env = {AMPLIFY_BACKEND_URL:'https://backend.example.com', AMPLIFY_BACKEND_PUBLISHABLE_KEY:'publica', ORIGENES_PERMITIDOS:'https://preview.example.com', PORT:'8080'};

test('rechaza configuración ausente y orígenes inseguros', () => {
  assert.throws(() => configuracionServidor({}), /Falta configurar/);
  assert.throws(() => configuracionServidor({...env, ORIGENES_PERMITIDOS:'http://example.com'}), /HTTPS/);
  assert.throws(() => configuracionServidor({...env, ORIGENES_PERMITIDOS:'https://example.com/ruta'}), /HTTPS/);
  assert.throws(() => configuracionServidor({...env, PORT:'70000'}), /Puerto/);
  assert.throws(() => configuracionServidor({...env, HABILITAR_INVITACIONES:'si'}), /invitaciones inválida/);
  assert.throws(() => configuracionServidor({...env, HABILITAR_INVITACIONES:'true'}), /ACTIVACION_CALLBACK_URL/);
});

test('conecta el proveedor solo si se habilita explícitamente', async () => {
  let urlAdmin, urlCliente;
  class PoolFalso { constructor() {} async connect() {} }
  const instancia = await iniciarServidor({
    env:{...env,HABILITAR_INVITACIONES:'true',ACTIVACION_CALLBACK_URL:'https://preview.example.com/ingreso'},
    conector:{pgConfig:async () => ({})}, Pool:PoolFalso, escuchar:false,
    crearAdmin:({baseUrl}) => { urlAdmin=baseUrl; return {createUser(){}}; },
    crearCliente:(url) => { urlCliente=url; return {auth:{resendVerificationEmail(){}}}; },
  });
  assert.equal(urlAdmin, 'https://backend.example.com/auth');
  assert.equal(urlCliente, 'https://backend.example.com');
  assert.ok(instancia.servidor);
});

test('no habilita invitaciones con un destino externo', async () => {
  class PoolFalso { constructor() {} }
  await assert.rejects(iniciarServidor({
    env:{...env,HABILITAR_INVITACIONES:'true',ACTIVACION_CALLBACK_URL:'https://otro.example.com/'},
    conector:{pgConfig:async () => ({})}, Pool:PoolFalso, escuchar:false,
    crearAdmin:() => ({createUser(){}}), crearCliente:() => ({auth:{resendVerificationEmail(){}}}),
  }), /origen HTTPS permitido/);
});

test('conecta el pool usando la configuración del conector', async () => {
  let configuracion;
  class PoolFalso { constructor(config) { configuracion = config; } async connect() {} }
  const instancia = await iniciarServidor({env, conector:{pgConfig:async () => ({host:'db.example.com'})}, Pool:PoolFalso, escuchar:false});
  assert.equal(configuracion.host, 'db.example.com');
  assert.ok(instancia.servidor);
});
