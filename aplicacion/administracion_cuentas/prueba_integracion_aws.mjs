// Solo entorno preview; crea y elimina únicamente las dos cuentas sintéticas de esta ejecución.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createServer} from 'node:http';
import pg from 'pg';
import {createClient} from '@aws-amplifygen3/backend-client-js';
import {createServerAdmin} from '@aws-amplifygen3/auth-js/server';
import {crearAplicacionCuentas} from './aplicacion.mjs';
import {crearProveedorCuentas} from './proveedor_cuentas.mjs';
import {crearManejadorLambda} from './lambda.mjs';

if (process.env.CONFIRMAR_QA_AWS !== 'preview-control-mop') throw new Error('Solo se permite la prueba aislada de preview.');
const args=['--app','control-mop-preview','--env','preview','--region','us-east-2','--output','json'];
function aws(...cmd) { return JSON.parse(execFileSync('aws', [...cmd,...args], {encoding:'utf8',stdio:['ignore','pipe','pipe']})); }
const deployment=aws('amplifygen3','deployment','get');
const backendUrl=deployment.Branch.Backend.Url;
const clave=deployment.EnvironmentVariables.find(x=>x.Key==='AMPLIFY_BACKEND_PUBLISHABLE_KEY')?.Value;
if (!backendUrl || !clave || !deployment.Branch.BranchArn.includes('/environment/preview/')) throw new Error('No se confirmó el backend de preview.');
const token=aws('amplifygen3','db','token');
const pool=new pg.Pool({host:token.host,port:token.port,user:token.user,database:token.database,password:token.token,ssl:true});
const admin=createServerAdmin({baseUrl:`${backendUrl}/auth`});
const idPrueba=randomUUID();
const emailAdmin=`qa-admin-${idPrueba}@example.com`, emailInvitado=`qa-invitado-${idPrueba}@example.com`;
const password=randomBytes(32).toString('base64url')+'aA1!';
let idAdmin,idInvitado,idSolicitud,servidor;
try {
  const creado=await admin.createUser({name:'QA administrador',email:emailAdmin,password});
  assert.ifError(creado.error);idAdmin=creado.data.user.id;
  aws('amplifygen3','backend','user','edit','--id',idAdmin,'--email-verified');
  await pool.query('INSERT INTO public.perfiles_cuenta(user_id,perfil) VALUES ($1,$2)',[idAdmin,'administrador']);
  const cliente=createClient(backendUrl,clave);
  const login=await cliente.auth.signIn.email({email:emailAdmin,password});
  assert.ifError(login.error);
  const sesion=await cliente.auth.getSession();
  assert.ifError(sesion.error);
  const bearer=sesion.data.session.access_token;
  let solicitudesCorreo=0;
  const proveedor=crearProveedorCuentas({admin,auth:{resendVerificationEmail:async()=>{solicitudesCorreo++;return {data:{},error:null};}},callbackURL:'https://preview-glvl--control-mop-preview.amplify.app/',origenesPermitidos:['https://preview-glvl--control-mop-preview.amplify.app']});
  const aplicacion=crearAplicacionCuentas({pool,backendUrl,clavePublicable:clave,proveedorCuentas:proveedor});
  const lambda=crearManejadorLambda(async()=>aplicacion);
  const evento=headers=>({version:'2.0',rawPath:'/api/administracion/perfiles',requestContext:{http:{method:'GET'}},headers});
  assert.equal((await lambda(evento({}))).statusCode,401);
  const perfilesLambda=await lambda(evento({authorization:`Bearer ${bearer}`}));
  assert.equal(perfilesLambda.statusCode,200);
  assert.ok(JSON.parse(perfilesLambda.body).perfiles.some(p=>p.user_id===idAdmin));
  servidor=createServer(aplicacion);
  await new Promise(resolve=>servidor.listen(0,'127.0.0.1',resolve));
  const base=`http://127.0.0.1:${servidor.address().port}/api/administracion`;
  const anon=await fetch(`${base}/perfiles`);assert.equal(anon.status,401);
  const headers={Authorization:`Bearer ${bearer}`,'Content-Type':'application/json'};
  const solicitud=await fetch(`${base}/invitaciones`,{method:'POST',headers,body:JSON.stringify({nombre:'QA invitado',correo:emailInvitado,perfil:'consulta'})});
  assert.equal(solicitud.status,202);idSolicitud=(await solicitud.json()).id;
  const procesada=await fetch(`${base}/invitaciones/${idSolicitud}/procesar`,{method:'POST',headers,body:'{}'});
  const resultado=await procesada.json();assert.equal(procesada.status,200);assert.equal(resultado.estado,'verificacion_solicitada');
  const invitado=await admin.listUsers({search:{field:'email',value:emailInvitado}});assert.ifError(invitado.error);
  const encontrado=invitado.data.users.find(u=>u.email===emailInvitado);assert.ok(encontrado);idInvitado=encontrado.id;assert.equal(encontrado.emailVerified,false);
  const perfil=await pool.query('SELECT perfil FROM public.perfiles_cuenta WHERE user_id=$1',[idInvitado]);assert.equal(perfil.rows[0].perfil,'consulta');
  const repetida=await fetch(`${base}/invitaciones/${idSolicitud}/procesar`,{method:'POST',headers,body:'{}'});assert.equal((await repetida.json()).estado,'no_disponible');assert.equal(solicitudesCorreo,1);
  const rutaPerfil=`${base}/perfiles/${idInvitado}`;
  const cambio=await fetch(rutaPerfil,{method:'POST',headers,body:JSON.stringify({perfil:'gestion'})});assert.equal(cambio.status,200);assert.deepEqual(await cambio.json(),{perfil:'gestion',cambiado:true});
  const auditoria=await pool.query('SELECT perfil_anterior,perfil_nuevo FROM public.auditoria_cambios_perfiles WHERE actor_id=$1 AND usuario_id=$2',[idAdmin,idInvitado]);assert.deepEqual(auditoria.rows,[{perfil_anterior:'consulta',perfil_nuevo:'gestion'}]);
  const prohibido=await fetch(rutaPerfil,{method:'POST',headers,body:JSON.stringify({perfil:'administrador'})});assert.equal(prohibido.status,400);
  await pool.query('UPDATE public.perfiles_cuenta SET perfil=$1 WHERE user_id=$2',['consulta',idAdmin]);
  const sinPermisos=await fetch(`${base}/perfiles`,{headers});assert.equal(sinPermisos.status,403);
  const cambioDenegado=await fetch(rutaPerfil,{method:'POST',headers,body:JSON.stringify({perfil:'consulta'})});assert.equal(cambioDenegado.status,403);
  console.log('AWS preview: adaptador de función, sesión, permisos, invitación, cambio de perfil y auditoría: OK. Envío de correo simulado.');
} finally {
  const fallos=[];
  const intentar=async(nombre,accion)=>{try {await accion();} catch {fallos.push(nombre);}};
  if(servidor) await intentar('servidor local',()=>new Promise((resolve,reject)=>servidor.close(err=>err?reject(err):resolve())));
  // Buscar por los correos exactos de esta ejecución incluso si la respuesta de
  // creación se perdió; la limpieza no depende de que una consulta SQL funcione.
  let encontrados=[];
  await intentar('consulta de cuentas sintéticas',async()=>{
    const listado=aws('amplifygen3','backend','user','list');
    if(!Array.isArray(listado.Items) || (typeof listado.Total==='number' && listado.Total>listado.Items.length)) throw Error('Listado incompleto');
    encontrados=listado.Items.filter(u=>[emailAdmin,emailInvitado].includes(u.Email));
    idAdmin ||= encontrados.find(u=>u.Email===emailAdmin)?.Id;
    idInvitado ||= encontrados.find(u=>u.Email===emailInvitado)?.Id;
  });
  if(idSolicitud && idAdmin) {
    await intentar('procesamiento de prueba',()=>pool.query('DELETE FROM public.procesamiento_invitaciones WHERE solicitud_id=$1',[idSolicitud]));
    await intentar('solicitud de prueba',()=>pool.query('DELETE FROM public.solicitudes_invitacion WHERE id=$1 AND solicitada_por=$2',[idSolicitud,idAdmin]));
  }
  if(idAdmin && idInvitado) await intentar('auditoría de prueba',()=>pool.query('DELETE FROM public.auditoria_cambios_perfiles WHERE actor_id=$1 AND usuario_id=$2',[idAdmin,idInvitado]));
  for(const id of [idInvitado,idAdmin].filter(Boolean)) await intentar(`perfil sintético ${id}`,()=>pool.query('DELETE FROM public.perfiles_cuenta WHERE user_id=$1',[id]));
  for(const u of encontrados) await intentar(`cuenta sintética ${u.Email}`,async()=>{aws('amplifygen3','backend','user','delete','--email',u.Email,'--yes');});
  await intentar('conexión de prueba',()=>pool.end());
  if(fallos.length) throw new Error(`Revisar limpieza de prueba (${emailAdmin}, ${emailInvitado}): ${fallos.join(', ')}`);
  console.log(`Cuentas y registros sintéticos limpiados: ${emailAdmin}, ${emailInvitado}.`);
}
