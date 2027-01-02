// Prueba aislada de RLS: exclusivamente preview y cuentas creadas aquí.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import pg from 'pg';
import {createClient} from '@aws-amplifygen3/backend-client-js';
import {createServerAdmin} from '@aws-amplifygen3/auth-js/server';
import {crearCarteraNube,actualizarCarteraNube,listarCarteraNube,eliminarCarteraNube} from '../../frontend_modular/src/servicios/carteraNube.js';

if(process.env.CONFIRMAR_QA_AWS!=='preview-control-mop') throw new Error('Solo se permite la prueba aislada de preview.');
const aws=(...cmd)=>JSON.parse(execFileSync('aws',[...cmd,'--app','control-mop-preview','--env','preview','--region','us-east-2','--output','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
const d=aws('amplifygen3','deployment','get');
if(!d.Branch.BranchArn.includes('/environment/preview/')) throw new Error('Entorno no permitido.');
const url=d.Branch.Backend.Url,key=d.EnvironmentVariables.find(x=>x.Key==='AMPLIFY_BACKEND_PUBLISHABLE_KEY')?.Value;
const t=aws('amplifygen3','db','token');
const pool=new pg.Pool({host:t.host,port:t.port,user:t.user,database:t.database,password:t.token,ssl:true});
const admin=createServerAdmin({baseUrl:`${url}/auth`});
const nonce=randomUUID();
const emails=[`qa-rls-a-${nonce}@example.com`,`qa-rls-b-${nonce}@example.com`];
const procesoNube=`QA-P-${nonce}`, registroNube=`QA-R-${nonce}`;
const usuarios=[];let rowId, rowFalsificado;
const filas=[];
try {
  for(const email of emails){
    const password=randomBytes(32).toString('base64url')+'aA1!';
    const creado=await admin.createUser({email,password,name:'Prueba de aislamiento'});assert.ifError(creado.error);
    const id=creado.data.user.id;usuarios.push({email,id,password});
    aws('amplifygen3','backend','user','edit','--id',id,'--email-verified');
  }
  const clientes=[];
  for(const u of usuarios){const c=createClient(url,key);const r=await c.auth.signIn.email({email:u.email,password:u.password});assert.ifError(r.error);clientes.push(c);}
  const [a,b]=clientes;
  const proceso=await crearCarteraNube(a,'proceso',{id:procesoNube,name:'Proceso ficticio'});assert.equal(proceso.owner_id,usuarios[0].id);
  const registro=await crearCarteraNube(a,'registro',{id:registroNube,processId:procesoNube,type:'RFI'});assert.equal(registro.id,registroNube);
  const otroDispositivo=createClient(url,key);const otraSesion=await otroDispositivo.auth.signIn.email({email:usuarios[0].email,password:usuarios[0].password});assert.ifError(otraSesion.error);
  for(const [tabla,id] of [['cartera_procesos_nube',procesoNube],['cartera_registros_nube',registroNube]]){const r=await otroDispositivo.from(tabla).select('id').eq('id',id);assert.ifError(r.error);assert.equal(r.data.length,1);}
  assert.ok((await listarCarteraNube(otroDispositivo,'proceso')).some(x=>x.id===procesoNube));
  const guardado=await actualizarCarteraNube(a,'proceso',proceso,{id:procesoNube,name:'Edición vigente'});assert.notEqual(guardado.version,proceso.version);
  await assert.rejects(actualizarCarteraNube(otroDispositivo,'proceso',proceso,{id:procesoNube,name:'Edición desactualizada'}),/cambió o ya no tienes permiso/);
  const lecturaVigente=await otroDispositivo.from('cartera_procesos_nube').select('datos').eq('id',procesoNube).single();assert.ifError(lecturaVigente.error);assert.equal(lecturaVigente.data.datos.name,'Edición vigente');
  for(const [tabla,id] of [['cartera_procesos_nube',procesoNube],['cartera_registros_nube',registroNube]]){
    const otro=await b.from(tabla).select('id').eq('id',id);assert.ifError(otro.error);assert.deepEqual(otro.data,[]);
    const publico=await createClient(url,key).from(tabla).select('id').eq('id',id);assert.ok(publico.error || publico.data.length===0);
  }
  const intento=await b.from('cartera_procesos_nube').insert({owner_id:usuarios[0].id,id:`QA-falso-${nonce}`,datos:{id:`QA-falso-${nonce}`}}).select('id');assert.ok(intento.error);
  const referenciaAjena=await b.from('cartera_registros_nube').insert({id:`QA-ajeno-${nonce}`,proceso_id:procesoNube,datos:{id:`QA-ajeno-${nonce}`,processId:procesoNube}}).select('id');assert.ok(referenciaAjena.error);
  const creado=await a.from('iniciativas_prueba').insert({nombre:`QA ${nonce}`,servicio:'QA aislamiento',responsable:''}).select('id,owner_id').single();assert.ifError(creado.error);rowId=creado.data.id;assert.equal(creado.data.owner_id,usuarios[0].id);
  async function registrar(tabla,datos){const r=await a.from(tabla).insert(datos).select('id').single();assert.ifError(r.error);filas.push({tabla,id:r.data.id});return r.data.id;}
  await registrar('rfi_prueba',{iniciativa_id:rowId,identificador:`QA-${nonce}`,estado:'en preparación'});
  const licitacion=await registrar('licitaciones_prueba',{iniciativa_id:rowId,identificador:`QA-${nonce}`,estado:'en preparación'});
  await registrar('contratos_prueba',{licitacion_id:licitacion,identificador:`QA-${nonce}`,proveedor:'QA ficticio',monto_clp:1,fecha_inicio:'2027-01-01',fecha_termino:'2027-01-02'});
  await registrar('pac_presupuesto_prueba',{ano:2027,subtitulo:`QA-${nonce.slice(0,8)}`,inicial:1,referencia:`QA-${nonce}`});
  const lectura=await b.from('iniciativas_prueba').select('id').eq('id',rowId);assert.ifError(lectura.error);assert.deepEqual(lectura.data,[]);
  const actualizacion=await b.from('iniciativas_prueba').update({nombre:'NO AUTORIZADO'}).eq('id',rowId).select('id');assert.ifError(actualizacion.error);assert.deepEqual(actualizacion.data,[]);
  const falsificacion=await b.from('iniciativas_prueba').insert({owner_id:usuarios[0].id,nombre:`QA intento ${nonce}`,servicio:'QA aislamiento'}).select('id');rowFalsificado=falsificacion.data?.[0]?.id;assert.ok(falsificacion.error);
  const anon=await createClient(url,key).from('iniciativas_prueba').select('id').eq('id',rowId);assert.ok(anon.error || (Array.isArray(anon.data)&&anon.data.length===0));
  for(const f of filas){const r=await b.from(f.tabla).select('id').eq('id',f.id);assert.ifError(r.error);assert.deepEqual(r.data,[]);}
  await pool.query('INSERT INTO public.perfiles_cuenta(user_id,perfil) VALUES ($1,$2)',[usuarios[1].id,'administrador']);
  for(const [tabla,id] of [['cartera_procesos_nube',procesoNube],['cartera_registros_nube',registroNube]]){
    const lecturaAdmin=await b.from(tabla).select('id').eq('id',id);assert.ifError(lecturaAdmin.error);assert.equal(lecturaAdmin.data.length,1);
    const datos=tabla==='cartera_registros_nube'?{id,processId:procesoNube,type:'No autorizado'}:{id,name:'No autorizado'};
    const escrituraAdmin=await b.from(tabla).update({datos}).eq('id',id).select('id');assert.ok(escrituraAdmin.error || escrituraAdmin.data.length===0);
  }
  for(const f of [{tabla:'iniciativas_prueba',id:rowId},...filas]){const r=await b.from(f.tabla).select('id').eq('id',f.id);assert.ifError(r.error);assert.equal(r.data.length,1);}
  const noPuedeEditar=await b.from('iniciativas_prueba').update({nombre:'QA no autorizado'}).eq('id',rowId).select('id');assert.ok(noPuedeEditar.error || noPuedeEditar.data.length===0);
  await pool.query('DELETE FROM public.perfiles_cuenta WHERE user_id=$1 AND perfil=$2',[usuarios[1].id,'administrador']);
  const revocado=await b.from('iniciativas_prueba').select('id').eq('id',rowId);assert.ifError(revocado.error);assert.deepEqual(revocado.data,[]);
  for(const [tabla,id] of [['cartera_procesos_nube',procesoNube],['cartera_registros_nube',registroNube]]){const r=await b.from(tabla).select('id').eq('id',id);assert.ifError(r.error);assert.deepEqual(r.data,[]);}
  const confirmacion=await a.from('iniciativas_prueba').select('nombre').eq('id',rowId).single();assert.ifError(confirmacion.error);assert.equal(confirmacion.data.nombre,`QA ${nonce}`);
  await assert.rejects(eliminarCarteraNube(a,'proceso',proceso),/cambió o ya no tienes permiso/);
  await assert.rejects(eliminarCarteraNube(a,'proceso',guardado),/No se pudo eliminar/);
  await eliminarCarteraNube(a,'registro',registro);
  await eliminarCarteraNube(a,'proceso',guardado);
  console.log('AWS preview: cartera entre dos sesiones, conflicto de versiones, propietario, administrador, revocación, otros usuarios y anónimo: OK; sin edición ajena.');
} finally {
  if(usuarios[0]?.id){
    await pool.query('DELETE FROM public.cartera_registros_nube WHERE owner_id=$1 AND id=$2',[usuarios[0].id,registroNube]);
    await pool.query('DELETE FROM public.cartera_procesos_nube WHERE owner_id=$1 AND id=$2',[usuarios[0].id,procesoNube]);
    await pool.query('DELETE FROM public.cartera_procesos_nube WHERE owner_id=$1 AND id=$2',[usuarios[0].id,`QA-falso-${nonce}`]);
  }
  if(usuarios[1]?.id) await pool.query('DELETE FROM public.cartera_registros_nube WHERE owner_id=$1 AND id=$2',[usuarios[1].id,`QA-ajeno-${nonce}`]);
  for(const f of [...filas].reverse()) await pool.query(`DELETE FROM public.${f.tabla} WHERE id=$1 AND owner_id=$2`,[f.id,usuarios[0].id]);
  if(usuarios[0]?.id) {
    await pool.query('DELETE FROM public.contratos_prueba WHERE owner_id=$1 AND identificador=$2',[usuarios[0].id,`QA-${nonce}`]);
    await pool.query('DELETE FROM public.licitaciones_prueba WHERE owner_id=$1 AND identificador=$2',[usuarios[0].id,`QA-${nonce}`]);
    await pool.query('DELETE FROM public.rfi_prueba WHERE owner_id=$1 AND identificador=$2',[usuarios[0].id,`QA-${nonce}`]);
    await pool.query('DELETE FROM public.pac_presupuesto_prueba WHERE owner_id=$1 AND referencia=$2',[usuarios[0].id,`QA-${nonce}`]);
  }
  if(rowId && usuarios[0]?.id) await pool.query('DELETE FROM public.iniciativas_prueba WHERE id=$1 AND owner_id=$2',[rowId,usuarios[0].id]);
  if(rowFalsificado && usuarios[0]?.id) await pool.query('DELETE FROM public.iniciativas_prueba WHERE id=$1 AND owner_id=$2',[rowFalsificado,usuarios[0].id]);
  if(usuarios[0]?.id) await pool.query('DELETE FROM public.iniciativas_prueba WHERE owner_id=$1 AND nombre=ANY($2::text[])',[usuarios[0].id,[`QA ${nonce}`,`QA intento ${nonce}`]]);
  if(usuarios[1]?.id) await pool.query('DELETE FROM public.perfiles_cuenta WHERE user_id=$1',[usuarios[1].id]);
  for(const email of emails){
    const listado=await admin.listUsers({search:{field:'email',value:email}});
    const u=listado.data?.users?.find(x=>x.email===email);
    if(u){const r=await admin.deleteUser({userId:u.id});if(r.error) throw new Error(`No se pudo eliminar la cuenta sintética ${email}.`);}
  }
  await pool.end();
  console.log(`Eliminadas las cuentas sintéticas ${emails.join(' y ')} y su registro de prueba.`);
}
