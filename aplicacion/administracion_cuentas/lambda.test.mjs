import {test} from 'node:test';
import assert from 'node:assert/strict';
import {crearManejadorLambda} from './lambda.mjs';
import {crearRutasCuentas} from './rutas.mjs';
import {crearServicioAdministracion} from './servicio.mjs';

function preparar() {
  let escrituras = 0;
  const servicio = crearServicioAdministracion({
    verificarSesion: async token => token === 'admin' ? {id:'a'} : token === 'lector' ? {id:'b'} : null,
    obtenerPerfil: async id => id === 'a' ? 'administrador' : 'consulta',
    registrarSolicitud: async () => { escrituras++; return {id:'1'}; },
    listarSolicitudes: async () => [], listarPerfiles: async () => [],
  });
  return {manejar:crearManejadorLambda(async () => crearRutasCuentas(servicio, {origenesPermitidos:['https://app.ejemplo.cl']})), escrituras:() => escrituras};
}
function evento(method, headers = {}, body) { return {version:'2.0',rawPath:'/api/administracion/invitaciones',requestContext:{http:{method}},headers,body}; }

test('el adaptador mantiene la autenticación y autorización del servicio', async () => {
  const {manejar, escrituras} = preparar();
  const datos = JSON.stringify({nombre:'QA',correo:'qa@ejemplo.cl',perfil:'consulta'});
  assert.equal((await manejar(evento('POST',{'content-type':'application/json'},datos))).statusCode,401);
  assert.equal((await manejar(evento('POST',{authorization:'Bearer lector','content-type':'application/json'},datos))).statusCode,403);
  const ok = await manejar(evento('POST',{authorization:'Bearer admin','content-type':'application/json'},datos));
  assert.equal(ok.statusCode,202);
  assert.deepEqual(JSON.parse(ok.body),{id:'1',estado:'pendiente'});
  assert.equal(escrituras(),1);
});

test('el adaptador conserva CORS y limita cuerpos', async () => {
  const {manejar, escrituras} = preparar();
  assert.equal((await manejar(evento('GET',{origin:'https://otro.ejemplo.cl',authorization:'Bearer admin'}))).statusCode,403);
  const permitido = await manejar(evento('OPTIONS',{origin:'https://app.ejemplo.cl','access-control-request-method':'GET'}));
  assert.equal(permitido.statusCode,204);
  assert.equal(permitido.headers['access-control-allow-origin'],'https://app.ejemplo.cl');
  assert.equal((await manejar(evento('POST',{authorization:'Bearer admin'},'x'.repeat(16385)))).statusCode,413);
  assert.equal((await manejar({version:'1.0'})).statusCode,400);
  assert.equal(escrituras(),0);
});

test('decodifica JSON codificado en base64 sin omitir autorización', async () => {
  const {manejar, escrituras} = preparar();
  const body = Buffer.from(JSON.stringify({nombre:'QA',correo:'qa@ejemplo.cl',perfil:'consulta'})).toString('base64');
  const req = {...evento('POST',{Authorization:'Bearer admin','Content-Type':'application/json'},body),isBase64Encoded:true};
  assert.equal((await manejar(req)).statusCode,202);
  assert.equal(escrituras(),1);
});

test('un error de arranque no expone detalles y permite reintentar', async () => {
  let intentos = 0;
  const manejar = crearManejadorLambda(async () => {
    if (++intentos === 1) throw new Error('detalle sensible');
    return async (_req,res) => {res.writeHead(200);res.end('{}');};
  });
  const fallo = await manejar(evento('GET'));
  assert.equal(fallo.statusCode,500);
  assert.doesNotMatch(fallo.body,/detalle sensible/);
  assert.equal((await manejar(evento('GET'))).statusCode,200);
  assert.equal(intentos,2);
});
